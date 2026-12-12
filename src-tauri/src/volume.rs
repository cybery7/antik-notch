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

#[cfg(not(target_os = "windows"))]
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

#[cfg(not(target_os = "windows"))]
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

#[cfg(not(target_os = "windows"))]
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

#[cfg(not(target_os = "windows"))]
pub fn start_volume_watcher(_app: AppHandle) {}
