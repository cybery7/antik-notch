import { Music2, Volume1, Volume2, VolumeX } from "lucide-react";
import type { AgentSnapshot, BatteryInfo, MediaState, PrayerAlert, VolumeState } from "../types";
import type { AlbumAccent } from "../lib/albumColor";
import { formatElapsed, formatTimerMMSS } from "../lib/uzbek";
import { AntikEyes } from "./AntikEyes";
import { BatteryBadge } from "./BatteryBadge";

interface NotchCollapsedProps {
  agent: AgentSnapshot;
  elapsedSecs: number;
  media: MediaState;
  albumAccent: AlbumAccent;
  activeLyricText: string;
  showDynamicLyrics: boolean;
  focusRunning: boolean;
  focusRemainingSecs: number;
  prayerAlert: PrayerAlert | null;
  battery: BatteryInfo;
  volume: VolumeState;
  volumeHudVisible: boolean;
  mascotHappy: boolean;
  onExpand: () => void;
}

export function NotchCollapsed({
  agent,
  elapsedSecs,
  media,
  albumAccent,
  activeLyricText,
  showDynamicLyrics,
  focusRunning,
  focusRemainingSecs,
  prayerAlert,
  battery,
  volume,
  volumeHudVisible,
  mascotHappy,
  onExpand,
}: NotchCollapsedProps) {
  const isWorking = agent.status === "working";
  const isDoneBlue = agent.status === "done_unread";
  const isDoneGreen = agent.status === "done_viewed";

  // Priority 1: Real-time Windows Volume HUD popup right in the Notch!
  if (volumeHudVisible) {
    const VolIcon =
      volume.muted || volume.level === 0
        ? VolumeX
        : volume.level < 48
          ? Volume1
          : Volume2;
    const pct = volume.muted ? 0 : volume.level;

    return (
      <button
        type="button"
        onClick={onExpand}
        className="relative flex h-[36px] w-full items-center justify-between gap-3 px-4 text-white cursor-pointer"
      >
        <span className="pointer-events-none absolute inset-x-4 bottom-0 h-[1.5px] bg-gradient-to-r from-transparent via-cyan-300/75 to-transparent" />
        <VolIcon
          className={`h-3.5 w-3.5 shrink-0 ${
            volume.muted ? "text-rose-300" : "text-cyan-200"
          }`}
        />
        <div className="h-1.5 flex-1 rounded-full bg-white/15 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-150 ${
              volume.muted
                ? "bg-rose-400"
                : "bg-gradient-to-r from-cyan-300 via-teal-300 to-emerald-300"
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="text-[10.5px] font-bold tabular-nums text-white/90 min-w-[30px] text-right">
          {volume.muted ? "0%" : `${pct}%`}
        </span>
      </button>
    );
  }

  // Priority 2: Nusa 1.1 Dynamic Lyrics right in the collapsed Notch!
  if (showDynamicLyrics && media.isPlaying && activeLyricText && !prayerAlert && !isWorking) {
    return (
      <button
        type="button"
        onClick={onExpand}
        title="Musiqa oynasini ochish"
        className="relative flex h-[36px] w-full items-center justify-between gap-2.5 px-4 text-white cursor-pointer"
      >
        <span
          className="pointer-events-none absolute inset-x-5 bottom-0 h-[1.5px]"
          style={{
            background: `linear-gradient(90deg, transparent, ${albumAccent.barColor}, transparent)`,
          }}
        />
        <Music2 className="h-3.5 w-3.5 shrink-0" style={{ color: albumAccent.softText }} />
        <span className="truncate text-[11.5px] font-medium text-white/95">
          {activeLyricText}
        </span>
        <div className="flex items-end gap-[2px] h-3 shrink-0">
          <span
            className="eq-bar-1 w-[2px] rounded-full"
            style={{ backgroundColor: albumAccent.barColor }}
          />
          <span
            className="eq-bar-2 w-[2px] rounded-full"
            style={{ backgroundColor: albumAccent.barColor }}
          />
          <span
            className="eq-bar-3 w-[2px] rounded-full"
            style={{ backgroundColor: albumAccent.barColor }}
          />
        </div>
      </button>
    );
  }

  const eyeTone = prayerAlert
    ? "prayer"
    : isWorking
      ? "working"
      : isDoneBlue
        ? "done_blue"
        : isDoneGreen
          ? "done_green"
          : "idle";

  const rimGlow = prayerAlert
    ? "from-transparent via-emerald-400/75 to-transparent"
    : isWorking
      ? "from-transparent via-cyan-400/80 to-transparent"
      : isDoneBlue
        ? "from-transparent via-teal-300/80 to-transparent"
        : isDoneGreen
          ? "from-transparent via-emerald-400/70 to-transparent"
          : "from-transparent via-cyan-300/25 to-transparent";

  return (
    <button
      type="button"
      onClick={onExpand}
      title="Antik orolcha — ustiga keling yoki Ctrl + Alt + T bosing"
      className="group relative flex h-[36px] w-full items-center justify-between px-4 text-white cursor-pointer"
    >
      {/* Signature Antik bottom hairline aurora rim */}
      <span
        className={`pointer-events-none absolute inset-x-4 bottom-0 h-[1.5px] bg-gradient-to-r ${rimGlow}`}
      />

      {/* Left live status indicator */}
      <div className="flex items-center gap-1.5 min-w-[58px]">
        {prayerAlert ? (
          <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-300 truncate">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {prayerAlert.prayerName}
          </span>
        ) : isWorking ? (
          <span className="flex items-center gap-1 text-[10px] font-semibold tabular-nums text-cyan-300">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
            {formatElapsed(elapsedSecs)}
          </span>
        ) : isDoneBlue ? (
          <span className="flex items-center gap-1 text-[10px] font-semibold text-teal-300">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-300 animate-pulse" />
            Tayyor
          </span>
        ) : isDoneGreen ? (
          <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Ko‘rildi
          </span>
        ) : focusRunning ? (
          <span className="text-[10px] font-semibold tabular-nums text-amber-300">
            {formatTimerMMSS(focusRemainingSecs)}
          </span>
        ) : media.isPlaying ? (
          <div className="flex items-end gap-[2px] h-3">
            <span
              className="eq-bar-1 w-[2px] rounded-full"
              style={{ backgroundColor: albumAccent.barColor }}
            />
            <span
              className="eq-bar-2 w-[2px] rounded-full"
              style={{ backgroundColor: albumAccent.barColor }}
            />
            <span
              className="eq-bar-3 w-[2px] rounded-full"
              style={{ backgroundColor: albumAccent.barColor }}
            />
          </div>
        ) : (
          <span className="text-[9.5px] font-semibold tracking-[0.16em] text-cyan-200/35 group-hover:text-cyan-200/75 transition-colors">
            ANTIK
          </span>
        )}
      </div>

      {/* Center: Cute blinking, cursor-glancing & `^ ^` smiling Antik eyes */}
      <AntikEyes tone={eyeTone} size="md" happy={mascotHappy} />

      {/* Right: Glossy battery percentage pill */}
      <div className="flex items-center justify-end gap-1.5 min-w-[58px]">
        {battery.hasBattery ? (
          <BatteryBadge
            percent={battery.batteryPercent}
            isCharging={battery.isCharging}
            compact
          />
        ) : (
          <span className="text-[9px] text-white/30">PC</span>
        )}
      </div>
    </button>
  );
}
