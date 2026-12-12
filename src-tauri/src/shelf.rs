use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde::Serialize;
use std::{fs, path::Path, process::Command};
use tauri::WebviewWindow;

const DRAG_ICON_PNG: &[u8] = include_bytes!("../icons/32x32.png");

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShelfFileInfo {
    pub path: String,
    pub name: String,
    pub extension: String,
    pub size_bytes: u64,
    pub is_dir: bool,
    pub thumbnail: Option<String>,
}

fn read_image_thumbnail(path: &Path, ext: &str, size_bytes: u64) -> Option<String> {
    if size_bytes == 0 || size_bytes > 3_500_000 {
        return None;
    }
    let mime = match ext {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "bmp" => "image/bmp",
        _ => return None,
    };
    let bytes = fs::read(path).ok()?;
    Some(format!("data:{};base64,{}", mime, STANDARD.encode(&bytes)))
}

pub fn inspect_files(paths: Vec<String>) -> Vec<ShelfFileInfo> {
    paths
        .into_iter()
        .filter_map(|p| {
            let path = Path::new(&p);
            let meta = fs::metadata(path).ok()?;
            let name = path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or(&p)
                .to_string();
            let extension = path
                .extension()
                .and_then(|e| e.to_str())
                .unwrap_or("")
                .to_lowercase();
            let is_dir = meta.is_dir();
            let size_bytes = meta.len();
            let thumbnail = if is_dir {
                None
            } else {
                read_image_thumbnail(path, &extension, size_bytes)
            };
            Some(ShelfFileInfo {
                path: p,
                name,
                extension,
                size_bytes,
                is_dir,
                thumbnail,
            })
        })
        .collect()
}

/// Initiates native OS drag-and-drop OUT of Antik's File Shelf into Desktop, Explorer, Telegram, Chrome, etc.
pub fn start_native_drag(window: &WebviewWindow, path: String) -> Result<(), String> {
    let file_path = Path::new(&path);
    if !file_path.exists() {
        return Err("Fayl topilmadi".to_string());
    }
    let raw_canonical = fs::canonicalize(file_path).unwrap_or_else(|_| file_path.to_path_buf());
    // Strip Windows extended-length prefix \\?\ so Explorer/Chrome/Telegram accept the dropped file cleanly
    let canonical_str = raw_canonical.to_string_lossy();
    let canonical = match canonical_str.strip_prefix(r"\\?\") {
        Some(stripped) => std::path::PathBuf::from(stripped),
        None => raw_canonical,
    };
    let ext = canonical
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();

    let preview = if matches!(ext.as_str(), "png" | "jpg" | "jpeg") {
        drag::Image::File(canonical.clone())
    } else {
        drag::Image::Raw(DRAG_ICON_PNG.to_vec())
    };

    let win_for_drag = window.clone();

    window
        .run_on_main_thread(move || {
            let item = drag::DragItem::Files(vec![canonical]);
            #[cfg(target_os = "linux")]
            {
                if let Ok(gtk_win) = win_for_drag.gtk_window() {
                    let _ = drag::start_drag(
                        &gtk_win,
                        item,
                        preview,
                        |_res, _pos| {},
                        drag::Options::default(),
                    );
                }
            }
            #[cfg(not(target_os = "linux"))]
            {
                let _ = drag::start_drag(
                    &win_for_drag,
                    item,
                    preview,
                    |_res, _pos| {},
                    drag::Options::default(),
                );
            }
        })
        .map_err(|e| e.to_string())
}

pub fn open_in_default_app(path: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        if !Path::new(path).exists() {
            return Err("Fayl topilmadi".to_string());
        }
        Command::new("cmd")
            .args(["/C", "start", "", path])
            .spawn()
            .map_err(|e| e.to_string())?;
        Ok(())
    }
    #[cfg(target_os = "linux")]
    {
        if !Path::new(path).exists() {
            return Err("Fayl topilmadi".to_string());
        }
        Command::new("xdg-open")
            .arg(path)
            .spawn()
            .map_err(|e| e.to_string())?;
        Ok(())
    }
    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    {
        let _ = path;
        Ok(())
    }
}

pub fn reveal_file_in_explorer(path: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        if !Path::new(path).exists() {
            return Err("Fayl topilmadi".to_string());
        }
        Command::new("explorer")
            .args(["/select,", path])
            .spawn()
            .map_err(|e| e.to_string())?;
        Ok(())
    }
    #[cfg(target_os = "linux")]
    {
        let p = Path::new(path);
        if !p.exists() {
            return Err("Fayl topilmadi".to_string());
        }
        let canonical = fs::canonicalize(p).unwrap_or_else(|_| p.to_path_buf());
        let uri = format!("file://{}", canonical.display());
        let dbus_ok = Command::new("gdbus")
            .args([
                "call",
                "--session",
                "--dest",
                "org.freedesktop.FileManager1",
                "--object-path",
                "/org/freedesktop/FileManager1",
                "--method",
                "org.freedesktop.FileManager1.ShowItems",
                &format!("['{}']", uri.replace('\'', "\\'")),
                "",
            ])
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false);

        if !dbus_ok {
            let target = p.parent().unwrap_or(p);
            Command::new("xdg-open")
                .arg(target)
                .spawn()
                .map_err(|e| e.to_string())?;
        }
        Ok(())
    }
    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    {
        let _ = path;
        Ok(())
    }
}

/// Puts the real Windows file onto the system clipboard as CF_HDROP (Ctrl+V anywhere)
#[cfg(target_os = "windows")]
pub fn copy_file_to_clipboard(path: &str) -> Result<(), String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows::Win32::Foundation::{HANDLE, HWND};
    use windows::Win32::System::DataExchange::{
        CloseClipboard, EmptyClipboard, OpenClipboard, SetClipboardData,
    };
    use windows::Win32::System::Memory::{GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE};
    use windows::Win32::UI::Shell::DROPFILES;

    const CF_HDROP: u32 = 15;

    if !Path::new(path).exists() {
        return Err("Fayl topilmadi".to_string());
    }

    let mut wide: Vec<u16> = OsStr::new(path).encode_wide().collect();
    wide.push(0);
    wide.push(0);

    let header_size = std::mem::size_of::<DROPFILES>();
    let total_bytes = header_size + wide.len() * 2;

    unsafe {
        let hmem = GlobalAlloc(GMEM_MOVEABLE, total_bytes).map_err(|e| e.to_string())?;
        let ptr = GlobalLock(hmem) as *mut u8;
        if ptr.is_null() {
            return Err("GlobalLock xatoligi".to_string());
        }

        let drop_header = DROPFILES {
            pFiles: header_size as u32,
            pt: Default::default(),
            fNC: false.into(),
            fWide: true.into(),
        };
        std::ptr::copy_nonoverlapping(
            &drop_header as *const DROPFILES as *const u8,
            ptr,
            header_size,
        );
        std::ptr::copy_nonoverlapping(
            wide.as_ptr() as *const u8,
            ptr.add(header_size),
            wide.len() * 2,
        );
        let _ = GlobalUnlock(hmem);

        OpenClipboard(HWND::default()).map_err(|e| e.to_string())?;
        let _ = EmptyClipboard();
        let res = SetClipboardData(CF_HDROP, HANDLE(hmem.0));
        let _ = CloseClipboard();
        res.map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[cfg(target_os = "linux")]
pub fn copy_file_to_clipboard(path: &str) -> Result<(), String> {
    use std::io::Write;
    use std::process::Stdio;

    let p = Path::new(path);
    if !p.exists() {
        return Err("Fayl topilmadi".to_string());
    }
    let canonical = fs::canonicalize(p).unwrap_or_else(|_| p.to_path_buf());
    let encoded: String = canonical
        .to_string_lossy()
        .chars()
        .map(|c| match c {
            ' ' => "%20".to_string(),
            '#' => "%23".to_string(),
            '?' => "%3F".to_string(),
            '%' => "%25".to_string(),
            _ => c.to_string(),
        })
        .collect();
    let uri_list = format!("file://{}\n", encoded);

    // 1. Wayland: wl-copy
    if std::env::var_os("WAYLAND_DISPLAY").is_some() {
        if let Ok(mut child) = Command::new("wl-copy")
            .args(["--type", "text/uri-list"])
            .stdin(Stdio::piped())
            .spawn()
        {
            if let Some(mut stdin) = child.stdin.take() {
                let _ = stdin.write_all(uri_list.as_bytes());
            }
            if child.wait().map(|s| s.success()).unwrap_or(false) {
                return Ok(());
            }
        }
    }

    // 2. X11: xclip
    if let Ok(mut child) = Command::new("xclip")
        .args(["-selection", "clipboard", "-t", "text/uri-list"])
        .stdin(Stdio::piped())
        .spawn()
    {
        if let Some(mut stdin) = child.stdin.take() {
            let _ = stdin.write_all(uri_list.as_bytes());
        }
        if child.wait().map(|s| s.success()).unwrap_or(false) {
            return Ok(());
        }
    }

    // 3. Fallback: xsel (plain path)
    if let Ok(mut child) = Command::new("xsel")
        .args(["--clipboard", "--input"])
        .stdin(Stdio::piped())
        .spawn()
    {
        if let Some(mut stdin) = child.stdin.take() {
            let _ = stdin.write_all(canonical.to_string_lossy().as_bytes());
        }
        let _ = child.wait();
    }

    Ok(())
}

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
pub fn copy_file_to_clipboard(_path: &str) -> Result<(), String> {
    Ok(())
}

/// Opens a native Windows multi-file picker dialog and returns real absolute paths
#[cfg(target_os = "windows")]
pub fn pick_files_dialog() -> Vec<ShelfFileInfo> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;

    let ps = r#"
Add-Type -AssemblyName System.Windows.Forms
$dlg = New-Object System.Windows.Forms.OpenFileDialog
$dlg.Multiselect = $true
$dlg.Title = 'Antik — Fayl javoniga fayl tanlang'
if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
  $dlg.FileNames | ForEach-Object { Write-Output $_ }
}
"#;

    let Ok(output) = Command::new("powershell")
        .args(["-NoProfile", "-STA", "-Command", ps])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
    else {
        return Vec::new();
    };

    let text = String::from_utf8_lossy(&output.stdout);
    let paths: Vec<String> = text
        .lines()
        .map(|l| l.trim().to_string())
        .filter(|l| !l.is_empty())
        .collect();

    inspect_files(paths)
}

#[cfg(target_os = "linux")]
pub fn pick_files_dialog() -> Vec<ShelfFileInfo> {
    // 1. GTK/GNOME standard: zenity
    if let Ok(output) = Command::new("zenity")
        .args([
            "--file-selection",
            "--multiple",
            "--separator=\n",
            "--title=Antik — Fayl javoniga fayl tanlang",
        ])
        .output()
    {
        if output.status.success() {
            let text = String::from_utf8_lossy(&output.stdout);
            let paths: Vec<String> = text
                .lines()
                .map(|l| l.trim().to_string())
                .filter(|l| !l.is_empty())
                .collect();
            return inspect_files(paths);
        }
        return Vec::new();
    }

    // 2. KDE Plasma fallback: kdialog
    if let Ok(output) = Command::new("kdialog")
        .args([
            "--getopenfilename",
            "--multiple",
            "--separate-output",
            "--title",
            "Antik — Fayl javoniga fayl tanlang",
        ])
        .output()
    {
        if output.status.success() {
            let text = String::from_utf8_lossy(&output.stdout);
            let paths: Vec<String> = text
                .lines()
                .map(|l| l.trim().to_string())
                .filter(|l| !l.is_empty())
                .collect();
            return inspect_files(paths);
        }
    }

    Vec::new()
}

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
pub fn pick_files_dialog() -> Vec<ShelfFileInfo> {
    Vec::new()
}
