export type IslandTab =
  | "home"
  | "antigravity"
  | "music"
  | "focus"
  | "prayer"
  | "shelf"
  | "todo"
  | "tools"
  | "settings";

export type AgentStatus = "idle" | "working" | "done_unread" | "done_viewed" | "error";

export type AgentPhase =
  | "idle"
  | "reading"
  | "editing"
  | "testing"
  | "running"
  | "done"
  | "error";

export interface AgentSnapshot {
  status: AgentStatus;
  phase: AgentPhase;
  stepIndex: number; // 0..3
  workspace: string;
  cwd: string;
  modelName: string;
  summary: string;
  toolName: string;
  fileName: string;
  fileLang: string;
  diffRemoved: string;
  diffAdded: string;
  command: string;
  jobsToday: number;
  startedAt: number | null;
  updatedAt: number;
  conversationId: string;
  source: string;
}

export interface HookInstallStatus {
  installed: boolean;
  brainDetected: boolean;
  sessionsCount: number;
  serverRunning: boolean;
  hooksPath: string;
  scriptPath: string;
  message: string;
}

export interface MediaState {
  hasSession: boolean;
  isPlaying: boolean;
  title: string;
  artist: string;
  album: string;
  positionSecs: number;
  durationSecs: number;
  thumbnail: string | null;
  sourceApp: string;
}

export interface LyricLine {
  timeSecs: number;
  text: string;
}

export interface PrayerTimings {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}

export interface UzCity {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

export interface PrayerAlert {
  prayerKey: keyof PrayerTimings;
  prayerName: string;
  time: string;
  kind: "soon" | "now";
  minutesLeft: number;
}

export interface ShelfFileInfo {
  path: string;
  name: string;
  extension: string;
  sizeBytes: number;
  isDir: boolean;
  thumbnail?: string | null;
  icon?: string | null;
}

export type TodoColor = "default" | "cyan" | "emerald" | "amber" | "violet" | "rose";
export type TodoFont = "normal" | "bold" | "italic" | "mono";

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
  color?: TodoColor;
  font?: TodoFont;
}

export interface WeatherInfo {
  temperature: number;
  apparentTemp: number;
  windSpeed: number;
  weatherCode: number;
  description: string;
  city: string;
  updatedAt: number;
}

export interface BatteryInfo {
  hasBattery: boolean;
  batteryPercent: number;
  isCharging: boolean;
}

export interface CursorPoint {
  nx: number;
  ny: number;
}

export interface VolumeState {
  level: number;
  muted: boolean;
}

export interface OsNotificationPayload {
  id: string;
  app: string;
  title: string;
  body: string;
  timestamp: number;
}
