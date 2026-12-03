// Windows 全局键鼠监听：低级键盘 / 鼠标钩子，只看不拦（每个事件都原样传下去）。
// 只取“按了哪个键 / 点了哪个鼠标键 / 滚了滚轮”，不记录、不上传。鼠标位置另由主进程轮询。
use crate::keys;
use crate::RawEvent;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::OnceLock;
use windows_sys::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, DispatchMessageW, GetMessageW, SetWindowsHookExW, TranslateMessage, HC_ACTION,
    KBDLLHOOKSTRUCT, LLKHF_EXTENDED, MSG, WH_KEYBOARD_LL, WH_MOUSE_LL, WM_KEYDOWN, WM_LBUTTONDOWN,
    WM_MBUTTONDOWN, WM_MOUSEHWHEEL, WM_MOUSEWHEEL, WM_RBUTTONDOWN, WM_SYSKEYDOWN,
};

type Sink = Box<dyn Fn(RawEvent) + Send + Sync>;

static SINK: OnceLock<Sink> = OnceLock::new();
static STARTED: AtomicBool = AtomicBool::new(false);

pub fn has_permission() -> bool {
    true
}

pub fn request_permission() {}

unsafe extern "system" fn keyboard_hook(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code == HC_ACTION as i32 && (wparam == WM_KEYDOWN as WPARAM || wparam == WM_SYSKEYDOWN as WPARAM) {
        let kb = &*(lparam as *const KBDLLHOOKSTRUCT);
        if let Some(sink) = SINK.get() {
            sink(RawEvent::Key(keys::win_name(kb.vkCode, kb.flags & LLKHF_EXTENDED != 0)));
        }
    }
    CallNextHookEx(std::ptr::null_mut(), code, wparam, lparam)
}

unsafe extern "system" fn mouse_hook(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code == HC_ACTION as i32 {
        if let Some(sink) = SINK.get() {
            match wparam as u32 {
                WM_LBUTTONDOWN => sink(RawEvent::Click(1)),
                WM_RBUTTONDOWN => sink(RawEvent::Click(2)),
                WM_MBUTTONDOWN => sink(RawEvent::Click(3)),
                WM_MOUSEWHEEL | WM_MOUSEHWHEEL => sink(RawEvent::Wheel),
                _ => {}
            }
        }
    }
    CallNextHookEx(std::ptr::null_mut(), code, wparam, lparam)
}

pub fn start(sink: Sink) -> bool {
    if STARTED.swap(true, Ordering::SeqCst) {
        return true;
    }
    let _ = SINK.set(sink);
    // 钩子必须装在一个有消息循环的线程上
    std::thread::Builder::new()
        .name("deskpals-input".into())
        .spawn(|| unsafe {
            let module = GetModuleHandleW(std::ptr::null());
            SetWindowsHookExW(WH_KEYBOARD_LL, Some(keyboard_hook), module, 0);
            SetWindowsHookExW(WH_MOUSE_LL, Some(mouse_hook), module, 0);
            let mut msg: MSG = std::mem::zeroed();
            while GetMessageW(&mut msg, std::ptr::null_mut(), 0, 0) > 0 {
                TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
        })
        .is_ok()
}
