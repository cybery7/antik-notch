import { useCallback, useEffect, useRef, useState } from "react";
import type { OsNotificationPayload } from "../types";
import { isTauri, listenEvent } from "../lib/tauri";

const DISPLAY_DURATION_MS = 6500;

export function useNotifications() {
  const [activeNotification, setActiveNotification] = useState<OsNotificationPayload | null>(null);
  const timerRef = useRef<number | null>(null);

  const dismissNotification = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setActiveNotification(null);
  }, []);

  const showNotification = useCallback((payload: OsNotificationPayload) => {
    setActiveNotification(payload);
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setActiveNotification(null);
      timerRef.current = null;
    }, DISPLAY_DURATION_MS);
  }, []);

  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | null = null;

    listenEvent<OsNotificationPayload>("os-notification", (payload) => {
      showNotification(payload);
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      unlisten?.();
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [showNotification]);

  return {
    activeNotification,
    dismissNotification,
    showNotification,
  };
}
