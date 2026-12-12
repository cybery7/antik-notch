import { useEffect, useState } from "react";
import { ChevronUp, Pin, PinOff } from "lucide-react";
import type { AgentSnapshot, BatteryInfo, IslandTab, MediaState } from "../types";
import type { NextPrayerInfo } from "../lib/prayerApi";
import { formatClock, formatUzDate, PRAYER_LABELS } from "../lib/uzbek";
import { AntikEyes } from "./AntikEyes";
import { BatteryBadge } from "./BatteryBadge";

interface TopStatusBarProps {
  activeTab: IslandTab;
  agent: AgentSnapshot;
  media: MediaState;
  nextPrayer: NextPrayerInfo;
  battery: BatteryInfo;
  pinned: boolean;
  onTogglePin: () => void;
  onSelectTab: (tab: IslandTab) => void;
  onCollapse: () => void;
}

export function TopStatusBar({
  activeTab,
  agent,
  media,
  nextPrayer,
  battery,
  pinned,
  onTogglePin,
  onSelectTab,
  onCollapse,
}: TopStatusBarProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 10000);
    return () => window.clearInterval(id);
  }, []);

  const eyeTone =
    agent.status === "working"
      ? "working"
      : agent.status === "done_unread"
        ? "done_blue"
        : agent.status === "done_viewed"
          ? "done_green"
          : "idle";

  return (
    <div className="flex h-8 items-center justify-between px-4 pt-1 text-[11px] text-white/70">
      {/* Left: Glancing Antik eyes + brand chip */}
      <div className="flex items-center gap-2 min-w-[160px]">
        <button
          type="button"
          onClick={() => onSelectTab("home")}
          className="flex items-center gap-2 hover:opacity-95 cursor-pointer"
        >
          <AntikEyes tone={eyeTone} size="sm" />
          <span className="font-bold tracking-wide text-white/90 text-[11.5px]">
            Antik
          </span>
          {activeTab === "antigravity" && (
            <span className="rounded-md bg-cyan-500/15 border border-cyan-400/25 px-1.5 py-0.5 text-[9.5px] font-semibold text-cyan-200">
              Antigravity
            </span>
          )}
        </button>
      </div>

      {/* Center: Live clock + Uzbek date */}
      <div className="flex items-center gap-1.5 text-[11px]">
        <span className="font-bold text-white tabular-nums tracking-tight">
          {formatClock(now)}
        </span>
        <span className="text-white/25">·</span>
        <span className="text-white/50">{formatUzDate(now)}</span>
      </div>

      {/* Right: Prayer chip + battery + equalizer + pin + collapse */}
      <div className="flex items-center justify-end gap-2 min-w-[160px]">
        {activeTab !== "home" && (
          <button
            type="button"
            onClick={() => onSelectTab("prayer")}
            title="Namoz vaqtlari"
            className="flex items-center gap-1 rounded-md bg-teal-500/12 border border-teal-400/25 px-1.5 py-0.5 text-[10px] text-teal-200 hover:bg-teal-500/20 transition cursor-pointer"
          >
            <span>{PRAYER_LABELS[nextPrayer.key]}</span>
            <span className="tabular-nums text-teal-300/80">{nextPrayer.time}</span>
          </button>
        )}

        {battery.hasBattery && (
          <BatteryBadge
            percent={battery.batteryPercent}
            isCharging={battery.isCharging}
            compact
          />
        )}

        {media.isPlaying && (
          <button
            type="button"
            onClick={() => onSelectTab("music")}
            className="flex items-end gap-[2px] h-3 cursor-pointer"
            title="Hozir ijro etilmoqda"
          >
            <span className="eq-bar-1 w-[2px] rounded-full bg-rose-400" />
            <span className="eq-bar-2 w-[2px] rounded-full bg-indigo-400" />
            <span className="eq-bar-3 w-[2px] rounded-full bg-rose-400" />
          </button>
        )}

        <button
          type="button"
          onClick={onTogglePin}
          title={pinned ? "Mahkamlashni yechish (kursor ketganda yopiladi)" : "Ochiq holda mahkamlash"}
          className={`rounded-md p-1 transition cursor-pointer ${
            pinned
              ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/30"
              : "text-white/40 hover:bg-white/10 hover:text-white"
          }`}
        >
          {pinned ? <Pin className="h-3 w-3" /> : <PinOff className="h-3 w-3" />}
        </button>

        <button
          type="button"
          onClick={onCollapse}
          title="Yopish (Ctrl + Alt + T)"
          className="rounded-md p-1 text-white/40 hover:bg-white/10 hover:text-white transition cursor-pointer"
        >
          <ChevronUp className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
