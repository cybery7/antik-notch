use serde::Serialize;
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct VolumeState {
    pub level: u8,
    pub muted: bool,
}

impl Default for VolumeState {
    fn default() -> Self {
        Self {
            level: 50,
            muted: false,
        }
    }
}

#[cfg(target_os = "windows")]
fn with_endpoint_volume<T, F>(f: F) -> Result<T, String>
where
    F: FnOnce(&windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume) -> Result<T, String>,
{
    use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
    use windows::Win32::Media::Audio::{eConsole, eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED,
    };

    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).map_err(|e| e.to_string())?;
        let device = enumerator
            .GetDefaultAudioEndpoint(eRender, eConsole)
            .map_err(|e| e.to_string())?;
        let endpoint: IAudioEndpointVolume = device
            .Activate(CLSCTX_ALL, None)
            .map_err(|e| e.to_string())?;
        f(&endpoint)
    }
}

#[cfg(target_os = "windows")]
pub fn read_system_volume() -> VolumeState {
    with_endpoint_volume(|ep| unsafe {
        let scalar = ep.GetMasterVolumeLevelScalar().map_err(|e| e.to_string())?;
        let muted = ep.GetMute().map_err(|e| e.to_string())?.as_bool();
        Ok(VolumeState {
            level: (scalar.clamp(0.0, 1.0) * 100.0).round() as u8,
            muted,
        })
    })
    .unwrap_or_default()
}

#[cfg(target_os = "linux")]
pub fn read_system_volume() -> VolumeState {
    use std::process::Command;

    // 1. Primary: PipeWire (wpctl)
    if let Ok(out) = Command::new("wpctl")
        .args(["get-volume", "@DEFAULT_AUDIO_SINK@"])
        .output()
    {
        if out.status.success() {
            let text = String::from_utf8_lossy(&out.stdout);
            let muted = text.contains("[MUTED]");
            for token in text.split_whitespace() {
                if let Ok(val) = token.parse::<f32>() {
                    let level = (val.clamp(0.0, 1.5) * 100.0).round().min(100.0) as u8;
                    return VolumeState { level, muted };
                }
            }
        }
    }

    // 2. Fallback: PulseAudio (pactl)
    if let Ok(out) = Command::new("pactl")
        .args(["get-sink-volume", "@DEFAULT_SINK@"])
        .output()
    {
        if out.status.success() {
            let text = String::from_utf8_lossy(&out.stdout);
            let mut level = 50u8;
            for token in text.split_whitespace() {
                if let Some(num) = token.strip_suffix('%') {
                    if let Ok(parsed) = num.parse::<u16>() {
                        level = parsed.min(100) as u8;
                        break;
                    }
                }
            }
            let muted = Command::new("pactl")
                .args(["get-sink-mute", "@DEFAULT_SINK@"])
                .output()
                .map(|o| String::from_utf8_lossy(&o.stdout).contains("yes"))
                .unwrap_or(false);
            return VolumeState { level, muted };
        }
    }

    VolumeState::default()
}

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
pub fn read_system_volume() -> VolumeState {
    VolumeState::default()
}

#[cfg(target_os = "windows")]
pub fn write_system_volume(level: u8) -> Result<VolumeState, String> {
    let clamped = level.min(100);
    let scalar = clamped as f32 / 100.0;
    with_endpoint_volume(|ep| unsafe {
        ep.SetMasterVolumeLevelScalar(scalar, std::ptr::null())
            .map_err(|e| e.to_string())?;
        if clamped > 0 {
            let _ = ep.SetMute(false, std::ptr::null());
        }
        let muted = ep.GetMute().map(|b| b.as_bool()).unwrap_or(false);
        Ok(VolumeState {
            level: clamped,
            muted,
        })
    })
}

#[cfg(target_os = "linux")]
pub fn write_system_volume(level: u8) -> Result<VolumeState, String> {
    use std::process::Command;

    let clamped = level.min(100);
    let pct = format!("{}%", clamped);

    if let Ok(out) = Command::new("wpctl")
        .args(["set-volume", "@DEFAULT_AUDIO_SINK@", &pct])
        .output()
    {
        if out.status.success() {
            if clamped > 0 {
                let _ = Command::new("wpctl")
                    .args(["set-mute", "@DEFAULT_AUDIO_SINK@", "0"])
                    .output();
            }
            return Ok(read_system_volume());
        }
    }

    if let Ok(out) = Command::new("pactl")
        .args(["set-sink-volume", "@DEFAULT_SINK@", &pct])
        .output()
    {
        if out.status.success() {
            if clamped > 0 {
                let _ = Command::new("pactl")
                    .args(["set-sink-mute", "@DEFAULT_SINK@", "0"])
                    .output();
            }
            return Ok(read_system_volume());
        }
    }

    Ok(VolumeState {
        level: clamped,
        muted: false,
    })
}

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
pub fn write_system_volume(level: u8) -> Result<VolumeState, String> {
    Ok(VolumeState {
        level: level.min(100),
        muted: false,
    })
}

#[cfg(target_os = "windows")]
pub fn flip_system_mute() -> Result<VolumeState, String> {
    with_endpoint_volume(|ep| unsafe {
        let cur_muted = ep.GetMute().map_err(|e| e.to_string())?.as_bool();
        ep.SetMute(!cur_muted, std::ptr::null())
            .map_err(|e| e.to_string())?;
        let scalar = ep.GetMasterVolumeLevelScalar().unwrap_or(0.5);
        Ok(VolumeState {
            level: (scalar.clamp(0.0, 1.0) * 100.0).round() as u8,
            muted: !cur_muted,
        })
    })
}

#[cfg(target_os = "linux")]
pub fn flip_system_mute() -> Result<VolumeState, String> {
    use std::process::Command;

    if let Ok(out) = Command::new("wpctl")
        .args(["set-mute", "@DEFAULT_AUDIO_SINK@", "toggle"])
        .output()
    {
        if out.status.success() {
            return Ok(read_system_volume());
        }
    }

    if let Ok(out) = Command::new("pactl")
        .args(["set-sink-mute", "@DEFAULT_SINK@", "toggle"])
        .output()
    {
        if out.status.success() {
            return Ok(read_system_volume());
        }
    }

    Ok(read_system_volume())
}

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
pub fn flip_system_mute() -> Result<VolumeState, String> {
    Ok(VolumeState::default())
}

/// Polls Windows master audio volume every 120ms and emits `volume-changed`
/// so the Notch immediately displays a sleek Volume HUD when keyboard media keys are pressed.
#[cfg(target_os = "windows")]
pub fn start_volume_watcher(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last = read_system_volume();
        loop {
            std::thread::sleep(std::time::Duration::from_millis(120));
            let cur = read_system_volume();
            if cur != last {
                last = cur;
                let _ = app.emit("volume-changed", cur);
            }
        }
    });
}

#[cfg(target_os = "linux")]
pub fn start_volume_watcher(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last = read_system_volume();
        loop {
            std::thread::sleep(std::time::Duration::from_millis(220));
            let cur = read_system_volume();
            if cur != last {
                last = cur;
                let _ = app.emit("volume-changed", cur);
            }
        }
    });
}

#[cfg(not(any(target_os = "windows", target_os = "linux")))]
pub fn start_volume_watcher(_app: AppHandle) {}
