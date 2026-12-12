export interface AlbumAccent {
  r: number;
  g: number;
  b: number;
  rgb: string;
  bgGradient: string;
  borderColor: string;
  barColor: string;
  softText: string;
}

const DEFAULT_ACCENT = makeAccent(244, 63, 94);

const accentCache = new Map<string, AlbumAccent>();

function makeAccent(r: number, g: number, b: number): AlbumAccent {
  // Ensure vibrant enough to glow nicely on dark obsidian
  const maxC = Math.max(r, g, b, 1);
  const boost = maxC < 140 ? 150 / maxC : 1;
  const br = Math.min(255, Math.round(r * boost));
  const bg = Math.min(255, Math.round(g * boost));
  const bb = Math.min(255, Math.round(b * boost));
  const lr = Math.min(255, Math.round(br + (255 - br) * 0.45));
  const lg = Math.min(255, Math.round(bg + (255 - bg) * 0.45));
  const lb = Math.min(255, Math.round(bb + (255 - bb) * 0.45));

  return {
    r: br,
    g: bg,
    b: bb,
    rgb: `rgb(${br}, ${bg}, ${bb})`,
    bgGradient: `radial-gradient(ellipse 100% 95% at 22% 50%, rgba(${br}, ${bg}, ${bb}, 0.52), rgba(${br}, ${bg}, ${bb}, 0.16) 56%, rgba(8, 10, 16, 0.96) 100%)`,
    borderColor: `rgba(${lr}, ${lg}, ${lb}, 0.36)`,
    barColor: `rgb(${lr}, ${lg}, ${lb})`,
    softText: `rgb(${lr}, ${lg}, ${lb})`,
  };
}

function deterministicAccentFromTitle(title: string): AlbumAccent {
  if (!title.trim()) return DEFAULT_ACCENT;
  const palette: [number, number, number][] = [
    [56, 189, 248],  // Sapphire Blue (like Blue Hours)
    [245, 158, 11],  // Golden Amber (like Sunday Lemon)
    [244, 63, 94],   // Crimson Rose
    [139, 92, 246],  // Orbital Violet
    [20, 184, 166],  // Samarkand Teal
    [236, 72, 153],  // Magenta Pink
  ];
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) | 0;
  }
  const [r, g, b] = palette[Math.abs(hash) % palette.length];
  return makeAccent(r, g, b);
}

/**
 * Extracts the most vibrant dominant color from an album cover image data URI.
 * Falls back smoothly to a rich track-keyed accent when no cover image is available.
 */
export async function extractAlbumAccent(
  thumbnail: string | null,
  fallbackKey: string
): Promise<AlbumAccent> {
  if (!thumbnail) {
    return deterministicAccentFromTitle(fallbackKey);
  }
  const cacheKey = thumbnail.slice(0, 96) + thumbnail.length;
  const cached = accentCache.get(cacheKey);
  if (cached) return cached;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const size = 24;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(deterministicAccentFromTitle(fallbackKey));
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        let bestScore = -1;
        let bestR = 244;
        let bestG = 63;
        let bestB = 94;
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let count = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const sat = max === 0 ? 0 : (max - min) / max;
          const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

          if (luma > 0.12 && luma < 0.9) {
            sumR += r;
            sumG += g;
            sumB += b;
            count++;
          }

          // Prefer rich mid-bright saturated colors
          const score = sat * 1.4 + (1 - Math.abs(luma - 0.55)) * 0.6;
          if (sat > 0.25 && luma > 0.16 && luma < 0.86 && score > bestScore) {
            bestScore = score;
            bestR = r;
            bestG = g;
            bestB = b;
          }
        }

        const accent =
          bestScore > 0
            ? makeAccent(bestR, bestG, bestB)
            : count > 0
              ? makeAccent(sumR / count, sumG / count, sumB / count)
              : deterministicAccentFromTitle(fallbackKey);

        accentCache.set(cacheKey, accent);
        resolve(accent);
      } catch {
        resolve(deterministicAccentFromTitle(fallbackKey));
      }
    };
    img.onerror = () => resolve(deterministicAccentFromTitle(fallbackKey));
    img.src = thumbnail;
  });
}

export { DEFAULT_ACCENT };
