import { useCallback, useEffect, useState } from "react";
import { playGentleChime } from "../lib/uzbek";
import { sendOsNotification } from "../lib/tauri";

const WATER_KEY = "antik_water_v1";

interface WaterStore {
  date: string;
  glasses: number;
  reminderMins: number;
  enabled: boolean;
}

function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function loadWater(): WaterStore {
  const today = getTodayStr();
  try {
    const raw = localStorage.getItem(WATER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WaterStore;
      if (parsed.date === today) return parsed;
      return {
        date: today,
        glasses: 0,
        reminderMins: parsed.reminderMins || 45,
        enabled: parsed.enabled ?? true,
      };
    }
  } catch {
    // Ignore storage error
  }
  return { date: today, glasses: 0, reminderMins: 45, enabled: true };
}

export function useFocusTimer() {
  const [durationMins, setDurationMins] = useState(25);
  const [remainingSecs, setRemainingSecs] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);

  const [water, setWater] = useState<WaterStore>(loadWater);
  const [waterToast, setWaterToast] = useState<string | null>(null);
  const [focusFinishedToast, setFocusFinishedToast] = useState<string | null>(null);

  // Persist water state
  useEffect(() => {
    try {
      localStorage.setItem(WATER_KEY, JSON.stringify(water));
    } catch {
      // Ignore storage error
    }
  }, [water]);

  // Countdown tick
  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setRemainingSecs((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          setFocusFinishedToast("Fokus yakunlandi! Biroz dam oling.");
          playGentleChime("focus");
          sendOsNotification("Antik — Fokus yakunlandi", "Ajoyib! Endi biroz dam oling va suv iching.");
          return durationMins * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, durationMins]);

  // Periodic water reminder
  useEffect(() => {
    if (!water.enabled) return;
    const ms = Math.max(15, water.reminderMins) * 60 * 1000;
    const id = window.setInterval(() => {
      setWaterToast("💧 Suv ichish vaqti bo‘ldi! Bir stakan suv ichib oling.");
      playGentleChime("water");
      sendOsNotification("Antik — Suv eslatmasi", "Bir stakan suv ichishni unutmang 💧");
    }, ms);
    return () => window.clearInterval(id);
  }, [water.enabled, water.reminderMins]);

  const toggleTimer = useCallback(() => {
    setIsRunning((prev) => !prev);
  }, []);

  const resetTimer = useCallback(() => {
    setIsRunning(false);
    setRemainingSecs(durationMins * 60);
  }, [durationMins]);

  const selectPreset = useCallback((mins: number) => {
    setIsRunning(false);
    setDurationMins(mins);
    setRemainingSecs(mins * 60);
  }, []);

  const addWaterGlass = useCallback(() => {
    setWater((prev) => ({ ...prev, date: getTodayStr(), glasses: Math.min(16, prev.glasses + 1) }));
    setWaterToast(null);
  }, []);

  const removeWaterGlass = useCallback(() => {
    setWater((prev) => ({ ...prev, date: getTodayStr(), glasses: Math.max(0, prev.glasses - 1) }));
  }, []);

  const toggleWaterReminder = useCallback(() => {
    setWater((prev) => ({ ...prev, enabled: !prev.enabled }));
  }, []);

  // Auto-dismiss focus finished toast after 12s
  useEffect(() => {
    if (!focusFinishedToast) return;
    const id = window.setTimeout(() => setFocusFinishedToast(null), 12_000);
    return () => window.clearTimeout(id);
  }, [focusFinishedToast]);

  const dismissWaterToast = useCallback(() => setWaterToast(null), []);
  const dismissFocusFinishedToast = useCallback(() => setFocusFinishedToast(null), []);

  const remainingMinsLabel = Math.max(1, Math.ceil(remainingSecs / 60));

  return {
    durationMins,
    remainingSecs,
    remainingMinsLabel,
    isRunning,
    toggleTimer,
    resetTimer,
    selectPreset,
    waterGlasses: water.glasses,
    waterReminderEnabled: water.enabled,
    waterReminderMins: water.reminderMins,
    waterToast,
    focusFinishedToast,
    addWaterGlass,
    removeWaterGlass,
    toggleWaterReminder,
    dismissWaterToast,
    dismissFocusFinishedToast,
  };
}
