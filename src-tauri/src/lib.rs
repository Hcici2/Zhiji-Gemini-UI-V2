use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager, State, WindowEvent,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_notification::NotificationExt;

struct DesktopPrefs {
    close_to_tray: AtomicBool,
}

#[tauri::command]
fn get_desktop_info() -> serde_json::Value {
    serde_json::json!({
        "runtime": "tauri-2",
        "platform": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "version": env!("CARGO_PKG_VERSION")
    })
}

#[tauri::command]
fn set_close_to_tray(enabled: bool, prefs: State<'_, DesktopPrefs>) {
    prefs.close_to_tray.store(enabled, Ordering::Relaxed);
}

#[tauri::command]
fn send_native_notification(app: tauri::AppHandle, title: String, body: String) -> Result<(), String> {
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
        .map_err(|e| e.to_string())
}

fn show_and_focus_main(app: &tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(DesktopPrefs {
            close_to_tray: AtomicBool::new(true),
        })
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_and_focus_main(app);
        }))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        show_and_focus_main(app);
                        let _ = app.emit("zhiji://quick-capture", ());
                    }
                })
                .build(),
        )
        .setup(|app| {
            // 系统托盘菜单：显示知己 / 快速速记 / 退出
            let show_item = MenuItem::with_id(app, "show", "显示知己", true, None::<&str>)?;
            let quick_item = MenuItem::with_id(app, "quick", "快速记一条 (Ctrl+Shift+Z)", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "完全退出", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quick_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::with_id("zhiji-tray")
                .menu(&menu)
                .tooltip("知己 ZHIJI · 个人知识与成长空间")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_and_focus_main(app),
                    "quick" => {
                        show_and_focus_main(app);
                        let _ = app.emit("zhiji://quick-capture", ());
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_and_focus_main(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            tray_builder.build(app)?;

            // 注册全局快捷键 Ctrl+Shift+Z（macOS 为 Cmd+Shift+Z）
            #[cfg(target_os = "macos")]
            let shortcut = Shortcut::new(Some(Modifiers::SUPER | Modifiers::SHIFT), Code::KeyZ);
            #[cfg(not(target_os = "macos"))]
            let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyZ);
            let _ = app.global_shortcut().register(shortcut);

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let prefs = window.state::<DesktopPrefs>();
                if prefs.close_to_tray.load(Ordering::Relaxed) {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_desktop_info,
            set_close_to_tray,
            send_native_notification
        ])
        .run(tauri::generate_context!())
        .expect("知己桌面端启动失败");
}
