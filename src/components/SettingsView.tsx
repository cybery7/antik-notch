import { CheckCircle2, MousePointerClick, Orbit, Play, Plug, Power, RefreshCw } from "lucide-react";
import type { HookInstallStatus } from "../types";

interface SettingsViewProps {
  hookStatus: HookInstallStatus;
  installingHooks: boolean;
  remindMinutesBefore: number;
  hoverToOpen: boolean;
  autostart: boolean;
  onInstallHooks: () => void;
  onRefreshHooks: () => void;
  onRunDemo: () => void;
  onChangeRemindMins: (mins: number) => void;
  onToggleHoverToOpen: () => void;
  onToggleAutostart: () => void;
}

export function SettingsView({
  hookStatus,
  installingHooks,
  remindMinutesBefore,
  hoverToOpen,
  autostart,
  onInstallHooks,
  onRefreshHooks,
  onRunDemo,
  onChangeRemindMins,
  onToggleHoverToOpen,
  onToggleAutostart,
}: SettingsViewProps) {
  const connected = hookStatus.installed || hookStatus.brainDetected;

  return (
    <div className="px-3.5 py-2 h-[150px]">
      <div className="grid h-full grid-cols-[1.28fr_1.04fr] gap-2.5">
        {/* Left: Antigravity Live Connection Status & 1-click Hook Setup */}
        <div className="flex flex-col justify-between rounded-2xl border border-cyan-400/20 antik-card-idle p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
                <Orbit className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                <span>Antigravity ulanishi</span>
                {connected && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
              </div>
              <p className="mt-0.5 text-[10px] text-white/65 leading-snug truncate">
                {hookStatus.message}
              </p>
            </div>
            <button
              type="button"
              onClick={onRefreshHooks}
              title="Ulanishni qayta tekshirish"
              className="rounded-md p-1 text-white/45 hover:bg-white/10 hover:text-white transition cursor-pointer shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[9.5px]">
            <span
              className={`rounded-md border px-1.5 py-0.5 font-medium ${
                hookStatus.installed
                  ? "bg-emerald-500/18 border-emerald-400/35 text-emerald-200"
                  : "bg-white/[0.05] border-white/10 text-white/45"
              }`}
            >
              Hook: {hookStatus.installed ? "Faol" : "Yo‘q"}
            </span>
            <span
              className={`rounded-md border px-1.5 py-0.5 font-medium ${
                hookStatus.brainDetected
                  ? "bg-cyan-500/18 border-cyan-400/35 text-cyan-200"
                  : "bg-white/[0.05] border-white/10 text-white/45"
              }`}
            >
              Brain: {hookStatus.brainDetected ? `${hookStatus.sessionsCount} ta` : "Yo‘q"}
            </span>
            <span
              className={`rounded-md border px-1.5 py-0.5 font-medium ${
                hookStatus.serverRunning
                  ? "bg-teal-500/18 border-teal-400/35 text-teal-200"
                  : "bg-white/[0.05] border-white/10 text-white/45"
              }`}
            >
              Port: {hookStatus.serverRunning ? "OK" : "..."}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onInstallHooks}
              disabled={installingHooks}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-cyan-500/25 border border-cyan-400/40 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-100 hover:bg-cyan-500/35 transition cursor-pointer disabled:opacity-50"
            >
              <Plug className="h-3.5 w-3.5" />
              {installingHooks
                ? "Ulanmoqda..."
                : hookStatus.installed
                  ? "Qayta ulash"
                  : "1 bosishda ulash"}
            </button>
            <button
              type="button"
              onClick={onRunDemo}
              className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-white/20 transition cursor-pointer"
              title="Antigravity jonli animatsiyasini sinash"
            >
              <Play className="h-3 w-3 fill-current" />
              Demo
            </button>
          </div>
        </div>

        {/* Right: Autostart + Hover-to-open + Prayer reminder */}
        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0b0e16] p-2.5">
          {/* Windows Autostart switch */}
          <button
            type="button"
            onClick={onToggleAutostart}
            className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.04] border border-white/[0.07] px-2 py-1.5 hover:bg-white/[0.08] transition cursor-pointer text-left"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <Power
                className={`h-3.5 w-3.5 shrink-0 ${
                  autostart ? "text-emerald-300" : "text-white/45"
                }`}
              />
              <span className="text-[10.5px] font-semibold text-white truncate">
                Windows bilan ochilish
              </span>
            </div>
            <span
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                autostart ? "bg-emerald-400" : "bg-white/20"
              }`}
            >
              <span
                className={`inline-block h-3 w-3 rounded-full bg-black transition-transform ${
                  autostart ? "translate-x-3.5" : "translate-x-0.5"
                }`}
              />
            </span>
          </button>

          {/* Hover-to-open switch */}
          <button
            type="button"
            onClick={onToggleHoverToOpen}
            className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.04] border border-white/[0.07] px-2 py-1.5 hover:bg-white/[0.08] transition cursor-pointer text-left"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <MousePointerClick className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
              <span className="text-[10.5px] font-semibold text-white truncate">
                Kursor ustida ochish
              </span>
            </div>
            <span
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                hoverToOpen ? "bg-cyan-400" : "bg-white/20"
              }`}
            >
              <span
                className={`inline-block h-3 w-3 rounded-full bg-black transition-transform ${
                  hoverToOpen ? "translate-x-3.5" : "translate-x-0.5"
                }`}
              />
            </span>
          </button>

          {/* Prayer reminder lead time + subtle "by Aliakbar" credit */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-medium text-white/65 shrink-0">Namoz:</span>
              <div className="flex flex-1 items-center gap-1">
                {[5, 10, 15].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChangeRemindMins(m)}
                    className={`flex-1 rounded-md py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                      remindMinutesBefore === m
                        ? "bg-teal-500/25 text-teal-200 border border-teal-400/40"
                        : "bg-white/[0.06] text-white/55 hover:text-white"
                    }`}
                  >
                    {m}d
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between pt-0.5 text-[9px] text-white/35">
              <span className="font-mono">Antik v2.1</span>
              <span className="tracking-wide text-white/45 font-medium">by Aliakbar</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
