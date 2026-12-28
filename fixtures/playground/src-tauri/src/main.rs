#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{Listener, RunEvent};

fn main() {
    let smoke = std::env::var_os("XVELTE_TAURI_SMOKE").is_some();
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_xvelte::init())
        .setup(move |app| {
            if smoke {
                let handle = app.handle().clone();
                app.once("xvelte-tauri-smoke-result", move |event| {
                    let passed = event.payload() == "null";
                    if !passed {
                        eprintln!("Desktop smoke test failed: {}", event.payload());
                    }
                    handle.exit(i32::from(!passed));
                });
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building the xvelte-tauri playground")
        .run(move |_app, event| {
            if smoke
                && let RunEvent::ExitRequested {
                    code: None, api, ..
                } = event
            {
                api.prevent_exit();
            }
        });
}
