use serde::Serialize;
use std::sync::{Arc, Mutex};
use tauri::{Emitter, WebviewWindow};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatteryInfo {
    pub has_battery: bool,
    pub battery_percent: u8,
    pub is_charging: bool,
}

impl Default for BatteryInfo {
    fn default() -> Self {
        Self {
            has_battery: false,
            battery_percent: 100,
            is_charging: false,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CursorPoint {
    pub nx: f32,
    pub ny: f32,
}

#[derive(Debug, Clone)]
pub struct IslandHitState {
    pub expanded: bool,
    pub width: f64,
    pub height: f64,
}

impl Default for IslandHitState {
    fn default() -> Self {
        Self {
            expanded: false,
            width: 236.0,
            height: 40.0,
        }
    }
}

/// Removes Windows 11 1px border & rounded-corner shadow WITHOUT disabling DWM
/// (IMPORTANT: Never set DWMNCRP_DISABLED — that forces legacy Windows Classic title bar!).
#[cfg(target_os = "windows")]
pub fn disable_dwm_edge_shadow(window: &WebviewWindow) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::Graphics::Dwm::{
        DwmSetWindowAttribute, DWMWA_BORDER_COLOR, DWMWA_WINDOW_CORNER_PREFERENCE,
        DWMWCP_DONOTROUND,
    };

    if let Ok(raw_hwnd) = window.hwnd() {
        let hwnd = HWND(raw_hwnd.0 as _);
        unsafe {
            let corner_pref = DWMWCP_DONOTROUND;
            let _ = DwmSetWindowAttribute(
                hwnd,
                DWMWA_WINDOW_CORNER_PREFERENCE,
                &corner_pref as *const _ as *const _,
                std::mem::size_of_val(&corner_pref) as u32,
            );

            // 0xFFFFFFFE = DWMWA_COLOR_NONE (hides Windows 11 subtle 1px border cleanly)
            let no_border: u32 = 0xFFFFFFFE;
            let _ = DwmSetWindowAttribute(
                hwnd,
                DWMWA_BORDER_COLOR,
                &no_border as *const _ as *const _,
                std::mem::size_of_val(&no_border) as u32,
            );

            // Refresh Windows Explorer icon cache so upgraded desktop shortcut immediately shows the new icon
            windows::Win32::UI::Shell::SHChangeNotify(
                windows::Win32::UI::Shell::SHCNE_ASSOCCHANGED,
                windows::Win32::UI::Shell::SHCNF_IDLIST,
                None,
                None,
            );
        }
    }
}

#[cfg(not(target_os = "windows"))]
pub fn disable_dwm_edge_shadow(_window: &WebviewWindow) {}

#[cfg(target_os = "windows")]
pub fn read_battery_info() -> BatteryInfo {
    use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};

    let mut info = BatteryInfo::default();
    unsafe {
        let mut power = SYSTEM_POWER_STATUS::default();
        if GetSystemPowerStatus(&mut power).is_ok() {
            let no_battery = (power.BatteryFlag & 128) != 0 || power.BatteryLifePercent == 255;
            if !no_battery {
                info.has_battery = true;
                info.battery_percent = power.BatteryLifePercent.min(100);
                info.is_charging = power.ACLineStatus == 1;
            }
        }
    }
    info
}

#[cfg(target_os = "linux")]
pub fn read_battery_info() -> BatteryInfo {
    let mut info = BatteryInfo::default();
    let Ok(entries) = std::fs::read_dir("/sys/class/power_supply") else {
        return info;
    };

    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        let is_battery = name.starts_with("BAT")
            || std::fs::read_to_string(path.join("type"))
                .map(|t| t.trim().eq_ignore_ascii_case("Battery"))
                .unwrap_or(false);
        if !is_battery {
            continue;
        }

        if let Ok(cap_str) = std::fs::read_to_string(path.join("capacity")) {
            if let Ok(cap) = cap_str.trim().parse::<u8>() {
                info.has_battery = true;
                info.battery_percent = cap.min(100);
                info.is_charging = std::fs::read_to_string(path.join("status"))
                    .map(|s| s.trim().eq_ignore_ascii_case("Charging"))
                    .unwrap_or(false);
                break;
            }
        }
    }
    info
}

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
pub fn read_battery_info() -> BatteryInfo {
    BatteryInfo::default()
}

/// Native Windows cursor tracker:
/// - Toggles click-through (`set_ignore_cursor_events`) instantaneously without resizing the OS window
/// - Also widens top capture zone while left mouse button is held (so Drag & Drop files onto the notch ALWAYS works!)
/// - Emits throttled `cursor-pos` for AntikEyes
#[cfg(target_os = "windows")]
pub fn start_cursor_hit_loop(window: WebviewWindow, hit_state: Arc<Mutex<IslandHitState>>) {
    use windows::Win32::Foundation::POINT;
    use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON};
    use windows::Win32::UI::WindowsAndMessaging::{
        GetCursorPos, GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN,
    };

    std::thread::spawn(move || {
        let mut ignoring = true;
        let _ = window.set_ignore_cursor_events(true);

        let mut last_emitted_nx = 0.0f32;
        let mut last_emitted_ny = 0.0f32;
        let mut tick_count: u32 = 0;

        loop {
            std::thread::sleep(std::time::Duration::from_millis(16));
            tick_count = tick_count.wrapping_add(1);

            let mut pt = POINT::default();
            let ok = unsafe { GetCursorPos(&mut pt).is_ok() };
            if !ok {
                continue;
            }

            let lbutton_down = unsafe { (GetAsyncKeyState(VK_LBUTTON.0 as i32) as u16 & 0x8000) != 0 };

            let scale = window
                .primary_monitor()
                .ok()
                .flatten()
                .map(|m| m.scale_factor())
                .unwrap_or(1.0);

            let sw_phys = unsafe { GetSystemMetrics(SM_CXSCREEN).max(1) as f64 };
            let sh_phys = unsafe { GetSystemMetrics(SM_CYSCREEN).max(1) as f64 };

            let (expanded, active_w, active_h) = hit_state
                .lock()
                .map(|s| (s.expanded, s.width * scale, s.height * scale))
                .unwrap_or((false, 236.0 * scale, 40.0 * scale));

            // If dragging with left mouse button near top edge, enlarge drop zone slightly so OLE drop lands cleanly
            let drop_boost_w = if !expanded && lbutton_down { 80.0 * scale } else { 0.0 };
            let drop_boost_h = if !expanded && lbutton_down { 32.0 * scale } else { 0.0 };

            let half_w = (active_w + drop_boost_w) / 2.0 + 6.0 * scale;
            let center_x = sw_phys / 2.0;
            let inside = (pt.x as f64) >= (center_x - half_w)
                && (pt.x as f64) <= (center_x + half_w)
                && (pt.y as f64) >= 0.0
                && (pt.y as f64) <= (active_h + drop_boost_h + 6.0 * scale);

            let should_ignore = !inside;
            if should_ignore != ignoring {
                ignoring = should_ignore;
                let _ = window.set_ignore_cursor_events(ignoring);
                let _ = window.emit("notch-pointer", inside);
            }

            if tick_count % 4 == 0 {
                let nx = (((pt.x as f64 / sw_phys) * 2.0 - 1.0) as f32).clamp(-1.0, 1.0);
                let ny = ((pt.y as f64 / sh_phys) as f32).clamp(0.0, 1.0);
                if (nx - last_emitted_nx).abs() > 0.03 || (ny - last_emitted_ny).abs() > 0.03 {
                    last_emitted_nx = nx;
                    last_emitted_ny = ny;
                    let _ = window.emit("cursor-pos", CursorPoint { nx, ny });
                }
            }
        }
    });
}

/// Native Linux cursor tracker (X11 click-through + AntikEyes; safe fallback on pure Wayland)
#[cfg(target_os = "linux")]
pub fn start_cursor_hit_loop(window: WebviewWindow, hit_state: Arc<Mutex<IslandHitState>>) {
    std::thread::spawn(move || {
        let mut ignoring = false;
        let mut last_emitted_nx = 0.0f32;
        let mut last_emitted_ny = 0.0f32;
        let mut tick_count: u32 = 0;
        let mut fail_streak: u32 = 0;

        loop {
            std::thread::sleep(std::time::Duration::from_millis(20));
            tick_count = tick_count.wrapping_add(1);

            let Ok(pt) = window.cursor_position() else {
                fail_streak = fail_streak.saturating_add(1);
                // On pure Wayland where global cursor_position is restricted, keep window interactive
                if fail_streak >= 10 && ignoring {
                    ignoring = false;
                    let _ = window.set_ignore_cursor_events(false);
                }
                continue;
            };
            fail_streak = 0;

            let Some(monitor) = window.primary_monitor().ok().flatten() else {
                continue;
            };
            let scale = monitor.scale_factor();
            let mon_pos = monitor.position();
            let sw_phys = (monitor.size().width.max(1)) as f64;
            let sh_phys = (monitor.size().height.max(1)) as f64;

            let (_expanded, active_w, active_h) = hit_state
                .lock()
                .map(|s| (s.expanded, s.width * scale, s.height * scale))
                .unwrap_or((false, 236.0 * scale, 40.0 * scale));

            let half_w = active_w / 2.0 + 8.0 * scale;
            let center_x = mon_pos.x as f64 + sw_phys / 2.0;
            let top_y = mon_pos.y as f64;
            let inside = pt.x >= (center_x - half_w)
                && pt.x <= (center_x + half_w)
                && pt.y >= top_y
                && pt.y <= (top_y + active_h + 8.0 * scale);

            let should_ignore = !inside;
            if should_ignore != ignoring {
                ignoring = should_ignore;
                let _ = window.set_ignore_cursor_events(ignoring);
                let _ = window.emit("notch-pointer", inside);
            }

            if tick_count % 3 == 0 {
                let rel_x = (pt.x - mon_pos.x as f64) / sw_phys;
                let rel_y = (pt.y - top_y) / sh_phys;
                let nx = ((rel_x * 2.0 - 1.0) as f32).clamp(-1.0, 1.0);
                let ny = (rel_y as f32).clamp(0.0, 1.0);
                if (nx - last_emitted_nx).abs() > 0.03 || (ny - last_emitted_ny).abs() > 0.03 {
                    last_emitted_nx = nx;
                    last_emitted_ny = ny;
                    let _ = window.emit("cursor-pos", CursorPoint { nx, ny });
                }
            }
        }
    });
}

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
pub fn start_cursor_hit_loop(_window: WebviewWindow, _hit_state: Arc<Mutex<IslandHitState>>) {}

#[cfg(target_os = "windows")]
const AUTOSTART_REG_KEY: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
#[cfg(target_os = "windows")]
const AUTOSTART_VALUE_NAME: &str = "AntikNotch";

#[cfg(target_os = "windows")]
pub fn is_autostart_enabled() -> bool {
    use std::os::windows::process::CommandExt;
    use std::process::Command;
    const CREATE_NO_WINDOW: u32 = 0x08000000;

    Command::new("reg")
        .args(["query", AUTOSTART_REG_KEY, "/v", AUTOSTART_VALUE_NAME])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .map(|o| o.status.success())
        .unwrap_or(false)
}

#[cfg(target_os = "linux")]
fn linux_autostart_file() -> Option<std::path::PathBuf> {
    dirs::config_dir().map(|d| d.join("autostart").join("antik-notch.desktop"))
}

#[cfg(target_os = "linux")]
pub fn is_autostart_enabled() -> bool {
    linux_autostart_file()
        .map(|p| p.exists())
        .unwrap_or(false)
}

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
pub fn is_autostart_enabled() -> bool {
    false
}

#[cfg(target_os = "windows")]
pub fn set_autostart_enabled(enabled: bool) -> Result<bool, String> {
    use std::os::windows::process::CommandExt;
    use std::process::Command;
    const CREATE_NO_WINDOW: u32 = 0x08000000;

    if enabled {
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let quoted = format!("\"{}\"", exe.display());
        let out = Command::new("reg")
            .args([
                "add",
                AUTOSTART_REG_KEY,
                "/v",
                AUTOSTART_VALUE_NAME,
                "/t",
                "REG_SZ",
                "/d",
                &quoted,
                "/f",
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|e| e.to_string())?;

        if !out.status.success() {
            return Err("Avto-ishga tushirishni yoqib bo‘lmadi".to_string());
        }
        Ok(true)
    } else {
        let _ = Command::new("reg")
            .args(["delete", AUTOSTART_REG_KEY, "/v", AUTOSTART_VALUE_NAME, "/f"])
            .creation_flags(CREATE_NO_WINDOW)
            .output();
        Ok(false)
    }
}

#[cfg(target_os = "linux")]
pub fn set_autostart_enabled(enabled: bool) -> Result<bool, String> {
    let desktop_path = linux_autostart_file()
        .ok_or_else(|| "Autostart papkasini topib bo‘lmadi".to_string())?;

    if enabled {
        if let Some(parent) = desktop_path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        // Inside an AppImage, $APPIMAGE holds the permanent path instead of /tmp/.mount_...
        let exec_path = std::env::var("APPIMAGE").unwrap_or_else(|_| {
            std::env::current_exe()
                .map(|p| p.display().to_string())
                .unwrap_or_else(|_| "antik-notch".to_string())
        });
        let content = format!(
            "[Desktop Entry]\nType=Application\nName=Antik\nComment=Google Antigravity Dynamic Island\nExec=\"{}\"\nTerminal=false\nX-GNOME-Autostart-enabled=true\n",
            exec_path
        );
        std::fs::write(&desktop_path, content).map_err(|e| e.to_string())?;
        Ok(true)
    } else {
        if desktop_path.exists() {
            let _ = std::fs::remove_file(&desktop_path);
        }
        Ok(false)
    }
}

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
pub fn set_autostart_enabled(_enabled: bool) -> Result<bool, String> {
    Ok(false)
}
