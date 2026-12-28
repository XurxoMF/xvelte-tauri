#[cfg(any(desktop, feature = "mobile-smoke"))]
use tauri::Listener;
#[cfg(all(mobile, feature = "mobile-smoke"))]
use tauri::Manager;
#[cfg(desktop)]
use tauri::RunEvent;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(desktop)]
    let smoke = std::env::var_os("XVELTE_TAURI_SMOKE").is_some();
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_xvelte::init())
        .setup(move |_app| {
            #[cfg(desktop)]
            if smoke {
                let handle = _app.handle().clone();
                _app.once("xvelte-tauri-smoke-result", move |event| {
                    let passed = event.payload() == "null";
                    if !passed {
                        eprintln!("Desktop smoke test failed: {}", event.payload());
                    }
                    handle.exit(i32::from(!passed));
                });
            }
            #[cfg(all(mobile, feature = "mobile-smoke"))]
            {
                let cache = _app.path().app_cache_dir()?;
                std::fs::create_dir_all(&cache)?;
                _app.once("xvelte-tauri-smoke-result", move |event| {
                    let result = cache.join("xvelte-tauri-smoke-result");
                    if let Err(error) = std::fs::write(result, event.payload()) {
                        eprintln!("Could not save the mobile smoke test result: {error}");
                    }
                });
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building the xvelte-tauri playground");

    app.run(move |_app, _event| {
        #[cfg(desktop)]
        if smoke
            && let RunEvent::ExitRequested {
                code: None, api, ..
            } = _event
        {
            api.prevent_exit();
        }
    });
}
