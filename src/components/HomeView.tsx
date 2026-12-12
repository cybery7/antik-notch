import {
  Droplets,
  MoonStar,
  Music2,
  Orbit,
  Pause,
  Play,
  Square,
  Terminal,
} from "lucide-react";
import type { AgentSnapshot, IslandTab, MediaState, UzCity } from "../types";
import type { NextPrayerInfo } from "../lib/prayerApi";
import type { AlbumAccent } from "../lib/albumColor";
import {
  formatElapsed,
  formatTimerMMSS,
  PHASE_LABELS_SHORT,
  PIPELINE_STEPS,
  PRAYER_LABELS,
} from "../lib/uzbek";

interface HomeViewProps {
  agent: AgentSnapshot;
  elapsedSecs: number;
  media: MediaState;
  albumAccent: AlbumAccent;
  focusRunning: boolean;
  focusRemainingSecs: number;
  focusRemainingMins: number;
  waterGlasses: number;
  city: UzCity;
  nextPrayer: NextPrayerInfo;
  onOpenAntigravity: () => void;
  onTogglePlay: () => void;
  onToggleFocus: () => void;
  onSelectTab: (tab: IslandTab) => void;
}

export function HomeView({
  agent,
  elapsedSecs,
  media,
  albumAccent,
  focusRunning,
  focusRemainingSecs,
  focusRemainingMins,
  waterGlasses,
  city,
  nextPrayer,
  onOpenAntigravity,
  onTogglePlay,
  onToggleFocus,
  onSelectTab,
}: HomeViewProps) {
  const isWorking = agent.status === "working";
  const isDoneTeal = agent.status === "done_unread";
  const isDoneEmerald = agent.status === "done_viewed";
  const isIdle = agent.status === "idle";

  const heroClass = isWorking
    ? "antik-card-working border-orange-400/35"
    : isDoneTeal
      ? "antik-card-done-teal border-sky-400/40"
      : isDoneEmerald
        ? "antik-card-done-emerald border-emerald-400/35"
        : agent.status === "error"
          ? "antik-card-error border-rose-400/35"
          : "antik-card-idle border-white/[0.09]";

  return (
    <div className="grid grid-cols-12 gap-2.5 px-3.5 py-2 h-[150px]">
      {/* LEFT HERO (5 cols): TwoCode-inspired Glowing Antigravity Orbital Card */}
      <button
        type="button"
        onClick={onOpenAntigravity}
        className={`col-span-5 group relative flex flex-col justify-between overflow-hidden rounded-[20px] border p-3 text-left transition-colors duration-300 hover:brightness-110 cursor-pointer ${heroClass}`}
      >
        {/* Header + Animated Orbital Emblem */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold tracking-wide text-white/90">
                Antigravity
              </span>
              <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[9px] font-medium text-cyan-200/90 truncate max-w-[82px]">
                {agent.workspace || "tayyor"}
              </span>
            </div>
            <div className="mt-0.5 text-[10px] text-white/55">
              {isWorking
                ? PHASE_LABELS_SHORT[agent.phase]
                : isDoneTeal
                  ? "Ko‘rishingizni kutmoqda"
                  : isDoneEmerald
                    ? "Muvaffaqiyatli yakunlandi"
                    : "Agent tayyor"}
            </div>
          </div>

          {/* Signature Antik Orbital Ring Badge */}
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center">
            <div
              className={`absolute inset-0 rounded-full border border-dashed ${
                isWorking
                  ? "border-cyan-300/60 animate-orbit-fast"
                  : isDoneTeal
                    ? "border-teal-300/70 animate-orbit"
                    : "border-white/20 animate-orbit"
              }`}
            >
              <span
                className={`absolute -top-0.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full ${
                  isWorking
                    ? "bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.95)]"
                    : isDoneTeal
                      ? "bg-teal-300 shadow-[0_0_8px_rgba(45,212,191,0.95)]"
                      : "bg-cyan-200/70"
                }`}
              />
            </div>
            <Orbit className="h-4 w-4 text-white/85" />
          </div>
        </div>

        {/* Center Hero Readout + Live Snippet */}
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[24px] font-bold leading-none tracking-tight tabular-nums text-white">
              {isWorking
                ? formatElapsed(elapsedSecs)
                : isDoneTeal
                  ? "Tayyor"
                  : isDoneEmerald
                    ? "Bajarildi"
                    : `${agent.jobsToday} ta`}
            </span>
            {isWorking && (agent.fileName || agent.command) && (
              <span className="flex items-center gap-1 rounded-md bg-black/45 border border-white/10 px-1.5 py-0.5 font-mono text-[9.5px] text-cyan-200 truncate max-w-[110px]">
                {agent.command ? (
                  <>
                    <Terminal className="h-2.5 w-2.5 shrink-0" />
                    <span className="truncate">{agent.command}</span>
                  </>
                ) : (
                  <span className="truncate">{agent.fileName}</span>
                )}
              </span>
            )}
          </div>

          {!isWorking && (
            <div className="mt-1 truncate text-[10.5px] text-white/60">
              {isDoneTeal || isDoneEmerald
                ? agent.summary || "Barcha qadamlar yakunlandi"
                : "Bugungi bajarilgan ishlar"}
            </div>
          )}

          {/* Mini 4-step segmented indicator right on Home */}
          <div className="mt-2 grid grid-cols-4 gap-1">
            {PIPELINE_STEPS.map((step, idx) => {
              const active = !isIdle && idx <= agent.stepIndex;
              return (
                <div
                  key={step}
                  className={`h-[3px] rounded-full transition-all duration-300 ${
                    active
                      ? isDoneEmerald
                        ? "bg-emerald-300"
                        : isDoneTeal
                          ? "bg-teal-300"
                          : "bg-cyan-300"
                      : "bg-white/15"
                  }`}
                />
              );
            })}
          </div>
        </div>
      </button>

      {/* RIGHT ASYMMETRIC BENTO (7 cols): Top Prayer Strip + Bottom Music & Focus */}
      <div className="col-span-7 flex flex-col gap-2">
        {/* Top Ribbon: Signature Antik Prayer Countdown Strip */}
        <button
          type="button"
          onClick={() => onSelectTab("prayer")}
          className="antik-card-prayer flex h-[40px] w-full items-center justify-between rounded-2xl border border-teal-400/25 px-3 text-left transition hover:brightness-110 cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-teal-500/20 border border-teal-300/30 text-teal-200">
              <MoonStar className="h-3.5 w-3.5" />
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] font-semibold text-white truncate">
                {PRAYER_LABELS[nextPrayer.key]}
              </span>
              <span className="text-[11px] font-bold tabular-nums text-teal-300">
                {nextPrayer.time}
              </span>
              <span className="text-[10px] text-white/40 truncate">· {city.name}</span>
            </div>
          </div>

          <span className="shrink-0 rounded-full bg-teal-400/18 border border-teal-300/30 px-2 py-0.5 text-[10px] font-semibold text-teal-100 tabular-nums">
            {nextPrayer.countdownText} qoldi
          </span>
        </button>

        {/* Bottom 2 Split Cards: Music + Focus/Water */}
        <div className="grid flex-1 grid-cols-2 gap-2">
          {/* Music Card — glows in live album art color when playing */}
          <div
            onClick={() => onSelectTab("music")}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === "Enter" && onSelectTab("music")}
            style={
              media.isPlaying
                ? {
                    background: albumAccent.bgGradient,
                    borderColor: albumAccent.borderColor,
                  }
                : undefined
            }
            className={`flex flex-col justify-between rounded-2xl border p-2.5 transition-all duration-500 hover:brightness-110 cursor-pointer ${
              media.isPlaying ? "" : "antik-card-music border-white/[0.08]"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                {media.thumbnail ? (
                  <img
                    src={media.thumbnail}
                    alt={media.title}
                    className="h-6 w-6 rounded-lg object-cover ring-1 ring-white/15"
                  />
                ) : (
                  <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-500/20 text-rose-200">
                    <Music2 className="h-3.5 w-3.5" />
                  </div>
                )}
                <span className="text-[10.5px] font-medium text-white/70">Musiqa</span>
              </div>

              {media.isPlaying && (
                <div className="flex items-end gap-[2px] h-3">
                  <span className="eq-bar-1 w-[2px] rounded-full bg-rose-300" />
                  <span className="eq-bar-2 w-[2px] rounded-full bg-indigo-300" />
                  <span className="eq-bar-3 w-[2px] rounded-full bg-rose-300" />
                </div>
              )}
            </div>

            <div className="flex items-end justify-between gap-1.5">
              <div className="min-w-0">
                <div className="truncate text-[13px] font-bold leading-tight text-white">
                  {media.hasSession && media.title ? media.title : "Spotify"}
                </div>
                <div className="truncate text-[10px] text-white/55">
                  {media.hasSession && media.artist ? media.artist : "Musiqani ulang"}
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePlay();
                }}
                title={media.isPlaying ? "Pauza" : "Ijro etish"}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-black shadow transition hover:scale-105 cursor-pointer"
              >
                {media.isPlaying ? (
                  <Pause className="h-3 w-3 fill-current" />
                ) : (
                  <Play className="h-3 w-3 fill-current ml-0.5" />
                )}
              </button>
            </div>
          </div>

          {/* Focus + Water Card */}
          <div
            onClick={() => onSelectTab("focus")}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === "Enter" && onSelectTab("focus")}
            className={`flex flex-col justify-between rounded-[18px] border p-2.5 transition-colors duration-300 hover:brightness-110 cursor-pointer ${
              focusRunning
                ? "antik-card-focus-active border-purple-400/40"
                : "antik-card-focus border-white/[0.09]"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-medium text-purple-100/80">Fokus</span>
              <span className="flex items-center gap-0.5 rounded-full bg-sky-500/15 border border-sky-400/25 px-1.5 py-0.5 text-[9px] font-semibold text-sky-200">
                <Droplets className="h-2.5 w-2.5 text-sky-300" />
                {waterGlasses}/8
              </span>
            </div>

            <div className="flex items-end justify-between gap-1.5">
              <div>
                <div className="text-[19px] font-bold leading-none tabular-nums text-white">
                  {formatTimerMMSS(focusRemainingSecs)}
                </div>
                <div className="mt-0.5 text-[10px] text-amber-100/65">
                  {focusRunning ? `${focusRemainingMins} daq qoldi` : "Tayyor"}
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFocus();
                }}
                title={focusRunning ? "To‘xtatish" : "Fokusni boshlash"}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-black shadow transition-transform hover:scale-105 cursor-pointer"
              >
                {focusRunning ? (
                  <Square className="h-3 w-3 fill-current" />
                ) : (
                  <Play className="h-3 w-3 fill-current ml-0.5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
