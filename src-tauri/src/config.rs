// 设置存在 config.json 里（和 Electron 版同一个位置：
// macOS ~/Library/Application Support/DeskPals，Windows %APPDATA%\DeskPals），老用户升级后设置还在。
// 自定义角色（含照片）也存在这里，只在本机。
use serde_json::{json, Map, Value};
use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

pub fn defaults() -> Value {
    json!({
        "typist": "cat-tuxedo",
        "companions": ["dog-shiba"],
        "scale": 1,
        "showKeyLabels": true,
        "privacyMode": false,
        "paused": false,
        "position": null,
        "launchAtLogin": false,
        "customCharacters": []
    })
}

pub struct Store {
    path: PathBuf,
    data: Mutex<Value>,
    dirty: AtomicBool,
}

impl Store {
    pub fn load(path: PathBuf) -> Self {
        let mut data = defaults();
        if let Ok(text) = fs::read_to_string(&path) {
            if let Ok(Value::Object(saved)) = serde_json::from_str::<Value>(&text) {
                merge(&mut data, saved);
            }
        }
        Store { path, data: Mutex::new(data), dirty: AtomicBool::new(false) }
    }

    pub fn get(&self) -> Value {
        self.data.lock().map(|d| d.clone()).unwrap_or_else(|_| defaults())
    }

    pub fn set(&self, patch: Value) {
        let Ok(mut data) = self.data.lock() else { return };
        if let Value::Object(p) = patch {
            merge(&mut data, p);
            self.dirty.store(true, Ordering::SeqCst);
        }
    }

    /// 有改动才写盘；先写临时文件再改名，写到一半退出也不会把设置弄坏。
    pub fn save(&self) {
        if !self.dirty.swap(false, Ordering::SeqCst) {
            return;
        }
        let text = match self.data.lock() {
            Ok(d) => serde_json::to_string_pretty(&*d).unwrap_or_default(),
            Err(_) => return,
        };
        if let Some(dir) = self.path.parent() {
            let _ = fs::create_dir_all(dir);
        }
        let tmp = self.path.with_extension("json.tmp");
        if fs::write(&tmp, text).is_ok() {
            let _ = fs::rename(&tmp, &self.path);
        }
    }
}

fn merge(data: &mut Value, patch: Map<String, Value>) {
    if let Value::Object(d) = data {
        for (k, v) in patch {
            d.insert(k, v);
        }
    }
}
