import type {
  AgentSnapshot,
  BatteryInfo,
  HookInstallStatus,
  MediaState,
  ShelfFileInfo,
  VolumeState,
} from "../types";

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
  }
}

export const isTauri = (): boolean =>
  typeof window !== "undefined" && Boolean(window.__TAURI_INTERNALS__);

async function invokeSafe<T>(cmd: string, args?: Record<string, unknown>): Promise<T | null> {
  if (!isTauri()) return null;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    return await invoke<T>(cmd, args);
  } catch (err) {
    console.warn(`[Antik IPC] ${cmd}:`, err);
    return null;
  }
}

export async function listenEvent<T>(
  eventName: string,
  handler: (payload: T) => void
): Promise<() => void> {
  if (!isTauri()) return () => {};
  const { listen } = await import("@tauri-apps/api/event");
  const unlisten = await listen<T>(eventName, (event) => handler(event.payload));
  return unlisten;
}

export async function setIslandHitRegion(
  expanded: boolean,
  width: number,
  height: number
): Promise<void> {
  await invokeSafe("set_island_hit_region", { expanded, width, height });
}

export async function getAntigravityState(): Promise<AgentSnapshot | null> {
  return invokeSafe<AgentSnapshot>("get_antigravity_state");
}

export async function acknowledgeAntigravityDone(): Promise<AgentSnapshot | null> {
  return invokeSafe<AgentSnapshot>("acknowledge_antigravity_done");
}

export async function resetAntigravityIdle(): Promise<AgentSnapshot | null> {
  return invokeSafe<AgentSnapshot>("reset_antigravity_idle");
}

export async function checkAntigravityHooks(): Promise<HookInstallStatus> {
  const res = await invokeSafe<HookInstallStatus>("check_antigravity_hooks");
  return (
    res ?? {
      installed: false,
      brainDetected: false,
      sessionsCount: 0,
      serverRunning: false,
      hooksPath: "~/.gemini/config/hooks.json",
      scriptPath: "~/.antik-notch/antigravity-hook.mjs",
      message: "Brauzer ko‘rish rejimi (Tauri ilovasida to‘liq ulanadi)",
    }
  );
}

export async function installAntigravityHooks(): Promise<HookInstallStatus> {
  const res = await invokeSafe<HookInstallStatus>("install_antigravity_hooks");
  return (
    res ?? {
      installed: true,
      brainDetected: true,
      sessionsCount: 1,
      serverRunning: true,
      hooksPath: "~/.gemini/config/hooks.json",
      scriptPath: "~/.antik-notch/antigravity-hook.mjs",
      message: "Demo rejimida ulandi (Tauri ilovasida hooks.json ga yoziladi)",
    }
  );
}

export async function getMediaState(): Promise<MediaState | null> {
  return invokeSafe<MediaState>("get_media_state");
}

export async function mediaControl(action: "toggle" | "next" | "prev"): Promise<boolean> {
  const res = await invokeSafe<boolean>("media_control", { action });
  return Boolean(res);
}

export async function inspectShelfFiles(paths: string[]): Promise<ShelfFileInfo[]> {
  const res = await invokeSafe<ShelfFileInfo[]>("inspect_shelf_files", { paths });
  return res ?? [];
}

export async function openShelfFile(path: string): Promise<void> {
  await invokeSafe("open_shelf_file", { path });
}

export async function revealShelfFile(path: string): Promise<void> {
  await invokeSafe("reveal_shelf_file", { path });
}

export async function copyShelfFile(path: string): Promise<boolean> {
  if (!isTauri()) return false;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("copy_shelf_file", { path });
    return true;
  } catch (err) {
    console.warn("[Antik IPC] copy_shelf_file:", err);
    return false;
  }
}

export async function pickShelfFiles(): Promise<ShelfFileInfo[]> {
  const res = await invokeSafe<ShelfFileInfo[]>("pick_shelf_files");
  return res ?? [];
}

export async function startShelfDrag(path: string): Promise<void> {
  await invokeSafe("start_shelf_drag", { path });
}

export async function getSystemVolume(): Promise<VolumeState | null> {
  return invokeSafe<VolumeState>("get_system_volume");
}

export async function setSystemVolume(level: number): Promise<VolumeState | null> {
  return invokeSafe<VolumeState>("set_system_volume", { level });
}

export async function toggleSystemMute(): Promise<VolumeState | null> {
  return invokeSafe<VolumeState>("toggle_system_mute");
}

export async function onTauriDragDrop(callbacks: {
  onEnter: () => void;
  onLeave: () => void;
  onDrop: (paths: string[]) => void;
}): Promise<() => void> {
  if (!isTauri()) return () => {};
  try {
    const { getCurrentWebview } = await import("@tauri-apps/api/webview");
    const unlisten = await getCurrentWebview().onDragDropEvent((event) => {
      const payload = event.payload;
      if (payload.type === "enter" || payload.type === "over") {
        callbacks.onEnter();
      } else if (payload.type === "leave") {
        callbacks.onLeave();
      } else if (payload.type === "drop") {
        callbacks.onDrop(payload.paths ?? []);
      }
    });
    return unlisten;
  } catch (err) {
    console.warn("[Antik] onDragDropEvent fallback:", err);
    return () => {};
  }
}

export async function getBatteryInfo(): Promise<BatteryInfo | null> {
  return invokeSafe<BatteryInfo>("get_battery_info");
}

export async function getAutostart(): Promise<boolean> {
  const res = await invokeSafe<boolean>("get_autostart");
  return Boolean(res);
}

export async function setAutostart(enabled: boolean): Promise<boolean> {
  const res = await invokeSafe<boolean>("set_autostart", { enabled });
  return res ?? enabled;
}

export async function openExternalUrl(url: string): Promise<void> {
  if (isTauri()) {
    try {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(url);
      return;
    } catch (err) {
      console.warn("[Antik] openUrl fallback:", err);
    }
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export async function sendOsNotification(title: string, body: string): Promise<void> {
  if (isTauri()) {
    try {
      const notif = await import("@tauri-apps/plugin-notification");
      let granted = await notif.isPermissionGranted();
      if (!granted) {
        const perm = await notif.requestPermission();
        granted = perm === "granted";
      }
      if (granted) {
        notif.sendNotification({ title, body });
      }
    } catch {
      // Ignore notification permission errors
    }
  } else if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, { body });
  }
}
