use serde::Serialize;

#[derive(Debug, Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct MediaState {
    pub has_session: bool,
    pub is_playing: bool,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub position_secs: u64,
    pub duration_secs: u64,
    pub thumbnail: Option<String>,
    pub source_app: String,
}

/// Converts current UTC time to Windows UniversalTime (100ns ticks since 1601-01-01 UTC)
#[cfg(target_os = "windows")]
fn now_windows_ticks() -> i64 {
    use std::time::{SystemTime, UNIX_EPOCH};
    // Difference between 1601-01-01 and 1970-01-01 in 100ns ticks
    const EPOCH_DIFF_TICKS: i64 = 116_444_736_000_000_000;
    let unix_nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos() as i64)
        .unwrap_or(0);
    (unix_nanos / 100) + EPOCH_DIFF_TICKS
}

#[cfg(target_os = "windows")]
pub fn query_media_state() -> MediaState {
    use base64::{engine::general_purpose::STANDARD, Engine as _};
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSessionManager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus,
    };
    use windows::Storage::Streams::DataReader;

    let Ok(op) = GlobalSystemMediaTransportControlsSessionManager::RequestAsync() else {
        return MediaState::default();
    };
    let Ok(manager) = op.get() else {
        return MediaState::default();
    };
    let Ok(session) = manager.GetCurrentSession() else {
        return MediaState::default();
    };

    let source_app = session
        .SourceAppUserModelId()
        .map(|s| s.to_string())
        .unwrap_or_default();

    let is_playing = session
        .GetPlaybackInfo()
        .and_then(|info| info.PlaybackStatus())
        .map(|st| st == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing)
        .unwrap_or(false);

    // Accurate Windows SMTC timeline calculation:
    // Windows only updates `Position` on play/pause/seek, so while playing we add
    // `(now - LastUpdatedTime)` to `Position` and subtract `StartTime`.
    let (position_secs, duration_secs) = session
        .GetTimelineProperties()
        .map(|tl| {
            let start_ticks = tl.StartTime().map(|d| d.Duration).unwrap_or(0);
            let end_ticks = tl.EndTime().map(|d| d.Duration).unwrap_or(0);
            let raw_pos_ticks = tl.Position().map(|d| d.Duration).unwrap_or(0);
            let last_updated = tl.LastUpdatedTime().map(|dt| dt.UniversalTime).unwrap_or(0);

            let dur_ticks = (end_ticks - start_ticks).max(0);
            let mut rel_pos_ticks = (raw_pos_ticks - start_ticks).max(0);

            if is_playing && last_updated > 0 {
                let elapsed = (now_windows_ticks() - last_updated).max(0);
                // Guard against bogus huge elapsed values (> 6 hours) from stale players
                if elapsed < 6 * 3600 * 10_000_000 {
                    rel_pos_ticks = rel_pos_ticks.saturating_add(elapsed);
                }
            }

            if dur_ticks > 0 {
                rel_pos_ticks = rel_pos_ticks.min(dur_ticks);
            }

            (
                (rel_pos_ticks / 10_000_000) as u64,
                (dur_ticks / 10_000_000) as u64,
            )
        })
        .unwrap_or((0, 0));

    let Ok(props_op) = session.TryGetMediaPropertiesAsync() else {
        return MediaState {
            has_session: true,
            is_playing,
            source_app,
            position_secs,
            duration_secs,
            ..Default::default()
        };
    };
    let Ok(props) = props_op.get() else {
        return MediaState::default();
    };

    let title = props.Title().map(|s| s.to_string()).unwrap_or_default();
    let artist = props.Artist().map(|s| s.to_string()).unwrap_or_default();
    let album = props.AlbumTitle().map(|s| s.to_string()).unwrap_or_default();

    let thumbnail = props.Thumbnail().ok().and_then(|thumb_ref| {
        let stream = thumb_ref.OpenReadAsync().ok()?.get().ok()?;
        let size = stream.Size().ok()? as u32;
        if size == 0 || size > 2_000_000 {
            return None;
        }
        let reader = DataReader::CreateDataReader(&stream).ok()?;
        reader.LoadAsync(size).ok()?.get().ok()?;
        let mut buf = vec![0u8; size as usize];
        reader.ReadBytes(&mut buf).ok()?;
        Some(format!("data:image/png;base64,{}", STANDARD.encode(&buf)))
    });

    MediaState {
        has_session: !title.is_empty() || !artist.is_empty(),
        is_playing,
        title,
        artist,
        album,
        position_secs,
        duration_secs,
        thumbnail,
        source_app,
    }
}

#[cfg(target_os = "linux")]
fn decode_file_uri(uri: &str) -> Option<String> {
    let raw = uri.strip_prefix("file://")?;
    let mut out = Vec::with_capacity(raw.len());
    let bytes = raw.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(val) = u8::from_str_radix(hex, 16) {
                    out.push(val);
                    i += 3;
                    continue;
                }
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8(out).ok()
}

#[cfg(target_os = "linux")]
fn resolve_linux_art(art_url: &str) -> Option<String> {
    use base64::{engine::general_purpose::STANDARD, Engine as _};

    let trimmed = art_url.trim();
    if trimmed.is_empty() {
        return None;
    }
    if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        return Some(trimmed.to_string());
    }
    if let Some(path_str) = decode_file_uri(trimmed) {
        let path = std::path::Path::new(&path_str);
        let meta = std::fs::metadata(path).ok()?;
        if meta.len() == 0 || meta.len() > 2_000_000 {
            return None;
        }
        let bytes = std::fs::read(path).ok()?;
        let ext = path
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("png")
            .to_lowercase();
        let mime = match ext.as_str() {
            "jpg" | "jpeg" => "image/jpeg",
            "webp" => "image/webp",
            _ => "image/png",
        };
        return Some(format!("data:{};base64,{}", mime, STANDARD.encode(&bytes)));
    }
    None
}

#[cfg(target_os = "linux")]
fn find_first_mpris_bus() -> Option<String> {
    let out = std::process::Command::new("gdbus")
        .args([
            "call",
            "--session",
            "--dest",
            "org.freedesktop.DBus",
            "--object-path",
            "/org/freedesktop/DBus",
            "--method",
            "org.freedesktop.DBus.ListNames",
        ])
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&out.stdout);
    let mut best: Option<String> = None;
    for chunk in text.split('\'') {
        if chunk.starts_with("org.mpris.MediaPlayer2.") {
            // Prefer Spotify / browsers if present, otherwise first available
            if best.is_none() || chunk.contains("spotify") || chunk.contains("chromium") || chunk.contains("firefox") {
                best = Some(chunk.to_string());
            }
        }
    }
    best
}

#[cfg(target_os = "linux")]
fn extract_gdbus_str_after(text: &str, key: &str) -> String {
    let Some(idx) = text.find(key) else {
        return String::new();
    };
    let rest = &text[idx + key.len()..];
    // Find first quoted value like `'Some Title'`
    let Some(start) = rest.find('\'') else {
        return String::new();
    };
    let after_start = &rest[start + 1..];
    let Some(end) = after_start.find('\'') else {
        return String::new();
    };
    after_start[..end].to_string()
}

#[cfg(target_os = "linux")]
pub fn query_media_state() -> MediaState {
    use std::process::Command;

    // 1. Primary: playerctl (fast single-call MPRIS reader supporting Spotify, Chrome, Firefox, VLC, etc.)
    if let Ok(out) = Command::new("playerctl")
        .args([
            "metadata",
            "--format",
            "{{status}}\t{{title}}\t{{artist}}\t{{album}}\t{{mpris:length}}\t{{position}}\t{{mpris:artUrl}}\t{{playerName}}",
        ])
        .output()
    {
        if out.status.success() {
            let line = String::from_utf8_lossy(&out.stdout).trim().to_string();
            let parts: Vec<&str> = line.split('\t').collect();
            if parts.len() >= 4 {
                let status = parts[0].trim();
                let title = parts[1].trim().to_string();
                let artist = parts[2].trim().to_string();
                let album = parts[3].trim().to_string();
                let dur_us: u64 = parts.get(4).and_then(|s| s.trim().parse().ok()).unwrap_or(0);
                let pos_us: u64 = parts.get(5).and_then(|s| s.trim().parse().ok()).unwrap_or(0);
                let art_raw = parts.get(6).copied().unwrap_or("");
                let source_app = parts.get(7).copied().unwrap_or("").trim().to_string();

                let duration_secs = dur_us / 1_000_000;
                let mut position_secs = pos_us / 1_000_000;
                if duration_secs > 0 {
                    position_secs = position_secs.min(duration_secs);
                }

                return MediaState {
                    has_session: !title.is_empty() || !artist.is_empty(),
                    is_playing: status.eq_ignore_ascii_case("Playing"),
                    title,
                    artist,
                    album,
                    position_secs,
                    duration_secs,
                    thumbnail: resolve_linux_art(art_raw),
                    source_app,
                };
            }
        }
    }

    // 2. Fallback: native gdbus MPRIS query (works even without playerctl installed)
    let Some(bus) = find_first_mpris_bus() else {
        return MediaState::default();
    };

    let is_playing = Command::new("gdbus")
        .args([
            "call",
            "--session",
            "--dest",
            &bus,
            "--object-path",
            "/org/mpris/MediaPlayer2",
            "--method",
            "org.freedesktop.DBus.Properties.Get",
            "org.mpris.MediaPlayer2.Player",
            "PlaybackStatus",
        ])
        .output()
        .map(|o| String::from_utf8_lossy(&o.stdout).contains("Playing"))
        .unwrap_or(false);

    let meta_out = Command::new("gdbus")
        .args([
            "call",
            "--session",
            "--dest",
            &bus,
            "--object-path",
            "/org/mpris/MediaPlayer2",
            "--method",
            "org.freedesktop.DBus.Properties.Get",
            "org.mpris.MediaPlayer2.Player",
            "Metadata",
        ])
        .output()
        .ok();

    let Some(meta_out) = meta_out else {
        return MediaState::default();
    };
    if !meta_out.status.success() {
        return MediaState::default();
    }

    let meta_text = String::from_utf8_lossy(&meta_out.stdout);
    let title = extract_gdbus_str_after(&meta_text, "'xesam:title':");
    let artist = extract_gdbus_str_after(&meta_text, "'xesam:artist':");
    let album = extract_gdbus_str_after(&meta_text, "'xesam:album':");
    let art_raw = extract_gdbus_str_after(&meta_text, "'mpris:artUrl':");
    let source_app = bus
        .strip_prefix("org.mpris.MediaPlayer2.")
        .unwrap_or(&bus)
        .to_string();

    MediaState {
        has_session: !title.is_empty() || !artist.is_empty(),
        is_playing,
        title,
        artist,
        album,
        position_secs: 0,
        duration_secs: 0,
        thumbnail: resolve_linux_art(&art_raw),
        source_app,
    }
}

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
pub fn query_media_state() -> MediaState {
    MediaState::default()
}

#[cfg(target_os = "windows")]
pub fn control_media(action: &str) -> Result<bool, String> {
    use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager;

    let manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
        .map_err(|e| e.to_string())?
        .get()
        .map_err(|e| e.to_string())?;

    let session = manager.GetCurrentSession().map_err(|e| e.to_string())?;

    let ok = match action {
        "toggle" => session
            .TryTogglePlayPauseAsync()
            .map_err(|e| e.to_string())?
            .get()
            .map_err(|e| e.to_string())?,
        "next" => session
            .TrySkipNextAsync()
            .map_err(|e| e.to_string())?
            .get()
            .map_err(|e| e.to_string())?,
        "prev" => session
            .TrySkipPreviousAsync()
            .map_err(|e| e.to_string())?
            .get()
            .map_err(|e| e.to_string())?,
        _ => false,
    };

    Ok(ok)
}

#[cfg(target_os = "linux")]
pub fn control_media(action: &str) -> Result<bool, String> {
    use std::process::Command;

    let pc_cmd = match action {
        "toggle" => "play-pause",
        "next" => "next",
        "prev" => "previous",
        _ => return Ok(false),
    };

    if let Ok(out) = Command::new("playerctl").arg(pc_cmd).output() {
        if out.status.success() {
            return Ok(true);
        }
    }

    // Fallback via gdbus MPRIS
    let Some(bus) = find_first_mpris_bus() else {
        return Ok(false);
    };
    let method = match action {
        "toggle" => "org.mpris.MediaPlayer2.Player.PlayPause",
        "next" => "org.mpris.MediaPlayer2.Player.Next",
        "prev" => "org.mpris.MediaPlayer2.Player.Previous",
        _ => return Ok(false),
    };
    let out = Command::new("gdbus")
        .args([
            "call",
            "--session",
            "--dest",
            &bus,
            "--object-path",
            "/org/mpris/MediaPlayer2",
            "--method",
            method,
        ])
        .output()
        .map_err(|e| e.to_string())?;
    Ok(out.status.success())
}

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
pub fn control_media(_action: &str) -> Result<bool, String> {
    Ok(false)
}
