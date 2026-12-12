import { useState } from "react";
import {
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { LyricLine, MediaState, VolumeState } from "../types";
import type { AlbumAccent } from "../lib/albumColor";
import { formatTimerMMSS } from "../lib/uzbek";

interface MusicViewProps {
  media: MediaState;
  lyrics: LyricLine[];
  lyricsLoading: boolean;
  activeLyricIndex: number;
  albumAccent: AlbumAccent;
  volume: VolumeState;
  dynamicLyricsEnabled: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSetVolume: (level: number) => void;
  onToggleMute: () => void;
  onToggleDynamicLyrics: () => void;
}

export function MusicView({
  media,
  lyrics,
  lyricsLoading,
  activeLyricIndex,
  albumAccent,
  volume,
  dynamicLyricsEnabled,
  onTogglePlay,
  onPrev,
  onNext,
  onSetVolume,
  onToggleMute,
  onToggleDynamicLyrics,
}: MusicViewProps) {
  const [volumeOpen, setVolumeOpen] = useState(false);

  const progress =
    media.durationSecs > 0
      ? Math.min(100, (media.positionSecs / media.durationSecs) * 100)
      : 0;

  const visibleLyrics =
    lyrics.length > 0
      ? lyrics.slice(Math.max(0, activeLyricIndex - 1), Math.max(3, activeLyricIndex + 2))
      : [];

  const VolumeIcon =
    volume.muted || volume.level === 0
      ? VolumeX
      : volume.level < 48
        ? Volume1
        : Volume2;

  return (
    <div className="px-3.5 py-2 h-[150px]">
      <div
        style={{
          background: albumAccent.bgGradient,
          borderColor: media.hasSession ? albumAccent.borderColor : "rgba(255,255,255,0.09)",
        }}
        className="grid h-full grid-cols-[1.18fr_1fr] gap-3 rounded-2xl border p-3 transition-all duration-500 overflow-hidden"
      >
        {/* Left: Album Art + Track Info + Timeline + Controls & Hover Volume Slider */}
        <div className="flex flex-col justify-between min-w-0">
          <div className="flex items-center gap-2.5">
            {media.thumbnail ? (
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/20">
                <img
                  src={media.thumbnail}
                  alt={media.title}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <div
                style={{
                  backgroundColor: `rgba(${albumAccent.r}, ${albumAccent.g}, ${albumAccent.b}, 0.24)`,
                  borderColor: albumAccent.borderColor,
                  color: albumAccent.softText,
                }}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border"
              >
                <Music2 className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="truncate text-[14.5px] font-bold leading-tight text-white">
                {media.hasSession && media.title ? media.title : "Musiqa ijro etilmayapti"}
              </div>
              <div className="mt-0.5 truncate text-[11px] text-white/65">
                {media.hasSession && media.artist
                  ? media.artist
                  : "Spotify, YouTube yoki brauzerda yoqing"}
              </div>
            </div>
          </div>

          {/* Album-colored timeline */}
          <div>
            <div className="h-1 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progress}%`,
                  backgroundColor: albumAccent.barColor,
                }}
              />
            </div>
            <div className="mt-1 flex items-center justify-between text-[9.5px] tabular-nums text-white/55">
              <span>{formatTimerMMSS(media.positionSecs)}</span>
              <span>{media.durationSecs > 0 ? formatTimerMMSS(media.durationSecs) : "--:--"}</span>
            </div>
          </div>

          {/* Transport controls + Nusa 1.1 Hover Volume Slider */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onPrev}
                className="rounded-full p-1.5 text-white/75 hover:bg-white/12 hover:text-white transition cursor-pointer"
                title="Oldingi"
              >
                <SkipBack className="h-3.5 w-3.5 fill-current" />
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-black shadow hover:scale-105 transition cursor-pointer"
                title={media.isPlaying ? "Pauza" : "Ijro etish"}
              >
                {media.isPlaying ? (
                  <Pause className="h-3.5 w-3.5 fill-current" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={onNext}
                className="rounded-full p-1.5 text-white/75 hover:bg-white/12 hover:text-white transition cursor-pointer"
                title="Keyingi"
              >
                <SkipForward className="h-3.5 w-3.5 fill-current" />
              </button>
            </div>

            {/* Hover speaker -> silky volume slider right in the notch (Nusa 1.1 style) */}
            <div
              onMouseEnter={() => setVolumeOpen(true)}
              onMouseLeave={() => setVolumeOpen(false)}
              className="flex items-center gap-1.5 rounded-full bg-black/40 border border-white/10 px-2 py-1 transition-all duration-250"
            >
              <div
                className={`flex items-center gap-1.5 overflow-hidden transition-all duration-250 ${
                  volumeOpen ? "w-[92px] opacity-100" : "w-0 opacity-0"
                }`}
              >
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volume.muted ? 0 : volume.level}
                  onChange={(e) => onSetVolume(Number(e.target.value))}
                  aria-label="Ovoz balandligi"
                  style={{ accentColor: albumAccent.barColor }}
                  className="h-1 w-[64px] cursor-pointer rounded-full bg-white/25"
                />
                <span className="text-[9.5px] font-semibold tabular-nums text-white/80 w-[22px] text-right">
                  {volume.muted ? 0 : volume.level}
                </span>
              </div>

              <button
                type="button"
                onClick={onToggleMute}
                title={volume.muted ? "Ovozni yoqish" : `Ovoz: ${volume.level}% (o‘chirish uchun bosing)`}
                className="text-white/80 hover:text-white transition cursor-pointer"
              >
                <VolumeIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Synced Lyrics colored in Album's palette + Dynamic Notch toggle */}
        <div
          style={{
            borderColor: `rgba(${albumAccent.r}, ${albumAccent.g}, ${albumAccent.b}, 0.25)`,
          }}
          className="flex flex-col justify-between rounded-xl bg-black/45 border px-3 py-2 overflow-hidden"
        >
          <div className="flex items-center justify-between text-[10px] font-medium">
            <span style={{ color: albumAccent.softText }}>Qo‘shiq matni</span>
            <button
              type="button"
              onClick={onToggleDynamicLyrics}
              title="Yopiq Notch ichida jonli qo‘shiq matnini ko‘rsatish"
              className={`flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold transition cursor-pointer ${
                dynamicLyricsEnabled
                  ? "bg-white/14 border-white/25 text-white"
                  : "bg-white/[0.04] border-white/10 text-white/40 hover:text-white/75"
              }`}
            >
              <Sparkles className="h-2.5 w-2.5" />
              Notch matn
            </button>
          </div>

          <div className="flex-1 flex flex-col justify-center gap-1.5 overflow-hidden py-1">
            {lyricsLoading ? (
              <div className="text-[11px] text-white/50 animate-pulse">Matn qidirilmoqda...</div>
            ) : visibleLyrics.length > 0 ? (
              visibleLyrics.map((line, i) => {
                const realIdx = Math.max(0, activeLyricIndex - 1) + i;
                const isCurrent = realIdx === activeLyricIndex;
                return (
                  <p
                    key={`${line.timeSecs}-${i}`}
                    style={isCurrent ? { color: "#ffffff" } : undefined}
                    className={`truncate transition-all duration-300 ${
                      isCurrent
                        ? "text-[12.5px] font-bold"
                        : "text-[10.5px] text-white/42"
                    }`}
                  >
                    {line.text}
                  </p>
                );
              })
            ) : (
              <div className="text-[10.5px] text-white/45 leading-snug">
                Sinxron matn topilmadi. Musiqa qo‘yilganda albom rangida avtomatik yuklanadi.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
