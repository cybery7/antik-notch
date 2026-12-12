import { useState } from "react";
import { Bell, Check, Droplets, Minus, Play, Plus, RotateCcw, Square } from "lucide-react";
import { formatTimerMMSS } from "../lib/uzbek";

interface FocusViewProps {
  durationMins: number;
  remainingSecs: number;
  isRunning: boolean;
  waterGlasses: number;
  waterReminderEnabled: boolean;
  waterReminderMins: number;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  onSelectPreset: (mins: number) => void;
  onAddWater: () => void;
  onRemoveWater: () => void;
  onToggleWaterReminder: () => void;
}

const PRESETS = [15, 25, 50];

export function FocusView({
  durationMins,
  remainingSecs,
  isRunning,
  waterGlasses,
  waterReminderEnabled,
  waterReminderMins,
  onToggleTimer,
  onResetTimer,
  onSelectPreset,
  onAddWater,
  onRemoveWater,
  onToggleWaterReminder,
}: FocusViewProps) {
  const [editingCustom, setEditingCustom] = useState(false);
  const [customDraft, setCustomDraft] = useState("");

  const isCustomActive = !PRESETS.includes(durationMins);

  const submitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(customDraft, 10);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 240) {
      onSelectPreset(parsed);
      setEditingCustom(false);
      setCustomDraft("");
    }
  };

  return (
    <div className="px-3.5 py-2 h-[150px]">
      <div
        className={`grid h-full grid-cols-[1.28fr_0.92fr] gap-3 rounded-[20px] border p-3 transition-colors duration-300 ${
          isRunning
            ? "antik-card-focus-active border-purple-400/40"
            : "antik-card-focus border-white/[0.09]"
        }`}
      >
        {/* Left: Pomodoro Focus Timer (15 / 25 / 50 + Custom minutes) */}
        <div className="flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-medium text-purple-200/85 shrink-0">Fokus</span>

            <div className="flex items-center gap-1">
              {PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setEditingCustom(false);
                    onSelectPreset(m);
                  }}
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                    durationMins === m && !editingCustom
                      ? "bg-purple-400/30 text-white border border-purple-300/45"
                      : "bg-white/[0.06] text-white/55 hover:text-white"
                  }`}
                >
                  {m}d
                </button>
              ))}

              {/* Custom time input / trigger */}
              {editingCustom ? (
                <form onSubmit={submitCustom} className="flex items-center gap-0.5">
                  <input
                    type="number"
                    min={1}
                    max={240}
                    autoFocus
                    value={customDraft}
                    onChange={(e) => setCustomDraft(e.target.value)}
                    onBlur={() => {
                      if (!customDraft.trim()) setEditingCustom(false);
                    }}
                    placeholder="daq"
                    className="w-[46px] rounded-full bg-black/60 border border-amber-400/50 px-2 py-0.5 text-[10px] text-white text-center outline-none tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    type="submit"
                    title="Vaqt belgilash"
                    className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-black hover:bg-amber-300 transition cursor-pointer"
                  >
                    <Check className="h-3 w-3 stroke-[3]" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setCustomDraft(isCustomActive ? String(durationMins) : "");
                    setEditingCustom(true);
                  }}
                  title="O‘zingiz vaqt kiriting (1–240 daqiqa)"
                  className={`flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-medium transition cursor-pointer ${
                    isCustomActive
                      ? "bg-amber-400/30 text-white border border-amber-300/45"
                      : "bg-white/[0.08] text-amber-200/80 hover:bg-white/[0.15] hover:text-white"
                  }`}
                >
                  <Plus className="h-2.5 w-2.5" />
                  <span>{isCustomActive ? `${durationMins}d` : "Vaqt"}</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-[34px] font-bold leading-none tabular-nums tracking-tight text-white">
                {formatTimerMMSS(remainingSecs)}
              </div>
              <div className="mt-1 text-[11px] text-amber-100/70">
                {isRunning ? "Diqqatni jamlang..." : `${durationMins} daqiqa · tayyor`}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onResetTimer}
                title="Qayta boshlash"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20 transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onToggleTimer}
                title={isRunning ? "To‘xtatish" : "Boshlash"}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black shadow-lg hover:scale-105 transition-transform cursor-pointer"
              >
                {isRunning ? (
                  <Square className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current ml-0.5" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Water Reminder & Tracker */}
        <div className="flex flex-col justify-between rounded-xl bg-black/40 border border-white/[0.08] p-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-sky-200">
              <Droplets className="h-3.5 w-3.5 text-sky-400" />
              <span>Suv</span>
            </div>
            <button
              type="button"
              onClick={onToggleWaterReminder}
              title="Eslatmani yoqish / o‘chirish"
              className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-medium transition cursor-pointer ${
                waterReminderEnabled
                  ? "bg-sky-500/20 text-sky-200 border border-sky-400/30"
                  : "bg-white/10 text-white/45"
              }`}
            >
              <Bell className="h-2.5 w-2.5" />
              {waterReminderEnabled ? `${waterReminderMins}d` : "O‘chiq"}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <span className="text-[22px] font-bold tabular-nums text-white">{waterGlasses}</span>
              <span className="ml-1 text-[11px] text-white/50">/ 8</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onRemoveWater}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white/75 hover:bg-white/20 cursor-pointer"
              >
                <Minus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={onAddWater}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-500/30 border border-sky-400/40 text-sky-100 hover:bg-sky-500/45 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-300"
              style={{ width: `${Math.min(100, (waterGlasses / 8) * 100)}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
