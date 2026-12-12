import { useEffect, useRef, useState } from "react";
import type { CursorPoint } from "../types";
import { isTauri, listenEvent } from "../lib/tauri";

interface AntikEyesProps {
  tone?: "idle" | "working" | "done_blue" | "done_green" | "prayer";
  size?: "sm" | "md";
  /** Triggers adorable `^ ^` smiling eyes (e.g. greeting or task completion) */
  happy?: boolean;
}

/**
 * Zero-rerender playful glowing twin eyes for Antik Mascot:
 * - Natural randomized single & occasional double blinks
 * - Periodically glances toward the user's cursor (direct DOM transform — 0 React re-renders!)
 * - Morphs into cute `^ ^` smiling eyes on happy moments or periodic friendly hello!
 */
export function AntikEyes({ tone = "idle", size = "md", happy = false }: AntikEyesProps) {
  const groupRef = useRef<HTMLDivElement | null>(null);
  const leftEyeRef = useRef<HTMLSpanElement | null>(null);
  const rightEyeRef = useRef<HTMLSpanElement | null>(null);

  const [ambientSmile, setAmbientSmile] = useState(false);

  const cursorRef = useRef({ nx: 0, ny: 0.2 });
  const glancingRef = useRef(false);
  const blinkingRef = useRef(false);
  const lastQuickGlanceRef = useRef(0);

  const isSmiling = happy || ambientSmile || tone === "done_green";
  const maxX = size === "md" ? 5.5 : 3.0;
  const maxY = size === "md" ? 2.4 : 1.4;

  // Occasional friendly `^ ^` smile greeting every ~18-28s when idle
  useEffect(() => {
    if (size === "sm") return;
    let schedId: number | null = null;
    let endId: number | null = null;

    const scheduleSmile = () => {
      schedId = window.setTimeout(() => {
        setAmbientSmile(true);
        endId = window.setTimeout(() => {
          setAmbientSmile(false);
          scheduleSmile();
        }, 1600);
      }, 16000 + Math.random() * 14000);
    };
    scheduleSmile();

    return () => {
      if (schedId) window.clearTimeout(schedId);
      if (endId) window.clearTimeout(endId);
    };
  }, [size]);

  useEffect(() => {
    const applyTransforms = () => {
      const group = groupRef.current;
      const left = leftEyeRef.current;
      const right = rightEyeRef.current;
      if (!group) return;

      const { nx, ny } = cursorRef.current;
      const glancing = glancingRef.current;
      const blinking = blinkingRef.current;

      const ox = glancing ? nx * maxX : 0;
      const oy = glancing ? (ny - 0.15) * maxY : 0;
      group.style.transform = `translate3d(${ox.toFixed(2)}px, ${oy.toFixed(2)}px, 0)`;

      if (left && right) {
        const scaleY = blinking ? 0.12 : 1;
        const lx = glancing ? 1 + (nx < 0 ? 0.08 : -0.05) : 1;
        const rx = glancing ? 1 + (nx > 0 ? 0.08 : -0.05) : 1;
        left.style.transform = `scale(${lx}, ${scaleY})`;
        right.style.transform = `scale(${rx}, ${scaleY})`;
      }
    };

    let quickTimeout: number | null = null;

    const handleCursor = (nx: number, ny: number) => {
      const prev = cursorRef.current;
      const delta = Math.hypot(nx - prev.nx, ny - prev.ny);
      cursorRef.current = { nx, ny };

      const now = Date.now();
      const nearNotch = ny < 0.16 && Math.abs(nx) < 0.45;
      const suddenMove = delta > 0.2 && now - lastQuickGlanceRef.current > 2000;

      if (nearNotch || suddenMove) {
        lastQuickGlanceRef.current = now;
        glancingRef.current = true;
        if (quickTimeout) window.clearTimeout(quickTimeout);
        quickTimeout = window.setTimeout(() => {
          glancingRef.current = false;
          applyTransforms();
        }, nearNotch ? 1900 : 1500);
      }

      if (glancingRef.current) {
        applyTransforms();
      }
    };

    let unlistenTauri: (() => void) | null = null;
    const onMouseMove = (e: MouseEvent) => {
      const sw = Math.max(1, window.innerWidth);
      const sh = Math.max(1, window.innerHeight);
      handleCursor(
        Math.max(-1, Math.min(1, (e.clientX / sw) * 2 - 1)),
        Math.max(0, Math.min(1, e.clientY / sh))
      );
    };

    if (isTauri()) {
      listenEvent<CursorPoint>("cursor-pos", (pt) => {
        if (pt) handleCursor(pt.nx, pt.ny);
      }).then((fn) => {
        unlistenTauri = fn;
      });
    } else {
      window.addEventListener("mousemove", onMouseMove, { passive: true });
    }

    let glanceSched: number | null = null;
    let glanceEnd: number | null = null;
    const scheduleGlance = () => {
      glanceSched = window.setTimeout(() => {
        glancingRef.current = true;
        applyTransforms();
        glanceEnd = window.setTimeout(() => {
          glancingRef.current = false;
          applyTransforms();
          scheduleGlance();
        }, 1500 + Math.random() * 1300);
      }, 3600 + Math.random() * 4200);
    };
    scheduleGlance();

    let blinkSched: number | null = null;
    let b1: number | null = null;
    let b2: number | null = null;
    let b3: number | null = null;
    const scheduleBlink = () => {
      blinkSched = window.setTimeout(() => {
        blinkingRef.current = true;
        applyTransforms();
        const isDouble = Math.random() < 0.22;
        b1 = window.setTimeout(() => {
          blinkingRef.current = false;
          applyTransforms();
          if (isDouble) {
            b2 = window.setTimeout(() => {
              blinkingRef.current = true;
              applyTransforms();
              b3 = window.setTimeout(() => {
                blinkingRef.current = false;
                applyTransforms();
                scheduleBlink();
              }, 110);
            }, 120);
          } else {
            scheduleBlink();
          }
        }, 120);
      }, 2800 + Math.random() * 3600);
    };
    scheduleBlink();

    return () => {
      unlistenTauri?.();
      window.removeEventListener("mousemove", onMouseMove);
      if (quickTimeout) window.clearTimeout(quickTimeout);
      if (glanceSched) window.clearTimeout(glanceSched);
      if (glanceEnd) window.clearTimeout(glanceEnd);
      if (blinkSched) window.clearTimeout(blinkSched);
      if (b1) window.clearTimeout(b1);
      if (b2) window.clearTimeout(b2);
      if (b3) window.clearTimeout(b3);
    };
  }, [maxX, maxY]);

  const hexColor =
    tone === "prayer"
      ? "#6ee7b7"
      : tone === "working"
        ? "#67e8f9"
        : tone === "done_blue"
          ? "#5eead4"
          : tone === "done_green"
            ? "#86efac"
            : "#dffef7";

  const colorClass =
    tone === "prayer"
      ? "bg-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.9)]"
      : tone === "working"
        ? "bg-cyan-300 shadow-[0_0_9px_rgba(34,211,238,0.9)]"
        : tone === "done_blue"
          ? "bg-teal-300 shadow-[0_0_9px_rgba(45,212,191,0.9)]"
          : tone === "done_green"
            ? "bg-emerald-300 shadow-[0_0_8px_rgba(74,222,128,0.9)]"
            : "bg-[#dffef7] shadow-[0_0_8px_rgba(153,246,228,0.75)]";

  const dims = size === "md" ? "h-[9.5px] w-[7px]" : "h-[6.5px] w-[5px]";
  const gap = size === "md" ? "gap-2.5" : "gap-1";
  const arcW = size === "md" ? 10 : 7;
  const arcH = size === "md" ? 7 : 5;

  return (
    <div
      ref={groupRef}
      className={`flex items-center will-change-transform ${gap}`}
      style={{
        transition: "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      {isSmiling ? (
        <>
          <svg
            width={arcW}
            height={arcH}
            viewBox="0 0 12 8"
            fill="none"
            style={{ filter: `drop-shadow(0 0 5px ${hexColor})` }}
          >
            <path
              d="M1.5 6.5C3 2.2 9 2.2 10.5 6.5"
              stroke={hexColor}
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          </svg>
          <svg
            width={arcW}
            height={arcH}
            viewBox="0 0 12 8"
            fill="none"
            style={{ filter: `drop-shadow(0 0 5px ${hexColor})` }}
          >
            <path
              d="M1.5 6.5C3 2.2 9 2.2 10.5 6.5"
              stroke={hexColor}
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          </svg>
        </>
      ) : (
        <>
          <span
            ref={leftEyeRef}
            className={`block rounded-full transition-colors duration-300 ${dims} ${colorClass}`}
            style={{ transition: "transform 110ms ease-out" }}
          />
          <span
            ref={rightEyeRef}
            className={`block rounded-full transition-colors duration-300 ${dims} ${colorClass}`}
            style={{ transition: "transform 110ms ease-out" }}
          />
        </>
      )}
    </div>
  );
}
