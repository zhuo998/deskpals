// DeskPals 主程序：桌宠窗口、菜单栏图标、设置窗口、键鼠监听。
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod config;
mod keys;

#[cfg(target_os = "macos")]
#[path = "input_macos.rs"]
mod input;

#[cfg(windows)]
#[path = "input_windows.rs"]
mod input;

#[cfg(not(any(target_os = "macos", windows)))]
mod input {
    // 其他系统暂不支持全局键鼠：桌宠照样在，只是不跟着打字
    pub fn has_permission() -> bool {
        false
    }
    pub fn request_permission() {}
    pub fn start(_sink: Box<dyn Fn(crate::RawEvent) + Send + Sync>) -> bool {
        false
    }
}

use serde_json::{json, Map, Value};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tauri::menu::{CheckMenuItem, IsMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::{MouseButton, TrayIconBuilder, TrayIconEvent};
use tauri::utils::config::BackgroundThrottlingPolicy;
use tauri::{
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, RunEvent, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, WindowEvent, Wry,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

/// 键鼠监听线程交给主程序的事件
pub enum RawEvent {
    Key(Option<&'static str>),
    Click(u8),
    Wheel,
}

const REPO_URL: &str = env!("CARGO_PKG_HOMEPAGE");
const PLATFORM: &str = if cfg!(target_os = "macos") {
    "darwin"
} else if cfg!(windows) {
    "win32"
} else {
    "linux"
};
// 和 src/shared/layout.js 一致。画面加载后会按真实角色数再调一次窗口大小。
const TYPIST_W: f64 = 258.0;
const COMPANION_W: f64 = 104.0;
const SCENE_H: f64 = 270.0;
const MAX_COMPANIONS: usize = 4;
const SIZES: [(f64, &str); 4] = [(0.7, "小"), (0.85, "中"), (1.0, "大"), (1.25, "特大")];

#[cfg(target_os = "macos")]
const TRAY_ICON: &[u8] = include_bytes!("../../src/assets/trayTemplate@2x.png");
#[cfg(not(target_os = "macos"))]
const TRAY_ICON: &[u8] = include_bytes!("../../src/assets/tray.png");

struct AppState {
    config: config::Store,
    input_on: AtomicBool,
    paused: Arc<AtomicBool>,
    private: Arc<AtomicBool>,
}

fn state(app: &AppHandle) -> tauri::State<'_, AppState> {
    app.state::<AppState>()
}

// ---------- 状态和设置 ----------
fn status(app: &AppHandle) -> Value {
    let granted = state(app).input_on.load(Ordering::SeqCst);
    json!({
        "platform": PLATFORM,
        "version": app.package_info().version.to_string(),
        "permission": if granted { "granted" } else { "needed" },
    })
}

fn sync_flags(st: &AppState, cfg: &Value) {
    st.paused.store(cfg["paused"].as_bool().unwrap_or(false), Ordering::SeqCst);
    st.private.store(cfg["privacyMode"].as_bool().unwrap_or(false), Ordering::SeqCst);
}

fn apply_config(app: &AppHandle, patch: Value) -> Value {
    let st = state(app);
    let was_autostart = st.config.get()["launchAtLogin"].as_bool().unwrap_or(false);
    st.config.set(patch.clone());
    let cfg = st.config.get();
    sync_flags(&st, &cfg);
    if let Some(on) = patch.get("launchAtLogin").and_then(Value::as_bool) {
        if on != was_autostart {
            let launcher = app.autolaunch();
            let _ = if on { launcher.enable() } else { launcher.disable() };
        }
    }
    let _ = app.emit("config", &cfg);
    refresh_tray_menu(app);
    cfg
}

// ---------- 桌宠窗口 ----------
fn scene(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window("scene")
}

fn scene_size(cfg: &Value) -> (f64, f64) {
    let n = cfg["companions"].as_array().map_or(0, |a| a.len()).min(MAX_COMPANIONS) as f64;
    let s = cfg["scale"].as_f64().unwrap_or(1.0);
    (((TYPIST_W + n * COMPANION_W) * s).round(), (SCENE_H * s).round())
}

/// 每块屏幕的可用区域（逻辑坐标 x, y, 宽, 高），主屏排第一
fn work_areas(app: &AppHandle) -> Vec<(f64, f64, f64, f64)> {
    let mut monitors = app.available_monitors().unwrap_or_default();
    if let Ok(Some(primary)) = app.primary_monitor() {
        monitors.insert(0, primary);
    }
    monitors
        .iter()
        .map(|m| {
            let s = m.scale_factor();
            let wa = m.work_area();
            (wa.position.x as f64 / s, wa.position.y as f64 / s, wa.size.width as f64 / s, wa.size.height as f64 / s)
        })
        .collect()
}

fn default_position(app: &AppHandle, (w, h): (f64, f64)) -> (f64, f64) {
    match work_areas(app).first() {
        Some(&(x, y, aw, ah)) => ((x + aw - w - 24.0).round(), (y + ah - h - 4.0).round()),
        None => (100.0, 100.0),
    }
}

fn on_screen(app: &AppHandle, (x, y): (f64, f64), (w, h): (f64, f64)) -> bool {
    let (cx, cy) = (x + w / 2.0, y + h / 2.0);
    work_areas(app).iter().any(|&(ax, ay, aw, ah)| cx > ax && cx < ax + aw && cy > ay && cy < ay + ah)
}

fn scene_bounds(win: &WebviewWindow) -> Option<(f64, f64, f64, f64)> {
    let sf = win.scale_factor().ok()?;
    let p = win.outer_position().ok()?.to_logical::<f64>(sf);
    let s = win.outer_size().ok()?.to_logical::<f64>(sf);
    Some((p.x, p.y, s.width, s.height))
}

fn create_scene(app: &AppHandle) -> tauri::Result<()> {
    let cfg = state(app).config.get();
    let size = scene_size(&cfg);
    let saved = cfg["position"]["x"].as_f64().zip(cfg["position"]["y"].as_f64());
    let pos = match saved {
        Some(p) if on_screen(app, p, size) => p,
        _ => default_position(app, size),
    };
    let win = WebviewWindowBuilder::new(app, "scene", WebviewUrl::App("renderer/scene/index.html".into()))
        .title("DeskPals")
        .inner_size(size.0, size.1)
        .position(pos.0, pos.1)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .resizable(false)
        .minimizable(false)
        .maximizable(false)
        .always_on_top(true)
        .visible_on_all_workspaces(true)
        .skip_taskbar(true)
        .focused(false)
        .focusable(false)
        .background_throttling(BackgroundThrottlingPolicy::Disabled)
        .build()?;
    // 默认点穿：鼠标在角色身上时，画面会把点穿关掉
    win.set_ignore_cursor_events(true)?;
    Ok(())
}

/// 换角色时以底边中点为准改大小，窗口不会乱跳
fn resize_scene(app: &AppHandle, w: f64, h: f64) {
    let Some(win) = scene(app) else { return };
    let Some((x, y, cw, ch)) = scene_bounds(&win) else { return };
    if (cw - w).abs() < 1.0 && (ch - h).abs() < 1.0 {
        return;
    }
    let (cx, bottom) = (x + cw / 2.0, y + ch);
    let _ = win.set_size(LogicalSize::new(w, h));
    let _ = win.set_position(LogicalPosition::new((cx - w / 2.0).round(), (bottom - h).round()));
}

fn reset_position(app: &AppHandle) {
    let Some(win) = scene(app) else { return };
    let Some((_, _, w, h)) = scene_bounds(&win) else { return };
    let (x, y) = default_position(app, (w, h));
    let _ = win.set_position(LogicalPosition::new(x, y));
}

fn save_position(app: &AppHandle) {
    if let Some((x, y, _, _)) = scene(app).as_ref().and_then(scene_bounds) {
        state(app).config.set(json!({ "position": { "x": x.round(), "y": y.round() } }));
    }
}

/// 拔掉外接屏后，窗口不在任何屏幕上了就回到右下角
fn keep_on_screen(app: &AppHandle, win: &WebviewWindow) {
    if let Some((x, y, w, h)) = scene_bounds(win) {
        if !on_screen(app, (x, y), (w, h)) {
            reset_position(app);
        }
    }
}

/// 鼠标位置：每秒最多 30 次，换算成相对桌宠窗口的坐标（画面用来判断指着谁、眼睛看哪）。
/// 轮询系统光标位置，不需要辅助功能权限。
fn watch_pointer(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last = (f64::NAN, f64::NAN);
        let mut tick: u32 = 0;
        loop {
            std::thread::sleep(Duration::from_millis(33));
            tick = tick.wrapping_add(1);
            let Some(win) = scene(&app) else { continue };
            if tick % 150 == 0 {
                keep_on_screen(&app, &win);
            }
            let Ok(p) = win.cursor_position() else { continue };
            if (p.x - last.0).abs() < 0.5 && (p.y - last.1).abs() < 0.5 {
                continue;
            }
            last = (p.x, p.y);
            let (Ok(wp), Ok(sf)) = (win.outer_position(), win.scale_factor()) else { continue };
            let (nx, ny) = match app.monitor_from_point(p.x, p.y) {
                Ok(Some(m)) => {
                    let (mp, ms) = (m.position(), m.size());
                    (
                        (p.x - mp.x as f64) / ms.width as f64 * 2.0 - 1.0,
                        (p.y - mp.y as f64) / ms.height as f64 * 2.0 - 1.0,
                    )
                }
                _ => (0.0, 0.0),
            };
            let _ = app.emit_to(
                "scene",
                "pointer",
                json!({ "rx": (p.x - wp.x as f64) / sf, "ry": (p.y - wp.y as f64) / sf, "nx": nx, "ny": ny }),
            );
        }
    });
}

// ---------- 设置窗口 ----------
fn show_settings(app: &AppHandle, tab: Option<String>) {
    if let Some(w) = app.get_webview_window("settings") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        if let Some(t) = tab {
            let _ = app.emit_to("settings", "settings:tab", t);
        }
        return;
    }
    let mut page = String::from("renderer/settings/index.html");
    if let Some(t) = &tab {
        page.push('#');
        page.push_str(t);
    }
    let built = WebviewWindowBuilder::new(app, "settings", WebviewUrl::App(page.into()))
        .title("DeskPals 设置")
        .inner_size(980.0, 700.0)
        .min_inner_size(820.0, 560.0)
        .center()
        .focused(true)
        .build();
    if let Ok(w) = built {
        let _ = w.set_focus();
    }
}

// ---------- 菜单 ----------
fn build_menu(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let cfg = state(app).config.get();
    let on = |k: &str| cfg[k].as_bool().unwrap_or(false);
    let scale = cfg["scale"].as_f64().unwrap_or(1.0);
    let sizes = SIZES
        .iter()
        .enumerate()
        .map(|(i, (v, label))| CheckMenuItem::with_id(app, format!("size:{i}"), *label, true, (scale - v).abs() < 0.01, None::<&str>))
        .collect::<tauri::Result<Vec<_>>>()?;
    let size_items: Vec<&dyn IsMenuItem<Wry>> = sizes.iter().map(|m| m as &dyn IsMenuItem<Wry>).collect();
    let size_menu = Submenu::with_id_and_items(app, "size", "大小", true, &size_items)?;
    Menu::with_items(
        app,
        &[
            &MenuItem::with_id(app, "settings", "设置与角色…", true, None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &CheckMenuItem::with_id(app, "paused", "暂停键鼠同步", true, on("paused"), None::<&str>)?,
            &CheckMenuItem::with_id(app, "privacy", "隐私模式（隐藏键名和键位）", true, on("privacyMode"), None::<&str>)?,
            &CheckMenuItem::with_id(app, "labels", "显示按键名", !on("privacyMode"), on("showKeyLabels"), None::<&str>)?,
            &size_menu,
            &MenuItem::with_id(app, "reset-position", "回到右下角", true, None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &CheckMenuItem::with_id(app, "autostart", "开机自动启动", true, on("launchAtLogin"), None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "quit", "退出 DeskPals", true, None::<&str>)?,
        ],
    )
}

fn refresh_tray_menu(app: &AppHandle) {
    if let (Some(tray), Ok(menu)) = (app.tray_by_id("main"), build_menu(app)) {
        let _ = tray.set_menu(Some(menu));
    }
}

fn on_menu(app: &AppHandle, id: &str) {
    let cfg = state(app).config.get();
    let flip = |k: &str| {
        let mut m = Map::new();
        m.insert(k.to_string(), Value::Bool(!cfg[k].as_bool().unwrap_or(false)));
        Value::Object(m)
    };
    match id {
        "settings" => show_settings(app, None),
        "paused" => drop(apply_config(app, flip("paused"))),
        "privacy" => drop(apply_config(app, flip("privacyMode"))),
        "labels" => drop(apply_config(app, flip("showKeyLabels"))),
        "autostart" => drop(apply_config(app, flip("launchAtLogin"))),
        "reset-position" => reset_position(app),
        "quit" => app.exit(0),
        _ => {
            if let Some((v, _)) = id.strip_prefix("size:").and_then(|s| s.parse::<usize>().ok()).and_then(|i| SIZES.get(i)) {
                apply_config(app, json!({ "scale": v }));
            }
        }
    }
}

fn create_tray(app: &AppHandle) -> tauri::Result<()> {
    let icon = tauri::image::Image::from_bytes(TRAY_ICON)?;
    // macOS 用模板图标：跟着菜单栏的深浅色自动变色
    let builder = if cfg!(target_os = "macos") {
        TrayIconBuilder::with_id("main").icon_templated(icon)
    } else {
        TrayIconBuilder::with_id("main").icon(icon)
    };
    builder
        .tooltip("DeskPals 桌伴")
        .menu(&build_menu(app)?)
        .show_menu_on_left_click(cfg!(target_os = "macos"))
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::DoubleClick { button: MouseButton::Left, .. } = event {
                show_settings(tray.app_handle(), None);
            }
        })
        .build(app)?;
    Ok(())
}

// ---------- 键鼠 ----------
fn start_input(app: &AppHandle, prompt: bool) -> bool {
    let st = state(app);
    if st.input_on.load(Ordering::SeqCst) {
        return true;
    }
    if !input::has_permission() {
        if prompt {
            input::request_permission();
        }
        return false;
    }
    let handle = app.clone();
    let paused = st.paused.clone();
    let private = st.private.clone();
    let ok = input::start(Box::new(move |ev| {
        if paused.load(Ordering::Relaxed) {
            return;
        }
        let payload = match ev {
            RawEvent::Key(name) => json!({
                "t": "key",
                "side": keys::side(name),
                "name": if private.load(Ordering::Relaxed) { None } else { name },
            }),
            RawEvent::Click(button) => json!({ "t": "click", "button": button }),
            RawEvent::Wheel => json!({ "t": "wheel" }),
        };
        let _ = handle.emit_to("scene", "input", payload);
    }));
    if ok {
        eprintln!("键鼠监听已开始");
        st.input_on.store(true, Ordering::SeqCst);
        let _ = app.emit("status", status(app));
    }
    ok
}

/// 用户在系统设置里打开权限后，自动开始
fn watch_permission(app: AppHandle) {
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(2));
        if start_input(&app, false) {
            break;
        }
    });
}

// ---------- 页面调用的命令 ----------
#[tauri::command]
fn config_get(app: AppHandle) -> Value {
    json!({ "config": state(&app).config.get(), "status": status(&app) })
}

#[tauri::command]
fn config_set(app: AppHandle, patch: Value) -> Value {
    apply_config(&app, patch)
}

#[tauri::command]
fn scene_ignore_mouse(window: WebviewWindow, ignore: bool) {
    let _ = window.set_ignore_cursor_events(ignore);
}

#[tauri::command]
fn scene_resize(app: AppHandle, w: f64, h: f64) {
    resize_scene(&app, w.round(), h.round());
}

#[tauri::command]
fn scene_drag(window: WebviewWindow) {
    let _ = window.start_dragging();
}

#[tauri::command]
fn scene_menu(app: AppHandle, window: WebviewWindow) {
    if let Ok(menu) = build_menu(&app) {
        let _ = window.popup_menu(&menu);
    }
}

#[tauri::command]
async fn open_settings(app: AppHandle, tab: Option<String>) {
    show_settings(&app, tab);
}

#[tauri::command]
fn open_permission(app: AppHandle) {
    // 升级后，系统设置里可能还留着旧版的开关：看着是开的，对新版却不算数。
    // 先清掉 DeskPals 自己的这条记录，列表里就会出现新的，打开即可。
    #[cfg(target_os = "macos")]
    if !input::has_permission() {
        let _ = std::process::Command::new("/usr/bin/tccutil")
            .args(["reset", "Accessibility", app.config().identifier.as_str()])
            .status();
    }
    input::request_permission();
    if cfg!(target_os = "macos") {
        let _ = app.opener().open_url("x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility", None::<&str>);
    }
}

/// 页面里的报错打印到标准错误（开发和排查问题用）
#[tauri::command]
fn log(msg: String) {
    eprintln!("[页面] {msg}");
}

#[tauri::command]
fn open_repo(app: AppHandle) {
    let _ = app.opener().open_url(REPO_URL, None::<&str>);
}

#[tauri::command]
async fn character_export(app: AppHandle, def: Value) -> bool {
    let name = def["name"].as_str().unwrap_or("角色").to_string();
    let mut dialog = app
        .dialog()
        .file()
        .set_title("导出角色")
        .set_file_name(format!("{name}.deskpal.json"))
        .add_filter("DeskPals 角色", &["json"]);
    if let Some(w) = app.get_webview_window("settings") {
        dialog = dialog.set_parent(&w);
    }
    let Some(path) = dialog.blocking_save_file().and_then(|p| p.into_path().ok()) else { return false };
    let out = json!({ "format": "deskpals-character", "version": 1, "character": def });
    std::fs::write(path, serde_json::to_string_pretty(&out).unwrap_or_default()).is_ok()
}

#[tauri::command]
async fn character_import(app: AppHandle) -> Vec<Value> {
    let mut dialog = app.dialog().file().set_title("导入角色").add_filter("DeskPals 角色", &["json"]);
    if let Some(w) = app.get_webview_window("settings") {
        dialog = dialog.set_parent(&w);
    }
    let files = dialog.blocking_pick_files().unwrap_or_default();
    files
        .into_iter()
        .filter_map(|f| {
            let text = std::fs::read_to_string(f.into_path().ok()?).ok()?;
            let j: Value = serde_json::from_str(&text).ok()?;
            let c = if j["format"] == "deskpals-character" { j["character"].clone() } else { j };
            (c["name"].is_string() && c["species"].is_string()).then_some(c)
        })
        .collect()
}

// ---------- 启动 ----------
fn main() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| show_settings(app, None)))
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, None))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            config_get,
            config_set,
            scene_ignore_mouse,
            scene_resize,
            scene_drag,
            scene_menu,
            open_settings,
            open_permission,
            open_repo,
            log,
            character_export,
            character_import
        ])
        .on_menu_event(|app, event| on_menu(app, event.id().as_ref()))
        .on_window_event(|window, event| {
            if window.label() == "scene" {
                if let WindowEvent::Moved(_) = event {
                    save_position(window.app_handle());
                }
            }
        })
        .setup(|app| {
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            let store = config::Store::load(app.path().config_dir()?.join("DeskPals").join("config.json"));
            let st = AppState {
                config: store,
                input_on: AtomicBool::new(false),
                paused: Arc::new(AtomicBool::new(false)),
                private: Arc::new(AtomicBool::new(false)),
            };
            sync_flags(&st, &st.config.get());
            app.manage(st);

            let handle = app.handle().clone();
            create_scene(&handle)?;
            create_tray(&handle)?;

            // 设置改动后半秒内写盘
            let saver = handle.clone();
            std::thread::spawn(move || loop {
                std::thread::sleep(Duration::from_millis(500));
                state(&saver).config.save();
            });

            watch_pointer(handle.clone());
            if !start_input(&handle, true) {
                watch_permission(handle);
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("DeskPals 启动失败");

    app.run(|app, event| match event {
        // 关掉设置窗口不退出；只有菜单里的「退出」才退出
        RunEvent::ExitRequested { api, code, .. } if code.is_none() => api.prevent_exit(),
        RunEvent::Exit => state(app).config.save(),
        _ => {}
    });
}
