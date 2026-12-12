import {
  CheckSquare,
  FolderArchive,
  Home,
  MoonStar,
  Music,
  Orbit,
  Settings,
  Timer,
  Wrench,
} from "lucide-react";
import type { AgentStatus, IslandTab } from "../types";

interface BottomDockProps {
  activeTab: IslandTab;
  agentStatus: AgentStatus;
  shelfCount: number;
  onSelectTab: (tab: IslandTab) => void;
}

const DOCK_ITEMS: {
  id: IslandTab;
  label: string;
  icon: typeof Home;
}[] = [
  { id: "home", label: "Bosh", icon: Home },
  { id: "antigravity", label: "Agent", icon: Orbit },
  { id: "prayer", label: "Namoz", icon: MoonStar },
  { id: "music", label: "Musiqa", icon: Music },
  { id: "focus", label: "Fokus", icon: Timer },
  { id: "shelf", label: "Javon", icon: FolderArchive },
  { id: "todo", label: "Vazifa", icon: CheckSquare },
  { id: "tools", label: "Vosita", icon: Wrench },
  { id: "settings", label: "Sozlama", icon: Settings },
];

export function BottomDock({
  activeTab,
  agentStatus,
  shelfCount,
  onSelectTab,
}: BottomDockProps) {
  return (
    <div className="flex items-center justify-center px-3 pb-2 pt-1">
      {/* TwoCode-inspired centered frosted dark capsule dock */}
      <div className="flex items-center gap-0.5 rounded-full bg-white/[0.05] border border-white/[0.08] px-1.5 py-1">
        {DOCK_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;

          let activeStyle = "bg-white/[0.15] text-white";
          if (id === "antigravity" && isActive) {
            activeStyle =
              agentStatus === "done_viewed"
                ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/35"
                : agentStatus === "done_unread"
                  ? "bg-sky-500/25 text-sky-100 border border-sky-400/35"
                  : "bg-orange-500/25 text-orange-100 border border-orange-400/35";
          } else if (id === "prayer" && isActive) {
            activeStyle = "bg-emerald-500/22 text-emerald-200 border border-emerald-400/30";
          } else if (id === "music" && isActive) {
            activeStyle = "bg-rose-500/22 text-rose-100 border border-rose-400/30";
          } else if (id === "focus" && isActive) {
            activeStyle = "bg-purple-500/25 text-purple-100 border border-purple-400/35";
          }

          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              title={label}
              className={`relative flex items-center justify-center gap-1.5 rounded-full border border-transparent px-2.5 py-1 text-[10.5px] font-semibold transition-colors duration-200 cursor-pointer ${
                isActive
                  ? activeStyle
                  : "text-white/45 hover:bg-white/[0.07] hover:text-white/85"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              {isActive && <span className="leading-none">{label}</span>}

              {id === "antigravity" && !isActive && agentStatus === "done_unread" && (
                <span className="absolute right-1 top-0.5 h-1.5 w-1.5 rounded-full bg-sky-400" />
              )}
              {id === "antigravity" && !isActive && agentStatus === "working" && (
                <span className="absolute right-1 top-0.5 h-1.5 w-1.5 rounded-full bg-orange-400 animate-pulse" />
              )}
              {id === "shelf" && !isActive && shelfCount > 0 && (
                <span className="absolute right-1 top-0.5 h-1.5 w-1.5 rounded-full bg-amber-300" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
