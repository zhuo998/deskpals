// 按键码 → 键名（和 src/shared/keymap.js 里的名字一致），以及用哪只爪子按。
// 改键盘布局时，这里的 ROWS / ALIAS 要和 keymap.js 保持一致。

const ROWS: [&[(&str, f32)]; 5] = [
    &[("Backquote", 1.0), ("1", 1.0), ("2", 1.0), ("3", 1.0), ("4", 1.0), ("5", 1.0), ("6", 1.0), ("7", 1.0), ("8", 1.0), ("9", 1.0), ("0", 1.0), ("Minus", 1.0), ("Equal", 1.0), ("Backspace", 2.0)],
    &[("Tab", 1.5), ("Q", 1.0), ("W", 1.0), ("E", 1.0), ("R", 1.0), ("T", 1.0), ("Y", 1.0), ("U", 1.0), ("I", 1.0), ("O", 1.0), ("P", 1.0), ("BracketLeft", 1.0), ("BracketRight", 1.0), ("Backslash", 1.5)],
    &[("CapsLock", 1.75), ("A", 1.0), ("S", 1.0), ("D", 1.0), ("F", 1.0), ("G", 1.0), ("H", 1.0), ("J", 1.0), ("K", 1.0), ("L", 1.0), ("Semicolon", 1.0), ("Quote", 1.0), ("Enter", 2.25)],
    &[("Shift", 2.25), ("Z", 1.0), ("X", 1.0), ("C", 1.0), ("V", 1.0), ("B", 1.0), ("N", 1.0), ("M", 1.0), ("Comma", 1.0), ("Period", 1.0), ("Slash", 1.0), ("ShiftRight", 2.75)],
    &[("Ctrl", 1.25), ("Alt", 1.25), ("Meta", 1.25), ("Space", 6.25), ("MetaRight", 1.25), ("AltRight", 1.25), ("Fn", 1.25), ("CtrlRight", 1.25)],
];

const ALIAS: &[(&str, &str)] = &[
    ("Escape", "Backquote"), ("F1", "1"), ("F2", "2"), ("F3", "3"), ("F4", "4"), ("F5", "5"), ("F6", "6"),
    ("F7", "7"), ("F8", "8"), ("F9", "9"), ("F10", "0"), ("F11", "Minus"), ("F12", "Equal"),
    ("Delete", "Backspace"), ("Insert", "Backspace"), ("Home", "Backslash"), ("End", "Enter"),
    ("PageUp", "Backslash"), ("PageDown", "Enter"), ("ArrowUp", "Slash"), ("ArrowDown", "CtrlRight"),
    ("ArrowLeft", "AltRight"), ("ArrowRight", "CtrlRight"), ("PrintScreen", "Equal"),
    ("ScrollLock", "Equal"), ("Pause", "Equal"), ("NumLock", "Backspace"),
];

fn center_x(name: &str) -> Option<f32> {
    for row in ROWS.iter() {
        let mut x = 0.0;
        for (n, w) in row.iter() {
            if *n == name {
                return Some(x + w / 2.0);
            }
            x += w;
        }
    }
    None
}

fn position_x(name: &str) -> Option<f32> {
    if let Some(x) = center_x(name) {
        return Some(x);
    }
    if let Some((_, to)) = ALIAS.iter().find(|(from, _)| *from == name) {
        return center_x(to);
    }
    if name.starts_with("Numpad") {
        return center_x("Enter");
    }
    if name.starts_with('F') && name[1..].chars().all(|c| c.is_ascii_digit()) && name.len() > 1 {
        return center_x("Equal");
    }
    None
}

/// 左爪 L、右爪 R，空格 S（由画面左右交替）。键盘中线大约在 T/Y 之间。
pub fn side(name: Option<&str>) -> &'static str {
    let Some(name) = name else { return "R" };
    if name == "Space" {
        return "S";
    }
    match position_x(name) {
        Some(x) if x < 7.2 => "L",
        _ => "R",
    }
}

const F_KEYS: [&str; 24] = [
    "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12",
    "F13", "F14", "F15", "F16", "F17", "F18", "F19", "F20", "F21", "F22", "F23", "F24",
];
const LETTERS: [&str; 26] = [
    "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M",
    "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z",
];
const DIGITS: [&str; 10] = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const NUMPAD: [&str; 10] = [
    "Numpad0", "Numpad1", "Numpad2", "Numpad3", "Numpad4",
    "Numpad5", "Numpad6", "Numpad7", "Numpad8", "Numpad9",
];

/// macOS 虚拟键码（kVK_*）→ 键名
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub fn mac_name(code: u16) -> Option<&'static str> {
    Some(match code {
        0x00 => "A", 0x01 => "S", 0x02 => "D", 0x03 => "F", 0x04 => "H", 0x05 => "G",
        0x06 => "Z", 0x07 => "X", 0x08 => "C", 0x09 => "V", 0x0A => "Backquote", 0x0B => "B",
        0x0C => "Q", 0x0D => "W", 0x0E => "E", 0x0F => "R", 0x10 => "Y", 0x11 => "T",
        0x12 => "1", 0x13 => "2", 0x14 => "3", 0x15 => "4", 0x16 => "6", 0x17 => "5",
        0x18 => "Equal", 0x19 => "9", 0x1A => "7", 0x1B => "Minus", 0x1C => "8", 0x1D => "0",
        0x1E => "BracketRight", 0x1F => "O", 0x20 => "U", 0x21 => "BracketLeft", 0x22 => "I", 0x23 => "P",
        0x24 => "Enter", 0x25 => "L", 0x26 => "J", 0x27 => "Quote", 0x28 => "K", 0x29 => "Semicolon",
        0x2A => "Backslash", 0x2B => "Comma", 0x2C => "Slash", 0x2D => "N", 0x2E => "M", 0x2F => "Period",
        0x30 => "Tab", 0x31 => "Space", 0x32 => "Backquote", 0x33 => "Backspace", 0x35 => "Escape",
        0x36 => "MetaRight", 0x37 => "Meta", 0x38 => "Shift", 0x39 => "CapsLock", 0x3A => "Alt",
        0x3B => "Ctrl", 0x3C => "ShiftRight", 0x3D => "AltRight", 0x3E => "CtrlRight", 0x3F => "Fn",
        0x41 => "NumpadDecimal", 0x43 => "NumpadMultiply", 0x45 => "NumpadAdd", 0x47 => "NumLock",
        0x4B => "NumpadDivide", 0x4C => "NumpadEnter", 0x4E => "NumpadSubtract", 0x51 => "NumpadEqual",
        0x52 => "Numpad0", 0x53 => "Numpad1", 0x54 => "Numpad2", 0x55 => "Numpad3", 0x56 => "Numpad4",
        0x57 => "Numpad5", 0x58 => "Numpad6", 0x59 => "Numpad7", 0x5B => "Numpad8", 0x5C => "Numpad9",
        0x5D => "Backslash", 0x5E => "Slash",
        0x7A => "F1", 0x78 => "F2", 0x63 => "F3", 0x76 => "F4", 0x60 => "F5", 0x61 => "F6",
        0x62 => "F7", 0x64 => "F8", 0x65 => "F9", 0x6D => "F10", 0x67 => "F11", 0x6F => "F12",
        0x69 => "F13", 0x6B => "F14", 0x71 => "F15", 0x6A => "F16", 0x40 => "F17", 0x4F => "F18",
        0x50 => "F19", 0x5A => "F20",
        0x72 => "Insert", 0x73 => "Home", 0x74 => "PageUp", 0x75 => "Delete", 0x77 => "End",
        0x79 => "PageDown", 0x7B => "ArrowLeft", 0x7C => "ArrowRight", 0x7D => "ArrowDown", 0x7E => "ArrowUp",
        _ => return None,
    })
}

/// macOS 修饰键只发 flagsChanged：按下（而不是松开）时返回 true。CapsLock 每按一次发一次。
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub fn mac_modifier_down(code: u16, flags: u64) -> bool {
    let mask: u64 = match code {
        0x38 => 0x0000_0002, // 左 Shift
        0x3C => 0x0000_0004, // 右 Shift
        0x3B => 0x0000_0001, // 左 Control
        0x3E => 0x0000_2000, // 右 Control
        0x3A => 0x0000_0020, // 左 Option
        0x3D => 0x0000_0040, // 右 Option
        0x37 => 0x0000_0008, // 左 Command
        0x36 => 0x0000_0010, // 右 Command
        0x3F => 0x0080_0000, // fn
        0x39 => return true, // CapsLock
        _ => return false,
    };
    flags & mask != 0
}

/// Windows 虚拟键码（VK_*）→ 键名。extended：低级钩子里的 LLKHF_EXTENDED。
#[cfg_attr(not(windows), allow(dead_code))]
pub fn win_name(vk: u32, extended: bool) -> Option<&'static str> {
    Some(match vk {
        0x41..=0x5A => LETTERS[(vk - 0x41) as usize],
        0x30..=0x39 => DIGITS[(vk - 0x30) as usize],
        0x60..=0x69 => NUMPAD[(vk - 0x60) as usize],
        0x70..=0x87 => F_KEYS[(vk - 0x70) as usize],
        0x08 => "Backspace",
        0x09 => "Tab",
        0x0D => if extended { "NumpadEnter" } else { "Enter" },
        0x10 | 0xA0 => "Shift",
        0xA1 => "ShiftRight",
        0x11 => if extended { "CtrlRight" } else { "Ctrl" },
        0xA2 => "Ctrl",
        0xA3 => "CtrlRight",
        0x12 => if extended { "AltRight" } else { "Alt" },
        0xA4 => "Alt",
        0xA5 => "AltRight",
        0x5B => "Meta",
        0x5C => "MetaRight",
        0x5D => "Fn",
        0x13 => "Pause",
        0x14 => "CapsLock",
        0x1B => "Escape",
        0x20 => "Space",
        0x21 => "PageUp",
        0x22 => "PageDown",
        0x23 => "End",
        0x24 => "Home",
        0x25 => "ArrowLeft",
        0x26 => "ArrowUp",
        0x27 => "ArrowRight",
        0x28 => "ArrowDown",
        0x2C => "PrintScreen",
        0x2D => "Insert",
        0x2E => "Delete",
        0x6A => "NumpadMultiply",
        0x6B => "NumpadAdd",
        0x6D => "NumpadSubtract",
        0x6E => "NumpadDecimal",
        0x6F => "NumpadDivide",
        0x90 => "NumLock",
        0x91 => "ScrollLock",
        0xBA => "Semicolon",
        0xBB => "Equal",
        0xBC => "Comma",
        0xBD => "Minus",
        0xBE => "Period",
        0xBF => "Slash",
        0xC0 => "Backquote",
        0xDB => "BracketLeft",
        0xDC | 0xE2 => "Backslash",
        0xDD => "BracketRight",
        0xDE => "Quote",
        _ => return None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sides_match_keymap_js() {
        // 对照值来自 node -e "require('./src/shared/keymap.js').side(...)"
        let expected = "Q:L T:L Y:L H:R Space:S Shift:L Enter:R Escape:L F12:R Numpad5:R Backquote:L Backspace:R \
                        Tab:L CapsLock:L B:L N:R 6:L 7:R Meta:L Alt:L Fn:R ArrowLeft:R";
        for pair in expected.split_whitespace() {
            let (name, want) = pair.split_once(':').unwrap();
            assert_eq!(side(Some(name)), want, "{name}");
        }
        assert_eq!(side(None), "R");
    }

    #[test]
    fn key_names() {
        assert_eq!(mac_name(0x0C), Some("Q"));
        assert_eq!(mac_name(0x31), Some("Space"));
        assert_eq!(win_name(0x51, false), Some("Q"));
        assert_eq!(win_name(0x0D, true), Some("NumpadEnter"));
        assert_eq!(win_name(0x70 + 11, false), Some("F12"));
        assert!(mac_modifier_down(0x38, 0x0002_0002));
        assert!(!mac_modifier_down(0x38, 0x0000_0100));
    }
}
