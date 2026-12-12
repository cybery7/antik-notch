import { useCallback, useEffect, useRef, useState } from "react";
import type { VolumeState } from "../types";
import {
  getSystemVolume,
  isTauri,
  listenEvent,
  setSystemVolume,
  toggleSystemMute,
} from "../lib/tauri";

const INITIAL_VOL: VolumeState = { level: 68, muted: false };

export function useVolume() {
  const [volume, setVolume] = useState<VolumeState>(INITIAL_VOL);
  const [hudVisible, setHudVisible] = useState(false);

  const hudTimerRef = useRef<number | null>(null);
  const localChangeAtRef = useRef(0);

  const showHudBriefly = useCallback(() => {
    setHudVisible(true);
    if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
    hudTimerRef.current = window.setTimeout(() => {
      setHudVisible(false);
    }, 1850);
  }, []);

  useEffect(() => {
    let mounted = true;
    let unlisten: (() => void) | null = null;

    if (isTauri()) {
      getSystemVolume().then((v) => {
        if (mounted && v) setVolume(v);
      });

      listenEvent<VolumeState>("volume-changed", (next) => {
        if (!mounted || !next) return;
        setVolume(next);
        // Show Notch Volume HUD when volume changes via keyboard/external media keys
        if (Date.now() - localChangeAtRef.current > 350) {
          showHudBriefly();
        }
      }).then((fn) => {
        unlisten = fn;
      });
    }

    return () => {
      mounted = false;
      unlisten?.();
      if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
    };
  }, [showHudBriefly]);

  const setLevel = useCallback(async (level: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(level)));
    localChangeAtRef.current = Date.now();
    setVolume({ level: clamped, muted: clamped === 0 });
    if (isTauri()) {
      const updated = await setSystemVolume(clamped);
      if (updated) setVolume(updated);
    }
  }, []);

  const toggleMute = useCallback(async () => {
    localChangeAtRef.current = Date.now();
    setVolume((prev) => ({ ...prev, muted: !prev.muted }));
    if (isTauri()) {
      const updated = await toggleSystemMute();
      if (updated) setVolume(updated);
    }
  }, []);

  return {
    volume,
    hudVisible,
    setLevel,
    toggleMute,
    showHudBriefly,
  };
}
