import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LyricLine, MediaState } from "../types";
import { getMediaState, isTauri, mediaControl } from "../lib/tauri";
import { fetchSyncedLyrics } from "../lib/lyricsApi";
import { DEFAULT_ACCENT, extractAlbumAccent, type AlbumAccent } from "../lib/albumColor";

const EMPTY_MEDIA: MediaState = {
  hasSession: false,
  isPlaying: false,
  title: "",
  artist: "",
  album: "",
  positionSecs: 0,
  durationSecs: 0,
  thumbnail: null,
  sourceApp: "",
};

const DEMO_MEDIA: MediaState = {
  hasSession: true,
  isPlaying: false,
  title: "Oltin Soat",
  artist: "Nova Lane",
  album: "Tungi Sokinlik",
  positionSecs: 34,
  durationSecs: 218,
  thumbnail: null,
  sourceApp: "Spotify",
};

const DEMO_LYRICS: LyricLine[] = [
  { timeSecs: 0, text: "Tungi osmon ostida sokin kod oqimi..." },
  { timeSecs: 32, text: "Yulduzlar nuri ekranda yumshoq porlar" },
  { timeSecs: 38, text: "Har bir satrda yangi g‘oya uyg‘onar" },
  { timeSecs: 45, text: "Oltin soat boshlanar, jimjitlikda ilhom" },
  { timeSecs: 54, text: "Antik orolchada jonli ritm davom etar" },
];

export function useMedia() {
  const [media, setMedia] = useState<MediaState>(() => (isTauri() ? EMPTY_MEDIA : DEMO_MEDIA));
  const [lyrics, setLyrics] = useState<LyricLine[]>(() => (isTauri() ? [] : DEMO_LYRICS));
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [albumAccent, setAlbumAccent] = useState<AlbumAccent>(DEFAULT_ACCENT);
  const lastTrackKeyRef = useRef("");
  const lastRawPosRef = useRef<number>(-1);

  // Poll Windows SMTC when running inside Tauri
  useEffect(() => {
    if (!isTauri()) return;
    let active = true;

    const poll = async () => {
      const next = await getMediaState();
      if (!active || !next) return;

      setMedia((prev) => {
        const sameTrack =
          prev.title === next.title &&
          prev.artist === next.artist &&
          prev.durationSecs === next.durationSecs;

        // If SMTC returned an unchanged raw position while playing, preserve our smooth 1s local tick
        // unless SMTC jumped (user seeked) or track changed
        let resolvedPos = next.positionSecs;
        if (
          sameTrack &&
          next.isPlaying &&
          next.positionSecs === lastRawPosRef.current &&
          prev.positionSecs > next.positionSecs
        ) {
          resolvedPos =
            next.durationSecs > 0
              ? Math.min(next.durationSecs, prev.positionSecs)
              : prev.positionSecs;
        }
        lastRawPosRef.current = next.positionSecs;

        return {
          ...next,
          positionSecs: resolvedPos,
        };
      });
    };

    poll();
    const id = window.setInterval(poll, 1400);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  // Smooth 1-second playback clock tick for both Tauri (between SMTC updates) and Browser preview
  useEffect(() => {
    if (!media.isPlaying || !media.hasSession) return;
    const id = window.setInterval(() => {
      setMedia((prev) => {
        if (!prev.isPlaying) return prev;
        const nextPos = prev.positionSecs + 1;
        return {
          ...prev,
          positionSecs:
            prev.durationSecs > 0 ? Math.min(prev.durationSecs, nextPos) : nextPos,
        };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [media.isPlaying, media.hasSession]);

  // Fetch synced lyrics whenever track changes
  useEffect(() => {
    if (!isTauri()) return;
    if (!media.hasSession || !media.title) {
      setLyrics([]);
      lastTrackKeyRef.current = "";
      return;
    }
    const key = `${media.title}::${media.artist}`;
    if (key === lastTrackKeyRef.current) return;
    lastTrackKeyRef.current = key;

    let cancelled = false;
    setLyricsLoading(true);
    fetchSyncedLyrics(media.title, media.artist)
      .then((lines) => {
        if (!cancelled) setLyrics(lines);
      })
      .finally(() => {
        if (!cancelled) setLyricsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [media.hasSession, media.title, media.artist]);

  // Extract dominant color from album art whenever track/cover changes
  useEffect(() => {
    let cancelled = false;
    extractAlbumAccent(media.thumbnail, media.title || media.artist).then((accent) => {
      if (!cancelled) setAlbumAccent(accent);
    });
    return () => {
      cancelled = true;
    };
  }, [media.thumbnail, media.title, media.artist]);

  const activeLyricIndex = useMemo(() => {
    if (lyrics.length === 0) return -1;
    let idx = 0;
    for (let i = 0; i < lyrics.length; i++) {
      if (lyrics[i].timeSecs <= media.positionSecs + 0.5) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [lyrics, media.positionSecs]);

  const activeLyricText =
    activeLyricIndex >= 0 && lyrics[activeLyricIndex] ? lyrics[activeLyricIndex].text : "";

  const togglePlay = useCallback(async () => {
    if (isTauri()) {
      await mediaControl("toggle");
      const next = await getMediaState();
      if (next) {
        lastRawPosRef.current = next.positionSecs;
        setMedia(next);
      }
    } else {
      setMedia((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
    }
  }, []);

  const nextTrack = useCallback(async () => {
    if (isTauri()) {
      await mediaControl("next");
      lastRawPosRef.current = -1;
    } else {
      setMedia((prev) => ({ ...prev, positionSecs: 0 }));
    }
  }, []);

  const prevTrack = useCallback(async () => {
    if (isTauri()) {
      await mediaControl("prev");
      lastRawPosRef.current = -1;
    } else {
      setMedia((prev) => ({ ...prev, positionSecs: 0 }));
    }
  }, []);

  return {
    media,
    lyrics,
    lyricsLoading,
    activeLyricIndex,
    activeLyricText,
    albumAccent,
    togglePlay,
    nextTrack,
    prevTrack,
  };
}
