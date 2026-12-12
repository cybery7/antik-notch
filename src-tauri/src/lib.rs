mod antigravity;
mod media;
mod notifications;
mod shelf;
mod system;
mod volume;

use antigravity::{
    check_hooks_installed, install_hooks, start_hook_server, start_transcript_watcher,
    AgentSnapshot, HookInstallStatus, SharedAgentState,
};
use media::{control_media, query_media_state, MediaState};
use shelf::{
    copy_file_to_clipboard, inspect_files, open_in_default_app, pick_files_dialog,
    reveal_file_in_explorer, start_native_drag, ShelfFileInfo,
};
use std::sync::{Arc, Mutex};
use system::{
    disable_dwm_edge_shadow, is_autostart_enabled, read_battery_info, set_autostart_enabled,
    start_cursor_hit_loop, BatteryInfo, IslandHitState,
};
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, State, WebviewWindow,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use volume::{
    flip_system_mute, read_system_volume, start_volume_watcher, write_system_volume, VolumeState,
};

const OVERLAY_WIDTH: f64 = 760.0;
const OVERLAY_HEIGHT: f64 = 310.0;

fn anchor_fixed_overlay(window: &WebviewWindow) {
    let _ = window.set_size(LogicalSize::new(OVERLAY_WIDTH, OVERLAY_HEIGHT));
    if let Ok(Some(monitor)) = window.primary_monitor() {
        let scale = monitor.scale_factor();
        let screen_w = monitor.size().width as f64 / scale;
        let x = ((screen_w - OVERLAY_WIDTH) / 2.0).max(0.0);
        let _ = window.set_position(LogicalPosition::new(x, 0.0));
    }
    disable_dwm_edge_shadow(window);
}

#[tauri::command]
fn set_island_hit_region(
    hit_state: State<'_, Arc<Mutex<IslandHitState>>>,
    expanded: bool,
    width: f64,
    height: f64,
) {
    if let Ok(mut s) = hit_state.lock() {
        s.expanded = expanded;
        s.width = width;
        s.height = height;
    }
}

#[tauri::command]
fn get_antigravity_state(state: State<'_, SharedAgentState>) -> AgentSnapshot {
    state
        .snapshot
        .lock()
        .map(|s| s.clone())
        .unwrap_or_default()
}

#[tauri::command]
fn acknowledge_antigravity_done(state: State<'_, SharedAgentState>) -> AgentSnapshot {
    state.mark_done_viewed()
}

#[tauri::command]
fn reset_antigravity_idle(state: State<'_, SharedAgentState>) -> AgentSnapshot {
    state.reset_to_idle()
}

#[tauri::command]
fn check_antigravity_hooks() -> HookInstallStatus {
    check_hooks_installed()
}

#[tauri::command]
fn install_antigravity_hooks() -> Result<HookInstallStatus, String> {
    install_hooks()
}

#[tauri::command]
async fn get_media_state() -> MediaState {
    tokio::task::spawn_blocking(query_media_state)
        .await
        .unwrap_or_default()
}

#[tauri::command]
async fn media_control(action: String) -> Result<bool, String> {
    tokio::task::spawn_blocking(move || control_media(&action))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
fn inspect_shelf_files(paths: Vec<String>) -> Vec<ShelfFileInfo> {
    inspect_files(paths)
}

#[tauri::command]
fn open_shelf_file(path: String) -> Result<(), String> {
    open_in_default_app(&path)
}

#[tauri::command]
fn reveal_shelf_file(path: String) -> Result<(), String> {
    reveal_file_in_explorer(&path)
}

#[tauri::command]
fn copy_shelf_file(path: String) -> Result<(), String> {
    copy_file_to_clipboard(&path)
}

#[tauri::command]
async fn pick_shelf_files() -> Vec<ShelfFileInfo> {
    tokio::task::spawn_blocking(pick_files_dialog)
        .await
        .unwrap_or_default()
}

#[tauri::command]
fn start_shelf_drag(window: WebviewWindow, path: String) -> Result<(), String> {
    start_native_drag(&window, path)
}

#[tauri::command]
fn get_battery_info() -> BatteryInfo {
    read_battery_info()
}

#[tauri::command]
fn get_autostart() -> bool {
    is_autostart_enabled()
}

#[tauri::command]
fn set_autostart(enabled: bool) -> Result<bool, String> {
    set_autostart_enabled(enabled)
}

#[tauri::command]
fn get_system_volume() -> VolumeState {
    read_system_volume()
}

#[tauri::command]
fn set_system_volume(level: u8) -> Result<VolumeState, String> {
    write_system_volume(level)
}

#[tauri::command]
fn toggle_system_mute() -> Result<VolumeState, String> {
    flip_system_mute()
}

fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let toggle_item =
        MenuItem::with_id(app, "toggle", "Orolchani ochish / yopish", true, None::<&str>)?;
    let hooks_item = MenuItem::with_id(app, "hooks", "Antigravity'ga ulash", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "Chiqish", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&toggle_item, &hooks_item, &quit_item])?;

    let mut builder = TrayIconBuilder::new()
        .tooltip("Antik — Antigravity Dynamic Island")
        .menu(&menu)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "toggle" => {
                let _ = app.emit("toggle-island", ());
            }
            "hooks" => {
                let _ = install_hooks();
                let _ = app.emit("hooks-updated", ());
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    }

    builder.build(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let hit_state = Arc::new(Mutex::new(IslandHitState::default()));
    let hit_state_for_setup = hit_state.clone();

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(hit_state)
        .setup(move |app| {
            let handle = app.handle().clone();
            let agent_state = SharedAgentState::new(handle.clone());
            start_hook_server(agent_state.clone());
            start_transcript_watcher(agent_state.clone());
            start_volume_watcher(handle.clone());
            notifications::start_notification_watcher(handle.clone());
            app.manage(agent_state);

            if let Some(window) = app.get_webview_window("main") {
                anchor_fixed_overlay(&window);
                start_cursor_hit_loop(window, hit_state_for_setup);
            }

            let _ = setup_tray(&handle);

            // Global shortcut Ctrl + Alt + T
            let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyT);
            let app_for_shortcut = handle.clone();
            let _ = app.global_shortcut().on_shortcut(shortcut, move |_app, _sc, event| {
                if event.state() == ShortcutState::Pressed {
                    let _ = app_for_shortcut.emit("toggle-island", ());
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            set_island_hit_region,
            get_antigravity_state,
            acknowledge_antigravity_done,
            reset_antigravity_idle,
            check_antigravity_hooks,
            install_antigravity_hooks,
            get_media_state,
            media_control,
            inspect_shelf_files,
            open_shelf_file,
            reveal_shelf_file,
            copy_shelf_file,
            pick_shelf_files,
            start_shelf_drag,
            get_battery_info,
            get_autostart,
            set_autostart,
            get_system_volume,
            set_system_volume,
            toggle_system_mute,
        ])
        .run(tauri::generate_context!())
        .expect("Antik ishga tushirishda xatolik yuz berdi");
}
