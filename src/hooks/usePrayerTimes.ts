import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PrayerAlert, PrayerTimings, UzCity } from "../types";
import {
  DEFAULT_TIMINGS,
  fetchPrayerTimings,
  getCurrentPrayerKey,
  getNextPrayer,
  timeToMinutes,
} from "../lib/prayerApi";
import { playGentleChime, PRAYER_LABELS, UZBEKISTAN_CITIES } from "../lib/uzbek";
import { sendOsNotification } from "../lib/tauri";

const SETTINGS_KEY = "antik_prayer_settings_v1";

interface PrayerPrefs {
  cityId: string;
  remindersEnabled: boolean;
  remindMinutesBefore: number;
  school: 0 | 1; // 1 = Hanafi
}

function loadPrefs(): PrayerPrefs {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return JSON.parse(raw) as PrayerPrefs;
  } catch {
    // Ignore
  }
  return {
    cityId: "tashkent",
    remindersEnabled: true,
    remindMinutesBefore: 10,
    school: 1,
  };
}

export function usePrayerTimes() {
  const [prefs, setPrefs] = useState<PrayerPrefs>(loadPrefs);
  const [timings, setTimings] = useState<PrayerTimings>(DEFAULT_TIMINGS);
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [activeAlert, setActiveAlert] = useState<PrayerAlert | null>(null);

  const notifiedKeysRef = useRef<Set<string>>(new Set());

  const city: UzCity = useMemo(
    () => UZBEKISTAN_CITIES.find((c) => c.id === prefs.cityId) ?? UZBEKISTAN_CITIES[0],
    [prefs.cityId]
  );

  // Persist prefs
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore
    }
  }, [prefs]);

  // Fetch prayer timings for selected city
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchPrayerTimings(city, prefs.school)
      .then((data) => {
        if (!cancelled) setTimings(data);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [city, prefs.school]);

  // Tick every 15s and check for prayer time alerts
  useEffect(() => {
    const checkAlerts = () => {
      const current = new Date();
      setNow(current);

      if (!prefs.remindersEnabled) return;

      const dayTag = `${current.getFullYear()}-${current.getMonth() + 1}-${current.getDate()}`;
      const nowMins = current.getHours() * 60 + current.getMinutes();
      const prayersToAlert: (keyof PrayerTimings)[] = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

      for (const key of prayersToAlert) {
        const pMins = timeToMinutes(timings[key]);
        const diff = pMins - nowMins;
        const name = PRAYER_LABELS[key];

        // Exact prayer time entered
        if (diff === 0) {
          const alertId = `${dayTag}_${key}_now`;
          if (!notifiedKeysRef.current.has(alertId)) {
            notifiedKeysRef.current.add(alertId);
            setActiveAlert({
              prayerKey: key,
              prayerName: name,
              time: timings[key],
              kind: "now",
              minutesLeft: 0,
            });
            playGentleChime("prayer");
            sendOsNotification(
              `🕌 ${name} namozi vaqti kirdi`,
              `${city.name} bo‘yicha ${name} vaqti: ${timings[key]}`
            );
          }
        } else if (diff === prefs.remindMinutesBefore) {
          const alertId = `${dayTag}_${key}_soon`;
          if (!notifiedKeysRef.current.has(alertId)) {
            notifiedKeysRef.current.add(alertId);
            setActiveAlert({
              prayerKey: key,
              prayerName: name,
              time: timings[key],
              kind: "soon",
              minutesLeft: diff,
            });
            playGentleChime("prayer");
            sendOsNotification(
              `🕌 ${name} namoziga ${diff} daqiqa qoldi`,
              `${city.name} — ${timings[key]}`
            );
          }
        }
      }
    };

    checkAlerts();
    const id = window.setInterval(checkAlerts, 15000);
    return () => window.clearInterval(id);
  }, [timings, prefs.remindersEnabled, prefs.remindMinutesBefore, city.name]);

  const nextPrayer = useMemo(() => getNextPrayer(timings, now), [timings, now]);
  const currentPrayerKey = useMemo(() => getCurrentPrayerKey(timings, now), [timings, now]);

  const setCityId = useCallback((cityId: string) => {
    setPrefs((prev) => ({ ...prev, cityId }));
  }, []);

  const toggleReminders = useCallback(() => {
    setPrefs((prev) => ({ ...prev, remindersEnabled: !prev.remindersEnabled }));
  }, []);

  const setRemindMinutesBefore = useCallback((mins: number) => {
    setPrefs((prev) => ({ ...prev, remindMinutesBefore: mins }));
  }, []);

  const dismissAlert = useCallback(() => setActiveAlert(null), []);

  // Auto-dismiss prayer banner after 45s if user didn't close it manually
  useEffect(() => {
    if (!activeAlert) return;
    const id = window.setTimeout(() => setActiveAlert(null), 45_000);
    return () => window.clearTimeout(id);
  }, [activeAlert]);

  const triggerTestPrayerAlert = useCallback(() => {
    const key = nextPrayer.key;
    const name = PRAYER_LABELS[key];
    setActiveAlert({
      prayerKey: key,
      prayerName: name,
      time: timings[key],
      kind: "soon",
      minutesLeft: prefs.remindMinutesBefore,
    });
    playGentleChime("prayer");
  }, [nextPrayer.key, timings, prefs.remindMinutesBefore]);

  return {
    city,
    timings,
    loading,
    nextPrayer,
    currentPrayerKey,
    remindersEnabled: prefs.remindersEnabled,
    remindMinutesBefore: prefs.remindMinutesBefore,
    activeAlert,
    setCityId,
    toggleReminders,
    setRemindMinutesBefore,
    dismissAlert,
    triggerTestPrayerAlert,
  };
}
