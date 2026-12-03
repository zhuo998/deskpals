// macOS 全局键鼠监听：只读的 CGEventTap（不拦截、不改动任何按键），需要「辅助功能」权限。
// 只取“按了哪个键 / 点了哪个鼠标键 / 滚了滚轮”，不记录、不上传。鼠标位置另由主进程轮询。
use crate::keys;
use crate::RawEvent;
use core_foundation::base::TCFType;
use core_foundation::boolean::CFBoolean;
use core_foundation::dictionary::CFDictionary;
use core_foundation::string::{CFString, CFStringRef};
use std::ffi::c_void;
use std::ptr;
use std::sync::atomic::{AtomicBool, AtomicPtr, Ordering};
use std::sync::OnceLock;

type Sink = Box<dyn Fn(RawEvent) + Send + Sync>;
type TapCallback = extern "C" fn(*mut c_void, u32, *mut c_void, *mut c_void) -> *mut c_void;

#[link(name = "ApplicationServices", kind = "framework")]
extern "C" {
    fn AXIsProcessTrusted() -> bool;
    fn AXIsProcessTrustedWithOptions(options: *const c_void) -> bool;
    static kAXTrustedCheckOptionPrompt: CFStringRef;
}

#[link(name = "CoreGraphics", kind = "framework")]
extern "C" {
    fn CGEventTapCreate(tap: u32, place: u32, options: u32, events_of_interest: u64, callback: TapCallback, user_info: *mut c_void) -> *mut c_void;
    fn CGEventTapEnable(tap: *mut c_void, enable: bool);
    fn CGEventGetIntegerValueField(event: *mut c_void, field: u32) -> i64;
    fn CGEventGetFlags(event: *mut c_void) -> u64;
}

#[link(name = "CoreFoundation", kind = "framework")]
extern "C" {
    fn CFMachPortCreateRunLoopSource(alloc: *const c_void, port: *mut c_void, order: isize) -> *mut c_void;
    fn CFRunLoopGetCurrent() -> *mut c_void;
    fn CFRunLoopAddSource(rl: *mut c_void, source: *mut c_void, mode: *const c_void);
    fn CFRunLoopRun();
    static kCFRunLoopCommonModes: *const c_void;
}

const SESSION_TAP: u32 = 1;
const HEAD_INSERT: u32 = 0;
const LISTEN_ONLY: u32 = 1;
const LEFT_DOWN: u32 = 1;
const RIGHT_DOWN: u32 = 3;
const KEY_DOWN: u32 = 10;
const FLAGS_CHANGED: u32 = 12;
const SCROLL: u32 = 22;
const OTHER_DOWN: u32 = 25;
const DISABLED_BY_TIMEOUT: u32 = 0xFFFF_FFFE;
const DISABLED_BY_USER: u32 = 0xFFFF_FFFF;
const FIELD_KEYCODE: u32 = 9;
const MASK: u64 = (1 << LEFT_DOWN) | (1 << RIGHT_DOWN) | (1 << KEY_DOWN) | (1 << FLAGS_CHANGED) | (1 << SCROLL) | (1 << OTHER_DOWN);

static SINK: OnceLock<Sink> = OnceLock::new();
static TAP: AtomicPtr<c_void> = AtomicPtr::new(ptr::null_mut());
static STARTED: AtomicBool = AtomicBool::new(false);

pub fn has_permission() -> bool {
    unsafe { AXIsProcessTrusted() }
}

/// 弹出系统的「辅助功能」授权提示，并把 DeskPals 加进系统设置的列表里。
pub fn request_permission() {
    unsafe {
        let key = CFString::wrap_under_get_rule(kAXTrustedCheckOptionPrompt);
        let opts = CFDictionary::from_CFType_pairs(&[(key.as_CFType(), CFBoolean::true_value().as_CFType())]);
        AXIsProcessTrustedWithOptions(opts.as_concrete_TypeRef() as *const c_void);
    }
}

extern "C" fn on_event(_proxy: *mut c_void, kind: u32, event: *mut c_void, _user: *mut c_void) -> *mut c_void {
    let Some(sink) = SINK.get() else { return event };
    match kind {
        DISABLED_BY_TIMEOUT | DISABLED_BY_USER => {
            let tap = TAP.load(Ordering::SeqCst);
            if !tap.is_null() {
                unsafe { CGEventTapEnable(tap, true) };
            }
        }
        KEY_DOWN => {
            let code = unsafe { CGEventGetIntegerValueField(event, FIELD_KEYCODE) } as u16;
            sink(RawEvent::Key(keys::mac_name(code)));
        }
        FLAGS_CHANGED => {
            let code = unsafe { CGEventGetIntegerValueField(event, FIELD_KEYCODE) } as u16;
            let flags = unsafe { CGEventGetFlags(event) };
            if keys::mac_modifier_down(code, flags) {
                sink(RawEvent::Key(keys::mac_name(code)));
            }
        }
        LEFT_DOWN => sink(RawEvent::Click(1)),
        RIGHT_DOWN => sink(RawEvent::Click(2)),
        OTHER_DOWN => sink(RawEvent::Click(3)),
        SCROLL => sink(RawEvent::Wheel),
        _ => {}
    }
    event
}

/// 开始监听。没有权限时返回 false，之后可以再调用。
pub fn start(sink: Sink) -> bool {
    if STARTED.load(Ordering::SeqCst) {
        return true;
    }
    if !has_permission() {
        return false;
    }
    let _ = SINK.set(sink);
    let (tx, rx) = std::sync::mpsc::channel();
    let spawned = std::thread::Builder::new().name("deskpals-input".into()).spawn(move || unsafe {
        let tap = CGEventTapCreate(SESSION_TAP, HEAD_INSERT, LISTEN_ONLY, MASK, on_event, ptr::null_mut());
        if tap.is_null() {
            let _ = tx.send(false);
            return;
        }
        TAP.store(tap, Ordering::SeqCst);
        let source = CFMachPortCreateRunLoopSource(ptr::null(), tap, 0);
        CFRunLoopAddSource(CFRunLoopGetCurrent(), source, kCFRunLoopCommonModes);
        CGEventTapEnable(tap, true);
        let _ = tx.send(true);
        CFRunLoopRun();
    });
    if spawned.is_err() {
        return false;
    }
    let ok = rx.recv().unwrap_or(false);
    STARTED.store(ok, Ordering::SeqCst);
    ok
}
