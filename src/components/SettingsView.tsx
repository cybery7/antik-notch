import {
  CheckCircle2,
  Code2,
  ExternalLink,
  MousePointerClick,
  Orbit,
  Play,
  Plug,
  Power,
  RefreshCw,
} from "lucide-react";
import type { HookInstallStatus } from "../types";
import { openExternalUrl } from "../lib/tauri";

const DEVELOPER_GITHUB_URL = "https://github.com/cybery7/antik-notch";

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
    <div className="px-3.5 py-1.5 h-[150px]">
      <div className="grid h-full grid-cols-[1.18fr_1.14fr] gap-2.5">
        {/* Left: Antigravity Live Connection Status & 1-click Hook Setup */}
        <div className="flex flex-col justify-between rounded-2xl border border-cyan-400/20 antik-card-idle p-2.5">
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

        {/* Right: Quick toggles + Prayer reminder + Prominent Developer Identity Card */}
        <div className="flex flex-col justify-between gap-1 rounded-2xl border border-white/[0.08] bg-[#0b0e16] p-2">
          {/* Compact top row: Autostart + Hover-to-open */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onToggleAutostart}
              title="Kompyuter yoqilganda avtomatik ochish"
              className="flex items-center justify-between gap-1 rounded-lg bg-white/[0.04] border border-white/[0.07] px-2 py-1.5 hover:bg-white/[0.08] transition cursor-pointer text-left"
            >
              <div className="flex items-center gap-1 min-w-0">
                <Power
                  className={`h-3 w-3 shrink-0 ${
                    autostart ? "text-emerald-300" : "text-white/45"
                  }`}
                />
                <span className="text-[10px] font-semibold text-white truncate">Avto-ochish</span>
              </div>
              <span
                className={`relative inline-flex h-3.5 w-6 shrink-0 items-center rounded-full transition-colors ${
                  autostart ? "bg-emerald-400" : "bg-white/20"
                }`}
              >
                <span
                  className={`inline-block h-2.5 w-2.5 rounded-full bg-black transition-transform ${
                    autostart ? "translate-x-3" : "translate-x-0.5"
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleHoverToOpen}
              title="Kursor ustiga kelganda avtomatik ochish"
              className="flex items-center justify-between gap-1 rounded-lg bg-white/[0.04] border border-white/[0.07] px-2 py-1.5 hover:bg-white/[0.08] transition cursor-pointer text-left"
            >
              <div className="flex items-center gap-1 min-w-0">
                <MousePointerClick className="h-3 w-3 text-cyan-300 shrink-0" />
                <span className="text-[10px] font-semibold text-white truncate">Kursor</span>
              </div>
              <span
                className={`relative inline-flex h-3.5 w-6 shrink-0 items-center rounded-full transition-colors ${
                  hoverToOpen ? "bg-cyan-400" : "bg-white/20"
                }`}
              >
                <span
                  className={`inline-block h-2.5 w-2.5 rounded-full bg-black transition-transform ${
                    hoverToOpen ? "translate-x-3" : "translate-x-0.5"
                  }`}
                />
              </span>
            </button>
          </div>

          {/* Prayer reminder lead time */}
          <div className="flex items-center justify-between gap-1.5 px-0.5">
            <span className="text-[10px] font-medium text-white/60 shrink-0">Namoz eslatma:</span>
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
                  {m} daq
                </button>
              ))}
            </div>
          </div>

          {/* Clear, Prominent Developer Identity Card */}
          <button
            type="button"
            onClick={() => openExternalUrl(DEVELOPER_GITHUB_URL)}
            title="GitHub sahifasini ochish (github.com/cybery7/antik-notch)"
            className="group flex items-center justify-between gap-2 rounded-xl border border-cyan-400/28 bg-gradient-to-r from-cyan-500/14 via-sky-500/10 to-violet-500/14 px-2.5 py-2 text-left hover:border-cyan-300/50 hover:from-cyan-500/20 hover:to-violet-500/20 transition cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400/35 via-sky-400/25 to-violet-500/35 border border-cyan-300/45 text-cyan-100 shadow-inner">
                <Code2 className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11.5px] font-bold tracking-wide text-white truncate">
                    Aliakbar
                  </span>
                  <span className="rounded-full bg-cyan-400/20 border border-cyan-300/30 px-1.5 py-[1px] text-[8.5px] font-semibold text-cyan-200 shrink-0">
                    Developer
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[9.5px] text-white/60 truncate">
                  <span className="font-mono text-cyan-200/80">@cybery7</span>
                  <span className="text-white/30">·</span>
                  <span>Antik v2.3</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 rounded-md bg-white/[0.08] px-1.5 py-1 text-[9px] font-medium text-white/75 group-hover:bg-white/15 group-hover:text-white transition shrink-0">
              <span>GitHub</span>
              <ExternalLink className="h-2.5 w-2.5" />
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
