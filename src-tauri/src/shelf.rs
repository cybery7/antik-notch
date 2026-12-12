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
    pub icon: Option<String>,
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

/// Extracts the real Windows Desktop / Explorer icon (`.exe`, `.lnk`, `.pdf`, `.docx`, folders, etc.)
/// via `SHGetFileInfoW` and encodes it as a transparent RGBA PNG data URL.
#[cfg(target_os = "windows")]
fn read_native_file_icon(path: &Path) -> Option<String> {
    use std::ffi::c_void;
    use std::os::windows::ffi::OsStrExt;
    use windows::core::PCWSTR;
    use windows::Win32::Graphics::Gdi::{
        CreateCompatibleDC, DeleteDC, DeleteObject, GetDIBits, GetObjectW, BITMAP, BITMAPINFO,
        BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS, HGDIOBJ,
    };
    use windows::Win32::Storage::FileSystem::FILE_FLAGS_AND_ATTRIBUTES;
    use windows::Win32::System::Com::{CoInitializeEx, COINIT_APARTMENTTHREADED};
    use windows::Win32::UI::Shell::{
        SHGetFileInfoW, SHFILEINFOW, SHGFI_ICON, SHGFI_LARGEICON,
    };
    use windows::Win32::UI::WindowsAndMessaging::{DestroyIcon, GetIconInfo, ICONINFO};

    let wide: Vec<u16> = path
        .as_os_str()
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();

    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);

        let mut shfi = SHFILEINFOW::default();
        let res = SHGetFileInfoW(
            PCWSTR(wide.as_ptr()),
            FILE_FLAGS_AND_ATTRIBUTES(0),
            Some(&mut shfi),
            std::mem::size_of::<SHFILEINFOW>() as u32,
            SHGFI_ICON | SHGFI_LARGEICON,
        );
        if res == 0 || shfi.hIcon.is_invalid() {
            return None;
        }
        let hicon = shfi.hIcon;

        let mut icon_info = ICONINFO::default();
        if GetIconInfo(hicon, &mut icon_info).is_err() {
            let _ = DestroyIcon(hicon);
            return None;
        }

        let hbm_color = icon_info.hbmColor;
        let hbm_mask = icon_info.hbmMask;

        let encoded = if !hbm_color.is_invalid() {
            let mut bmp = BITMAP::default();
            let got = GetObjectW(
                HGDIOBJ(hbm_color.0),
                std::mem::size_of::<BITMAP>() as i32,
                Some(&mut bmp as *mut BITMAP as *mut c_void),
            );

            let w = bmp.bmWidth.max(0) as u32;
            let h = bmp.bmHeight.abs().max(0) as u32;

            if got > 0 && w > 0 && h > 0 && w <= 256 && h <= 256 {
                let hdc = CreateCompatibleDC(None);
                let mut bmi = BITMAPINFO {
                    bmiHeader: BITMAPINFOHEADER {
                        biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                        biWidth: w as i32,
                        biHeight: -(h as i32), // top-down scanlines
                        biPlanes: 1,
                        biBitCount: 32,
                        biCompression: BI_RGB.0,
                        ..Default::default()
                    },
                    ..Default::default()
                };

                let mut pixels = vec![0u8; (w * h * 4) as usize];
                let lines = GetDIBits(
                    hdc,
                    hbm_color,
                    0,
                    h,
                    Some(pixels.as_mut_ptr() as *mut c_void),
                    &mut bmi,
                    DIB_RGB_COLORS,
                );

                if lines > 0 {
                    // Some legacy icons store 0 in the alpha channel and rely on the monochrome mask bitmap
                    let has_alpha = pixels.chunks_exact(4).any(|px| px[3] != 0);
                    if !has_alpha {
                        if !hbm_mask.is_invalid() {
                            let mut mask_pixels = vec![0u8; (w * h * 4) as usize];
                            let mut mask_bmi = bmi;
                            let mask_lines = GetDIBits(
                                hdc,
                                hbm_mask,
                                0,
                                h,
                                Some(mask_pixels.as_mut_ptr() as *mut c_void),
                                &mut mask_bmi,
                                DIB_RGB_COLORS,
                            );
                            if mask_lines > 0 {
                                for (px, m) in
                                    pixels.chunks_exact_mut(4).zip(mask_pixels.chunks_exact(4))
                                {
                                    px[3] = if m[0] == 0 { 255 } else { 0 };
                                }
                            } else {
                                for px in pixels.chunks_exact_mut(4) {
                                    px[3] = 255;
                                }
                            }
                        } else {
                            for px in pixels.chunks_exact_mut(4) {
                                px[3] = 255;
                            }
                        }
                    }

                    // Convert Windows BGRA -> PNG RGBA
                    for px in pixels.chunks_exact_mut(4) {
                        px.swap(0, 2);
                    }

                    let mut png_bytes = Vec::new();
                    let ok = {
                        let mut encoder = png::Encoder::new(&mut png_bytes, w, h);
                        encoder.set_color(png::ColorType::Rgba);
                        encoder.set_depth(png::BitDepth::Eight);
                        encoder
                            .write_header()
                            .and_then(|mut writer| writer.write_image_data(&pixels))
                            .is_ok()
                    };

                    let _ = DeleteDC(hdc);
                    if ok {
                        Some(format!("data:image/png;base64,{}", STANDARD.encode(&png_bytes)))
                    } else {
                        None
                    }
                } else {
                    let _ = DeleteDC(hdc);
                    None
                }
            } else {
                None
            }
        } else {
            None
        };

        if !hbm_color.is_invalid() {
            let _ = DeleteObject(HGDIOBJ(hbm_color.0));
        }
        if !hbm_mask.is_invalid() {
            let _ = DeleteObject(HGDIOBJ(hbm_mask.0));
        }
        let _ = DestroyIcon(hicon);

        encoded
    }
}

/// Extracts freedesktop theme icon on Linux via `gio info -a standard::icon`
#[cfg(target_os = "linux")]
fn read_native_file_icon(path: &Path) -> Option<String> {
    let out = Command::new("gio")
        .args(["info", "-a", "standard::icon"])
        .arg(path)
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&out.stdout);
    let icon_line = text
        .lines()
        .find(|l| l.contains("standard::icon:"))?
        .split_once("standard::icon:")?
        .1;

    let candidates: Vec<&str> = icon_line
        .split(',')
        .map(|s| s.trim())
        .filter(|s| !s.is_empty() && !s.ends_with("-symbolic"))
        .collect();

    let search_dirs = [
        "/usr/share/icons/Yaru/48x48/mimetypes",
        "/usr/share/icons/Yaru/48x48/places",
        "/usr/share/icons/Papirus/48x48/mimetypes",
        "/usr/share/icons/Papirus/48x48/places",
        "/usr/share/icons/breeze/mimetypes/48",
        "/usr/share/icons/breeze/places/48",
        "/usr/share/icons/Adwaita/48x48/mimetypes",
        "/usr/share/icons/Adwaita/48x48/places",
        "/usr/share/icons/Adwaita/scalable/mimetypes",
        "/usr/share/icons/Adwaita/scalable/places",
        "/usr/share/icons/hicolor/48x48/mimetypes",
        "/usr/share/icons/hicolor/48x48/apps",
    ];

    for name in candidates {
        for dir in search_dirs {
            let png_path = Path::new(dir).join(format!("{}.png", name));
            if let Ok(bytes) = fs::read(&png_path) {
                return Some(format!("data:image/png;base64,{}", STANDARD.encode(&bytes)));
            }
            let svg_path = Path::new(dir).join(format!("{}.svg", name));
            if let Ok(bytes) = fs::read(&svg_path) {
                return Some(format!(
                    "data:image/svg+xml;base64,{}",
                    STANDARD.encode(&bytes)
                ));
            }
        }
    }
    None
}

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
fn read_native_file_icon(_path: &Path) -> Option<String> {
    None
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
            let icon = if thumbnail.is_some() {
                None
            } else {
                read_native_file_icon(path)
            };
            Some(ShelfFileInfo {
                path: p,
                name,
                extension,
                size_bytes,
                is_dir,
                thumbnail,
                icon,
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
