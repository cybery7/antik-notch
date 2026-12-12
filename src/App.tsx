import { useCallback, useEffect, useRef, useState } from "react";
import { Droplets, MoonStar, Music2, Orbit, Play, Volume2, X } from "lucide-react";
import type { IslandTab, ShelfFileInfo, TodoColor, TodoFont, TodoItem } from "./types";
import {
  copyShelfFile,
  getAutostart,
  inspectShelfFiles,
  isTauri,
  listenEvent,
  onTauriDragDrop,
  openShelfFile,
  pickShelfFiles,
  revealShelfFile,
  setAutostart,
  setIslandHitRegion,
  startShelfDrag,
} from "./lib/tauri";
import { useAntigravity } from "./hooks/useAntigravity";
import { useMedia } from "./hooks/useMedia";
import { useFocusTimer } from "./hooks/useFocusTimer";
import { usePrayerTimes } from "./hooks/usePrayerTimes";
import { useBattery } from "./hooks/useSystemVitals";
import { useVolume } from "./hooks/useVolume";
import { useNotifications } from "./hooks/useNotifications";
import { NotchCollapsed } from "./components/NotchCollapsed";
import { TopStatusBar } from "./components/TopStatusBar";
import { BottomDock } from "./components/BottomDock";
import { HomeView } from "./components/HomeView";
import { AntigravityView } from "./components/AntigravityView";
import { MusicView } from "./components/MusicView";
import { FocusView } from "./components/FocusView";
import { PrayerView } from "./components/PrayerView";
import { ShelfView } from "./components/ShelfView";
import { TodoView } from "./components/TodoView";
import { ToolsView } from "./components/ToolsView";
import { SettingsView } from "./components/SettingsView";

const TODOS_KEY = "antik_todos_v1";
const SHELF_KEY = "antik_shelf_v1";
const HOVER_PREF_KEY = "antik_hover_open_v1";
const DYNAMIC_LYRICS_KEY = "antik_dynamic_lyrics_v1";

function loadDynamicLyricsPref(): boolean {
  try {
    const raw = localStorage.getItem(DYNAMIC_LYRICS_KEY);
    if (raw !== null) return raw === "true";
  } catch {
    // Ignore
  }
  return true;
}

function loadShelfFiles(): ShelfFileInfo[] {
  try {
    const raw = localStorage.getItem(SHELF_KEY);
    if (raw) return JSON.parse(raw) as ShelfFileInfo[];
  } catch {
    // Ignore
  }
  return [];
}

const TAB_ORDER: IslandTab[] = [
  "home",
  "antigravity",
  "prayer",
  "music",
  "focus",
  "shelf",
  "todo",
  "tools",
  "settings",
];

function loadTodos(): TodoItem[] {
  try {
    const raw = localStorage.getItem(TODOS_KEY);
    if (raw) return JSON.parse(raw) as TodoItem[];
  } catch {
    // Ignore
  }
  return [
    {
      id: "1",
      text: "Antigravity hook'larini ulash",
      done: false,
      createdAt: Date.now(),
      color: "cyan",
      font: "bold",
    },
    {
      id: "2",
      text: "GitHub repozitoriyasiga yuklash",
      done: false,
      createdAt: Date.now(),
      color: "emerald",
      font: "normal",
    },
  ];
}

function loadHoverPref(): boolean {
  try {
    const raw = localStorage.getItem(HOVER_PREF_KEY);
    if (raw !== null) return raw === "true";
  } catch {
    // Ignore
  }
  return true;
}

export function App() {
  const inTauri = isTauri();
  const [expanded, setExpanded] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [hoverToOpen, setHoverToOpen] = useState<boolean>(loadHoverPref);
  const [dynamicLyricsEnabled, setDynamicLyricsEnabled] = useState<boolean>(loadDynamicLyricsPref);
  const [autostart, setAutostartState] = useState(false);
  const [mascotHappy, setMascotHappy] = useState(false);
  const [activeTab, setActiveTab] = useState<IslandTab>("home");
  const [tabDir, setTabDir] = useState<"next" | "prev">("next");

  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const boundsTimerRef = useRef<number | null>(null);
  const collapsedAtRef = useRef<number | null>(null);
  const lastWheelAtRef = useRef(0);

  const {
    agent,
    elapsedSecs,
    hookStatus,
    installingHooks,
    acknowledgeDone,
    handleInstallHooks,
    refreshHookStatus,
    runDemoSimulation,
  } = useAntigravity();

  const {
    media,
    lyrics,
    lyricsLoading,
    activeLyricIndex,
    activeLyricText,
    albumAccent,
    togglePlay,
    nextTrack,
    prevTrack,
  } = useMedia();

  const focus = useFocusTimer();
  const prayer = usePrayerTimes();
  const battery = useBattery();
  const { volume, hudVisible: volumeHudVisible, setLevel, toggleMute, showHudBriefly } = useVolume();
  const { activeNotification, dismissNotification } = useNotifications();

  // File Shelf state (persisted in localStorage)
  const [shelfFiles, setShelfFiles] = useState<ShelfFileInfo[]>(loadShelfFiles);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(SHELF_KEY, JSON.stringify(shelfFiles));
    } catch {
      // Ignore
    }
  }, [shelfFiles]);

  // Upgrade previously saved shelf items that don't have native OS desktop icons yet
  const iconsHydratedRef = useRef(false);
  useEffect(() => {
    if (!inTauri || iconsHydratedRef.current) return;
    iconsHydratedRef.current = true;
    const missing = shelfFiles.filter((f) => !f.thumbnail && !f.icon).map((f) => f.path);
    if (missing.length === 0) return;
    inspectShelfFiles(missing).then((updated) => {
      if (updated.length === 0) return;
      const byPath = new Map(updated.map((u) => [u.path, u]));
      setShelfFiles((prev) => prev.map((item) => byPath.get(item.path) ?? item));
    });
  }, [inTauri, shelfFiles]);

  // To-Do state
  const [todos, setTodos] = useState<TodoItem[]>(loadTodos);

  useEffect(() => {
    try {
      localStorage.setItem(TODOS_KEY, JSON.stringify(todos));
    } catch {
      // Ignore
    }
  }, [todos]);

  useEffect(() => {
    try {
      localStorage.setItem(HOVER_PREF_KEY, String(hoverToOpen));
    } catch {
      // Ignore
    }
  }, [hoverToOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(DYNAMIC_LYRICS_KEY, String(dynamicLyricsEnabled));
    } catch {
      // Ignore
    }
  }, [dynamicLyricsEnabled]);

  // Brief happy `^ ^` mascot smile when Antigravity finishes a task
  useEffect(() => {
    if (agent.status === "done_unread" || agent.status === "done_viewed") {
      setMascotHappy(true);
      const id = window.setTimeout(() => setMascotHappy(false), 2600);
      return () => window.clearTimeout(id);
    }
  }, [agent.status]);

  useEffect(() => {
    getAutostart().then(setAutostartState);
  }, []);

  const handleToggleAutostart = useCallback(async () => {
    const next = await setAutostart(!autostart);
    setAutostartState(next);
  }, [autostart]);

  const clearHoverTimers = useCallback(() => {
    if (openTimerRef.current) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearHoverTimers();
      if (boundsTimerRef.current) window.clearTimeout(boundsTimerRef.current);
    };
  }, [clearHoverTimers]);

  // Unified mouse enter/leave on the single morphing island shell
  const handleShellMouseEnter = useCallback(() => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (!expanded && hoverToOpen) {
      if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
      openTimerRef.current = window.setTimeout(() => {
        setExpanded(true);
      }, 55);
    }
  }, [expanded, hoverToOpen]);

  const handleShellMouseLeave = useCallback(() => {
    if (openTimerRef.current) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (!expanded || !hoverToOpen || pinned) return;
    const activeEl = document.activeElement?.tagName;
    if (activeEl === "INPUT" || activeEl === "TEXTAREA" || activeEl === "SELECT") {
      return;
    }
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      setExpanded(false);
    }, 360);
  }, [expanded, hoverToOpen, pinned]);

  const handleCollapseNow = useCallback(() => {
    clearHoverTimers();
    setPinned(false);
    setExpanded(false);
  }, [clearHoverTimers]);

  const hasBanner = Boolean(prayer.activeAlert || focus.waterToast);

  const hasCollapsedAlert = Boolean(
    prayer.activeAlert || activeNotification || focus.waterToast || focus.focusFinishedToast
  );

  // Compute exact dynamic target geometry for zero-stutter liquid morphing + Collapsed Notifications + Dynamic Lyrics + Split Bubble
  const hasLiveCollapsedActivity =
    agent.status !== "idle" ||
    hasCollapsedAlert ||
    focus.isRunning ||
    media.isPlaying;

  const isDynamicLyricsActive =
    !expanded &&
    !volumeHudVisible &&
    !hasCollapsedAlert &&
    dynamicLyricsEnabled &&
    media.isPlaying &&
    Boolean(activeLyricText) &&
    agent.status !== "working";

  // Split Live Activity detached bubble beside collapsed Notch (TwoCode / iPhone style)
  const splitBubbleKind: "music" | "agent" | null =
    !expanded && !volumeHudVisible && !hasCollapsedAlert
      ? media.isPlaying && (focus.isRunning || agent.status !== "idle" || isDynamicLyricsActive)
        ? "music"
        : agent.status !== "idle" && focus.isRunning
          ? "agent"
          : null
      : null;

  const dynamicLyricsWidth = Math.min(468, Math.max(252, Math.round(92 + activeLyricText.length * 7.2)));

  const notifSummaryLen = activeNotification
    ? activeNotification.app.length + activeNotification.title.length + activeNotification.body.length
    : 0;
  const osNotifWidth = Math.min(468, Math.max(308, Math.round(118 + notifSummaryLen * 6.5)));

  const prayerAlertWidth = prayer.activeAlert
    ? prayer.activeAlert.kind === "now"
      ? 336
      : 356
    : 272;

  const collapsedWidth = volumeHudVisible
    ? 258
    : prayer.activeAlert
      ? prayerAlertWidth
      : activeNotification
        ? osNotifWidth
        : focus.waterToast || focus.focusFinishedToast
          ? 336
          : isDynamicLyricsActive
            ? dynamicLyricsWidth
            : hasLiveCollapsedActivity
              ? 260
              : 228;
  const expandedWidth = 652;
  const expandedHeight = hasBanner ? 260 : 222;
  const collapsedHeight = 36;
  const hitCollapsedWidth = splitBubbleKind ? collapsedWidth + 92 : collapsedWidth;

  // Update Rust click-through hit region WITHOUT resizing the OS window (0 stutter!)
  useEffect(() => {
    if (!inTauri) return;
    if (boundsTimerRef.current) {
      window.clearTimeout(boundsTimerRef.current);
      boundsTimerRef.current = null;
    }
    if (expanded) {
      setIslandHitRegion(true, expandedWidth, expandedHeight);
    } else {
      boundsTimerRef.current = window.setTimeout(() => {
        setIslandHitRegion(false, hitCollapsedWidth, collapsedHeight);
      }, 320);
    }
  }, [inTauri, expanded, expandedWidth, expandedHeight, hitCollapsedWidth, collapsedHeight]);

  // Listen to native Rust pointer enter/leave on the notch hit region for instant zero-lag hover-open
  useEffect(() => {
    if (!inTauri) return;
    let unlisten: (() => void) | null = null;
    listenEvent<boolean>("notch-pointer", (inside) => {
      if (inside) {
        handleShellMouseEnter();
      } else {
        handleShellMouseLeave();
      }
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  }, [inTauri, handleShellMouseEnter, handleShellMouseLeave]);

  // Return to Home tab if island stays closed for >= 1 minute (60s)
  useEffect(() => {
    if (!expanded) {
      collapsedAtRef.current = Date.now();
      const id = window.setTimeout(() => {
        setActiveTab("home");
      }, 60_000);
      return () => window.clearTimeout(id);
    }

    if (collapsedAtRef.current !== null && Date.now() - collapsedAtRef.current >= 60_000) {
      setActiveTab("home");
    }
    collapsedAtRef.current = null;
  }, [expanded]);

  // Listen to global shortcut Ctrl+Alt+T from Tauri or browser keyboard
  useEffect(() => {
    let unlisten: (() => void) | null = null;
    if (inTauri) {
      listenEvent("toggle-island", () => {
        setExpanded((prev) => {
          const next = !prev;
          setPinned(next);
          return next;
        });
      }).then((fn) => {
        unlisten = fn;
      });
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.altKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        setExpanded((prev) => {
          const next = !prev;
          setPinned(next);
          return next;
        });
      } else if (e.key === "Escape" && expanded) {
        handleCollapseNow();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      unlisten?.();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [inTauri, expanded, handleCollapseNow]);

  // Prayer & OS notifications notify smoothly in the COLLAPSED Notch without forcing full expansion!

  // Native Tauri v2 drag-drop into File Shelf (getCurrentWebview().onDragDropEvent)
  useEffect(() => {
    if (!inTauri) return;
    let unlisten: (() => void) | null = null;

    onTauriDragDrop({
      onEnter: () => {
        setIsDraggingFile(true);
        setExpanded(true);
        setActiveTab("shelf");
      },
      onLeave: () => {
        setIsDraggingFile(false);
      },
      onDrop: async (paths) => {
        setIsDraggingFile(false);
        if (paths.length === 0) return;
        const infos = await inspectShelfFiles(paths);
        if (infos.length === 0) return;
        setShelfFiles((prev) => {
          const existing = new Set(prev.map((f) => f.path));
          const merged = [...prev];
          for (const item of infos) {
            if (!existing.has(item.path)) merged.unshift(item);
          }
          return merged;
        });
        setExpanded(true);
        setPinned(true);
        setActiveTab("shelf");
      },
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      unlisten?.();
    };
  }, [inTauri]);

  const handlePickNativeFiles = useCallback(async () => {
    const picked = await pickShelfFiles();
    if (picked.length === 0) return;
    setShelfFiles((prev) => {
      const existing = new Set(prev.map((f) => f.path));
      return [...picked.filter((x) => !existing.has(x.path)), ...prev];
    });
  }, []);

  const handleSelectTab = useCallback(
    (tab: IslandTab) => {
      const curIdx = TAB_ORDER.indexOf(activeTab);
      const nextIdx = TAB_ORDER.indexOf(tab);
      if (nextIdx !== -1 && curIdx !== -1 && nextIdx !== curIdx) {
        setTabDir(nextIdx > curIdx ? "next" : "prev");
      }
      setActiveTab(tab);
      if (tab === "antigravity" || tab === "settings") {
        refreshHookStatus();
      }
      if (tab === "antigravity" && agent.status === "done_unread") {
        acknowledgeDone();
      }
    },
    [activeTab, agent.status, acknowledgeDone, refreshHookStatus]
  );

  // Switch tabs smoothly using mouse wheel when expanded (without hijacking scrollable sub-lists)
  const handleShellWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (!expanded) return;

      const primaryDelta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(primaryDelta) < 10) return;

      // Let inner scrollable containers (To-Do list, File Shelf, Translator output) scroll first
      let node = e.target as HTMLElement | null;
      while (node && node !== e.currentTarget) {
        const style = window.getComputedStyle(node);
        const canScrollY =
          (style.overflowY === "auto" || style.overflowY === "scroll") &&
          node.scrollHeight > node.clientHeight + 2;
        if (canScrollY) {
          const atTop = node.scrollTop <= 0 && primaryDelta < 0;
          const atBottom =
            node.scrollTop + node.clientHeight >= node.scrollHeight - 2 && primaryDelta > 0;
          if (!atTop && !atBottom) return;
        }
        node = node.parentElement;
      }

      const now = Date.now();
      if (now - lastWheelAtRef.current < 190) return;
      lastWheelAtRef.current = now;

      const step = primaryDelta > 0 ? 1 : -1;
      const curIdx = TAB_ORDER.indexOf(activeTab);
      const nextIdx = (curIdx + step + TAB_ORDER.length) % TAB_ORDER.length;
      const nextTab = TAB_ORDER[nextIdx];

      setTabDir(step > 0 ? "next" : "prev");
      setActiveTab(nextTab);
      if (nextTab === "antigravity" && agent.status === "done_unread") {
        acknowledgeDone();
      }
    },
    [expanded, activeTab, agent.status, acknowledgeDone]
  );

  const handleOpenAntigravity = useCallback(() => {
    setActiveTab("antigravity");
    if (agent.status === "done_unread") {
      acknowledgeDone();
    }
  }, [agent.status, acknowledgeDone]);

  const handleAddBrowserFiles = useCallback((fileList: FileList) => {
    const items: ShelfFileInfo[] = Array.from(fileList).map((f) => ({
      path: `${f.name}-${f.size}-${f.lastModified}`,
      name: f.name,
      extension: f.name.split(".").pop()?.toLowerCase() ?? "",
      sizeBytes: f.size,
      isDir: false,
    }));
    setShelfFiles((prev) => {
      const existing = new Set(prev.map((x) => x.path));
      return [...items.filter((x) => !existing.has(x.path)), ...prev];
    });
  }, []);

  const handleAddTodo = useCallback((text: string, color: TodoColor, font: TodoFont) => {
    setTodos((prev) => [
      { id: crypto.randomUUID(), text, done: false, createdAt: Date.now(), color, font },
      ...prev,
    ]);
  }, []);

  const handleToggleTodo = useCallback((id: string) => {
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  }, []);

  const handleUpdateTodoStyle = useCallback(
    (id: string, patch: { color?: TodoColor; font?: TodoFont }) => {
      setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    },
    []
  );

  const handleDeleteTodo = useCallback((id: string) => {
    setTodos((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const islandBorderAccent = expanded
    ? agent.status === "working"
      ? "border-orange-400/35"
      : agent.status === "done_unread"
        ? "border-sky-400/40"
        : "border-white/[0.11]"
    : "border-white/[0.12]";

  // Dynamic collapsed Notch glow: Prayer emerald -> OS Notification violet -> Water/Focus -> Album music color!
  const collapsedDynamicShellStyle: React.CSSProperties =
    !expanded && !volumeHudVisible
      ? prayer.activeAlert
        ? {
            backgroundImage:
              "radial-gradient(ellipse 96% 130% at 50% 112%, rgba(16, 185, 129, 0.42), rgba(16, 185, 129, 0.14) 56%, #040509 100%)",
            borderColor: "rgba(52, 211, 153, 0.50)",
          }
        : activeNotification
          ? {
              backgroundImage:
                "radial-gradient(ellipse 96% 130% at 50% 112%, rgba(139, 92, 246, 0.42), rgba(56, 189, 248, 0.14) 56%, #040509 100%)",
              borderColor: "rgba(167, 139, 250, 0.48)",
            }
          : focus.waterToast
            ? {
                backgroundImage:
                  "radial-gradient(ellipse 96% 130% at 50% 112%, rgba(56, 189, 248, 0.40), rgba(56, 189, 248, 0.12) 56%, #040509 100%)",
                borderColor: "rgba(56, 189, 248, 0.45)",
              }
            : focus.focusFinishedToast
              ? {
                  backgroundImage:
                    "radial-gradient(ellipse 96% 130% at 50% 112%, rgba(245, 158, 11, 0.40), rgba(245, 158, 11, 0.12) 56%, #040509 100%)",
                  borderColor: "rgba(251, 191, 36, 0.45)",
                }
              : media.isPlaying
                ? {
                    backgroundImage: `radial-gradient(ellipse 96% 130% at 50% 112%, rgba(${albumAccent.r}, ${albumAccent.g}, ${albumAccent.b}, 0.56), rgba(${albumAccent.r}, ${albumAccent.g}, ${albumAccent.b}, 0.18) 56%, #040509 100%)`,
                    borderColor: albumAccent.borderColor,
                  }
                : {}
      : {};

  const islandContent = (
    <div className="relative flex w-full items-start justify-center pt-0">
      {/* SINGLE PERSISTENT MORPHING SHELL — jet-black TwoCode obsidian + live notification/music glow when collapsed */}
      <div
        onMouseEnter={handleShellMouseEnter}
        onMouseLeave={handleShellMouseLeave}
        onWheel={handleShellWheel}
        style={{
          width: `${expanded ? expandedWidth : collapsedWidth}px`,
          height: `${expanded ? expandedHeight : collapsedHeight}px`,
          borderBottomLeftRadius: expanded ? "28px" : "20px",
          borderBottomRightRadius: expanded ? "28px" : "20px",
          ...collapsedDynamicShellStyle,
        }}
        className={`relative overflow-hidden antik-surface border-x border-b will-change-[width,height] ${
          expanded ? "antik-morph-open" : "antik-morph-close"
        } ${islandBorderAccent}`}
      >
        {/* Collapsed Notch Layer — pinned dead-center so edges morph symmetrically */}
        <div
          style={{ width: `${collapsedWidth}px` }}
          className={`absolute top-0 left-1/2 -translate-x-1/2 will-change-[opacity,transform] ${
            expanded
              ? "antik-pill-exit opacity-0 scale-95 pointer-events-none"
              : "antik-pill-enter opacity-100 scale-100 pointer-events-auto"
          }`}
        >
          <NotchCollapsed
            agent={agent}
            elapsedSecs={elapsedSecs}
            media={media}
            albumAccent={albumAccent}
            activeLyricText={activeLyricText}
            showDynamicLyrics={dynamicLyricsEnabled}
            focusRunning={focus.isRunning}
            focusRemainingSecs={focus.remainingSecs}
            prayerAlert={prayer.activeAlert}
            osNotification={activeNotification}
            waterToast={focus.waterToast}
            focusFinishedToast={focus.focusFinishedToast}
            battery={battery}
            volume={volume}
            volumeHudVisible={volumeHudVisible}
            mascotHappy={mascotHappy}
            onExpand={() => {
              clearHoverTimers();
              setExpanded(true);
              setPinned(true);
            }}
            onOpenPrayer={() => {
              clearHoverTimers();
              setActiveTab("prayer");
              setExpanded(true);
              setPinned(true);
            }}
            onDismissPrayerAlert={prayer.dismissAlert}
            onDismissOsNotification={dismissNotification}
            onDismissWaterToast={focus.dismissWaterToast}
            onDismissFocusFinishedToast={focus.dismissFocusFinishedToast}
          />
        </div>

        {/* Expanded Island Layer — pinned dead-center (left-1/2 -translate-x-1/2) to prevent left-edge clip bug! */}
        <div
          style={{ width: `${expandedWidth}px` }}
          className={`absolute top-0 left-1/2 -translate-x-1/2 will-change-[opacity,transform] ${
            expanded
              ? "antik-content-enter opacity-100 translate-y-0 scale-100 pointer-events-auto"
              : "antik-content-exit opacity-0 -translate-y-1 scale-[0.97] pointer-events-none"
          }`}
        >
          <TopStatusBar
            activeTab={activeTab}
            agent={agent}
            media={media}
            nextPrayer={prayer.nextPrayer}
            battery={battery}
            pinned={pinned}
            onTogglePin={() => setPinned((p) => !p)}
            onSelectTab={handleSelectTab}
            onCollapse={handleCollapseNow}
          />

          {/* Live Alert Strip (Prayer Time or Water Reminder) */}
          {prayer.activeAlert && (
            <div className="mx-3.5 mt-1.5 flex items-center justify-between rounded-xl bg-teal-500/20 border border-teal-400/35 px-3 py-1.5 text-[11px] text-teal-100">
              <div className="flex items-center gap-2">
                <MoonStar className="h-3.5 w-3.5 text-teal-300 shrink-0" />
                <span>
                  {prayer.activeAlert.kind === "now" ? (
                    <>
                      <strong>{prayer.activeAlert.prayerName}</strong> namozi vaqti kirdi (
                      {prayer.activeAlert.time})
                    </>
                  ) : (
                    <>
                      <strong>{prayer.activeAlert.prayerName}</strong> namoziga{" "}
                      {prayer.activeAlert.minutesLeft} daqiqa qoldi ({prayer.activeAlert.time})
                    </>
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={prayer.dismissAlert}
                className="rounded-full p-0.5 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {!prayer.activeAlert && focus.waterToast && (
            <div className="mx-3.5 mt-1.5 flex items-center justify-between rounded-xl bg-sky-500/20 border border-sky-400/35 px-3 py-1.5 text-[11px] text-sky-100">
              <div className="flex items-center gap-2">
                <Droplets className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                <span>{focus.waterToast}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={focus.addWaterGlass}
                  className="rounded-md bg-sky-400/25 px-2 py-0.5 text-[10px] font-semibold hover:bg-sky-400/35 cursor-pointer"
                >
                  +1 stakan
                </button>
                <button
                  type="button"
                  onClick={focus.dismissWaterToast}
                  className="rounded-full p-0.5 hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Active View with directional wheel-scroll slide transition */}
          <div
            key={activeTab}
            className={tabDir === "next" ? "tab-enter-next" : "tab-enter-prev"}
          >
          {activeTab === "home" && (
            <HomeView
              agent={agent}
              elapsedSecs={elapsedSecs}
              media={media}
              albumAccent={albumAccent}
              focusRunning={focus.isRunning}
              focusRemainingSecs={focus.remainingSecs}
              focusRemainingMins={focus.remainingMinsLabel}
              waterGlasses={focus.waterGlasses}
              city={prayer.city}
              nextPrayer={prayer.nextPrayer}
              onOpenAntigravity={handleOpenAntigravity}
              onTogglePlay={togglePlay}
              onToggleFocus={focus.toggleTimer}
              onSelectTab={handleSelectTab}
            />
          )}

          {activeTab === "antigravity" && (
            <AntigravityView
              agent={agent}
              elapsedSecs={elapsedSecs}
              hookStatus={hookStatus}
              onRunDemo={runDemoSimulation}
              onInstallHooks={handleInstallHooks}
            />
          )}

          {activeTab === "music" && (
            <MusicView
              media={media}
              lyrics={lyrics}
              lyricsLoading={lyricsLoading}
              activeLyricIndex={activeLyricIndex}
              albumAccent={albumAccent}
              volume={volume}
              dynamicLyricsEnabled={dynamicLyricsEnabled}
              onTogglePlay={togglePlay}
              onPrev={prevTrack}
              onNext={nextTrack}
              onSetVolume={setLevel}
              onToggleMute={toggleMute}
              onToggleDynamicLyrics={() => setDynamicLyricsEnabled((v) => !v)}
            />
          )}

          {activeTab === "focus" && (
            <FocusView
              durationMins={focus.durationMins}
              remainingSecs={focus.remainingSecs}
              isRunning={focus.isRunning}
              waterGlasses={focus.waterGlasses}
              waterReminderEnabled={focus.waterReminderEnabled}
              waterReminderMins={focus.waterReminderMins}
              onToggleTimer={focus.toggleTimer}
              onResetTimer={focus.resetTimer}
              onSelectPreset={focus.selectPreset}
              onAddWater={focus.addWaterGlass}
              onRemoveWater={focus.removeWaterGlass}
              onToggleWaterReminder={focus.toggleWaterReminder}
            />
          )}

          {activeTab === "prayer" && (
            <PrayerView
              city={prayer.city}
              timings={prayer.timings}
              nextPrayer={prayer.nextPrayer}
              currentPrayerKey={prayer.currentPrayerKey}
              remindersEnabled={prayer.remindersEnabled}
              remindMinutesBefore={prayer.remindMinutesBefore}
              onChangeCity={prayer.setCityId}
              onToggleReminders={prayer.toggleReminders}
              onTestAlert={() => {
                prayer.triggerTestPrayerAlert();
                handleCollapseNow();
              }}
            />
          )}

          {activeTab === "shelf" && (
            <ShelfView
              files={shelfFiles}
              isDragging={isDraggingFile}
              onOpenFile={openShelfFile}
              onRevealFile={revealShelfFile}
              onCopyFile={copyShelfFile}
              onStartDragOut={startShelfDrag}
              onPickNativeFiles={handlePickNativeFiles}
              onRemoveFile={(p) => setShelfFiles((prev) => prev.filter((f) => f.path !== p))}
              onClearAll={() => setShelfFiles([])}
              onAddBrowserFiles={handleAddBrowserFiles}
            />
          )}

          {activeTab === "todo" && (
            <TodoView
              todos={todos}
              onAdd={handleAddTodo}
              onToggle={handleToggleTodo}
              onUpdateStyle={handleUpdateTodoStyle}
              onDelete={handleDeleteTodo}
            />
          )}

          {activeTab === "tools" && <ToolsView city={prayer.city} />}

          {activeTab === "settings" && (
            <SettingsView
              hookStatus={hookStatus}
              installingHooks={installingHooks}
              remindMinutesBefore={prayer.remindMinutesBefore}
              hoverToOpen={hoverToOpen}
              autostart={autostart}
              onInstallHooks={handleInstallHooks}
              onRefreshHooks={refreshHookStatus}
              onRunDemo={() => {
                setActiveTab("home");
                runDemoSimulation();
              }}
              onChangeRemindMins={prayer.setRemindMinutesBefore}
              onToggleHoverToOpen={() => setHoverToOpen((v) => !v)}
              onToggleAutostart={handleToggleAutostart}
            />
          )}
          </div>

          <BottomDock
            activeTab={activeTab}
            agentStatus={agent.status}
            shelfCount={shelfFiles.length}
            onSelectTab={handleSelectTab}
          />
        </div>
      </div>

      {/* Split Live Activity detached bubble beside collapsed Notch (TwoCode / iPhone style) */}
      {splitBubbleKind && (
        <button
          type="button"
          onClick={() => {
            clearHoverTimers();
            setExpanded(true);
            setPinned(true);
            setActiveTab(splitBubbleKind === "music" ? "music" : "antigravity");
          }}
          title={
            splitBubbleKind === "music"
              ? `${media.title || "Musiqa"} — ochish`
              : "Antigravity — ochish"
          }
          style={
            splitBubbleKind === "music"
              ? {
                  borderColor: albumAccent.borderColor,
                  background: `radial-gradient(circle, rgba(${albumAccent.r},${albumAccent.g},${albumAccent.b},0.42), #06080d 78%)`,
                }
              : undefined
          }
          className="ml-2 mt-[1px] flex h-[34px] w-[34px] shrink-0 items-center justify-center overflow-hidden rounded-full border border-cyan-400/35 bg-[#06080d] transition-transform duration-300 hover:scale-110 cursor-pointer"
        >
          {splitBubbleKind === "music" ? (
            media.thumbnail ? (
              <img
                src={media.thumbnail}
                alt={media.title}
                className="h-full w-full object-cover animate-orbit"
              />
            ) : (
              <Music2 className="h-4 w-4" style={{ color: albumAccent.softText }} />
            )
          ) : (
            <Orbit className="h-4 w-4 text-cyan-300 animate-orbit-fast" />
          )}
        </button>
      )}
    </div>
  );

  if (inTauri) {
    return islandContent;
  }

  return (
    <div className="relative flex h-screen w-screen flex-col items-center justify-between bg-[radial-gradient(ellipse_at_bottom,#0e4a5c_0%,#091322_52%,#02060d_100%)]">
      {islandContent}

      <div className="mb-6 flex items-center gap-3 rounded-full bg-black/60 border border-white/10 px-4 py-2 text-[12px] text-white/80 backdrop-blur-xl shadow-2xl">
        <span className="text-cyan-200/75">
          Sichqonchani tepaga — Notch ustiga olib boring!
        </span>
        <button
          type="button"
          onClick={() => {
            setExpanded(true);
            setPinned(true);
            runDemoSimulation();
          }}
          className="flex items-center gap-1.5 rounded-full bg-cyan-500/25 border border-cyan-400/40 px-3 py-1 font-semibold text-cyan-100 hover:bg-cyan-500/35 transition cursor-pointer"
        >
          <Play className="h-3 w-3 fill-current" />
          Antigravity Demo
        </button>
        <button
          type="button"
          onClick={() => {
            setExpanded(false);
            setLevel(Math.min(100, (volume.level + 12) % 104));
            showHudBriefly();
          }}
          className="flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 font-medium text-white hover:bg-white/20 transition cursor-pointer"
        >
          <Volume2 className="h-3 w-3" />
          Ovoz HUD
        </button>
      </div>
    </div>
  );
}

export default App;
