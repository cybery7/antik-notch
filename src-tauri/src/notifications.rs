use serde::Serialize;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OsNotificationPayload {
    pub id: String,
    pub app: String,
    pub title: String,
    pub body: String,
    pub timestamp: u64,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// Watches Windows 10/11 Toast Notification popups via lightweight EnumWindows + UI Automation.
/// Works in unpackaged Win32/Tauri apps without MSIX packaging or admin permissions.
#[cfg(target_os = "windows")]
pub fn start_notification_watcher(app: AppHandle) {
    use std::collections::HashMap;
    use windows::Win32::Foundation::{BOOL, HWND, LPARAM, RECT};
    use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};
    use windows::Win32::UI::Accessibility::{
        CUIAutomation, IUIAutomation, TreeScope_Descendants, UIA_TextControlTypeId,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetClassNameW, GetWindowRect, GetWindowTextW, IsWindowVisible,
    };

    unsafe extern "system" fn enum_toast_windows(hwnd: HWND, lparam: LPARAM) -> BOOL {
        if !IsWindowVisible(hwnd).as_bool() {
            return BOOL(1);
        }

        let mut class_buf = [0u16; 128];
        let clen = GetClassNameW(hwnd, &mut class_buf);
        if clen <= 0 {
            return BOOL(1);
        }
        let class_name = String::from_utf16_lossy(&class_buf[..clen as usize]);
        if class_name != "Windows.UI.Core.CoreWindow" {
            return BOOL(1);
        }

        let mut rect = RECT::default();
        if GetWindowRect(hwnd, &mut rect).is_err() {
            return BOOL(1);
        }
        let w = rect.right - rect.left;
        let h = rect.bottom - rect.top;
        // Windows 10/11 Toast banners are compact corner cards (typically ~360-420px wide, 64-480px tall)
        if !(240..=560).contains(&w) || !(56..=520).contains(&h) {
            return BOOL(1);
        }

        let mut title_buf = [0u16; 128];
        let tlen = GetWindowTextW(hwnd, &mut title_buf);
        let win_title = if tlen > 0 {
            String::from_utf16_lossy(&title_buf[..tlen as usize])
        } else {
            String::new()
        };

        let out = &mut *(lparam.0 as *mut Vec<(HWND, String)>);
        out.push((hwnd, win_title));
        BOOL(1)
    }

    fn is_toast_window_title(t: &str) -> bool {
        let lower = t.to_lowercase();
        lower.contains("notification")
            || lower.contains("уведомлен")
            || lower.contains("bildirishnoma")
            || lower.contains("bildirim")
            || lower.contains("benachrichtig")
            || lower.contains("notificación")
            || lower.contains("toast")
    }

    std::thread::spawn(move || unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let Ok(automation): windows::core::Result<IUIAutomation> =
            CoCreateInstance(&CUIAutomation, None, CLSCTX_ALL)
        else {
            return;
        };
        let Ok(true_cond) = automation.CreateTrueCondition() else {
            return;
        };

        let mut recent: HashMap<String, u64> = HashMap::new();

        loop {
            std::thread::sleep(std::time::Duration::from_millis(450));

            let mut candidates: Vec<(HWND, String)> = Vec::new();
            let ptr = &mut candidates as *mut Vec<(HWND, String)> as isize;
            let _ = EnumWindows(Some(enum_toast_windows), LPARAM(ptr));

            let now = now_ms();
            recent.retain(|_, ts| now.saturating_sub(*ts) < 25_000);

            for (hwnd, win_title) in candidates {
                let Ok(root) = automation.ElementFromHandle(hwnd) else {
                    continue;
                };
                let Ok(arr) = root.FindAll(TreeScope_Descendants, &true_cond) else {
                    continue;
                };
                let Ok(len) = arr.Length() else {
                    continue;
                };
                if len <= 0 || len > 80 {
                    continue;
                }

                let mut app_name = String::new();
                let mut title = String::new();
                let mut body_parts: Vec<String> = Vec::new();
                let mut generic_texts: Vec<String> = Vec::new();
                let mut saw_toast_marker = is_toast_window_title(&win_title);

                for i in 0..len {
                    let Ok(elem) = arr.GetElement(i) else {
                        continue;
                    };
                    let aid = elem
                        .CurrentAutomationId()
                        .map(|s| s.to_string())
                        .unwrap_or_default();

                    if aid == "NormalToastView"
                        || aid == "ToastCenterWindow"
                        || aid == "AppNameText"
                        || aid == "TitleText"
                        || aid == "MessageText"
                    {
                        saw_toast_marker = true;
                    }

                    let is_text = elem
                        .CurrentControlType()
                        .map(|ct| ct == UIA_TextControlTypeId)
                        .unwrap_or(false);
                    if !is_text {
                        continue;
                    }

                    let txt = elem
                        .CurrentName()
                        .map(|s| s.to_string().trim().to_string())
                        .unwrap_or_default();
                    if txt.is_empty() {
                        continue;
                    }

                    match aid.as_str() {
                        "AppNameText" | "AppDisplayName" => {
                            if app_name.is_empty() {
                                app_name = txt;
                            }
                        }
                        "TitleText" => {
                            if title.is_empty() {
                                title = txt;
                            }
                        }
                        "MessageText" | "AttributionText" => {
                            if !body_parts.contains(&txt) {
                                body_parts.push(txt);
                            }
                        }
                        _ => {
                            if !generic_texts.contains(&txt) {
                                generic_texts.push(txt);
                            }
                        }
                    }
                }

                if !saw_toast_marker {
                    continue;
                }

                // Fallback to generic text controls if specific AutomationIds weren't exposed
                if title.is_empty() && body_parts.is_empty() && !generic_texts.is_empty() {
                    if app_name.is_empty() && generic_texts.len() >= 2 {
                        app_name = generic_texts[0].clone();
                        title = generic_texts[1].clone();
                        if generic_texts.len() >= 3 {
                            body_parts.push(generic_texts[2].clone());
                        }
                    } else {
                        title = generic_texts[0].clone();
                        if generic_texts.len() >= 2 {
                            body_parts.push(generic_texts[1].clone());
                        }
                    }
                }

                let body = body_parts.join(" · ");
                if title.is_empty() && body.is_empty() {
                    continue;
                }
                if app_name.is_empty() {
                    app_name = "Bildirishnoma".to_string();
                }

                // Avoid echoing Antik's own notifications (prayer/water/focus already render natively!)
                let combined_lower = format!("{} {}", app_name, title).to_lowercase();
                if combined_lower.contains("antik")
                    || combined_lower.contains("namoz")
                    || combined_lower.contains("suv eslatmasi")
                {
                    continue;
                }

                let dedup_key = format!("{}|{}|{}", app_name, title, body);
                if recent.contains_key(&dedup_key) {
                    continue;
                }
                recent.insert(dedup_key, now);

                let payload = OsNotificationPayload {
                    id: format!("win-{}", now),
                    app: app_name,
                    title,
                    body,
                    timestamp: now,
                };
                let _ = app.emit("os-notification", payload);
            }
        }
    });
}

/// Watches Linux desktop notifications over D-Bus (`org.freedesktop.Notifications.Notify`)
#[cfg(target_os = "linux")]
pub fn start_notification_watcher(app: AppHandle) {
    use std::io::{BufRead, BufReader};
    use std::process::{Command, Stdio};

    std::thread::spawn(move || {
        let Ok(mut child) = Command::new("dbus-monitor")
            .args([
                "--session",
                "type='method_call',interface='org.freedesktop.Notifications',member='Notify'",
            ])
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
        else {
            return;
        };

        let Some(stdout) = child.stdout.take() else {
            return;
        };
        let reader = BufReader::new(stdout);

        let mut in_notify = false;
        let mut strings: Vec<String> = Vec::new();

        for line in reader.lines().map_while(Result::ok) {
            let trimmed = line.trim();
            if trimmed.starts_with("method call") && trimmed.contains("member=Notify") {
                in_notify = true;
                strings.clear();
                continue;
            }
            if !in_notify {
                continue;
            }
            if let Some(rest) = trimmed.strip_prefix("string \"") {
                if let Some(val) = rest.strip_suffix('"') {
                    strings.push(val.to_string());
                    // Notify signature strings in order: [0]=app_name, [1]=app_icon, [2]=summary, [3]=body
                    if strings.len() >= 4 {
                        in_notify = false;
                        let app_name = if strings[0].trim().is_empty() {
                            "Bildirishnoma".to_string()
                        } else {
                            strings[0].trim().to_string()
                        };
                        let title = strings[2].trim().to_string();
                        let body = strings[3].trim().to_string();

                        let lower = format!("{} {}", app_name, title).to_lowercase();
                        if !lower.contains("antik")
                            && !lower.contains("namoz")
                            && (!title.is_empty() || !body.is_empty())
                        {
                            let ts = now_ms();
                            let _ = app.emit(
                                "os-notification",
                                OsNotificationPayload {
                                    id: format!("lin-{}", ts),
                                    app: app_name,
                                    title,
                                    body,
                                    timestamp: ts,
                                },
                            );
                        }
                    }
                }
            }
        }
    });
}

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
pub fn start_notification_watcher(_app: AppHandle) {}
