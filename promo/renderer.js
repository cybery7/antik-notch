/**
 * Antik v1.3.1 — 1080x1920 60fps Vertical Reels / TikTok / Shorts Promo Renderer
 * Pure Canvas2D — zero external dependencies, pixel-crisp typography, smooth spring animations.
 */
window.AntikPromoRenderer = class AntikPromoRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.W = 1080;
    this.H = 1920;
    this.DESKTOP_Y = 560;
    this.DURATION = 25.0;

    this.logoImg = new Image();
    this.logoLoaded = false;
    if (window.ANTIK_LOGO_DATA_URI) {
      this.logoImg.onload = () => {
        this.logoLoaded = true;
      };
      this.logoImg.src = window.ANTIK_LOGO_DATA_URI;
    }

    // Kinetic Uzbek storyboard captions (TwoCode cinema style)
    this.scenes = [
      {
        start: 0.0,
        end: 3.0,
        title: "Antik.",
        sub: "Windows uchun O‘zbekcha Dynamic Island.",
        accent: "#22d3ee",
      },
      {
        start: 3.0,
        end: 6.4,
        title: "Sichqoncha kelishi bilan.",
        sub: "O‘zi silliq ochiladi. Ko‘zchalari sizga qaraydi.",
        accent: "#38bdf8",
      },
      {
        start: 6.4,
        end: 11.1,
        title: "Antigravity jonli ishlaydi.",
        sub: "Fayl diff, terminal va 4 bosqich — ko‘z oldingizda.",
        accent: "#a78bfa",
      },
      {
        start: 11.1,
        end: 14.7,
        title: "Tayyor — firuza yonadi.",
        sub: "Qaraganingizda yashilga o‘tadi.",
        accent: "#2dd4bf",
      },
      {
        start: 14.7,
        end: 18.1,
        title: "Namoz vaqtlarini eslatadi.",
        sub: "O‘zbekistonning 13 shahri uchun aniq jadval.",
        accent: "#34d399",
      },
      {
        start: 18.1,
        end: 21.6,
        title: "Musiqa, Fokus va Vazifalar.",
        sub: "G‘ildirak bilan barcha bo‘limlar bir qo‘lda.",
        accent: "#fbbf24",
      },
      {
        start: 21.6,
        end: 25.0,
        title: "Antik v1.3.1",
        sub: "Bepul · 2.8 MB · github.com/Aliakbar4k/antik-notch",
        accent: "#22d3ee",
      },
    ];
  }

  easeOutExpo(x) {
    const t = Math.max(0, Math.min(1, x));
    return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
  }

  easeInOutCubic(x) {
    const t = Math.max(0, Math.min(1, x));
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  lerp(a, b, t) {
    return a + (b - a) * Math.max(0, Math.min(1, t));
  }

  roundRectPath(ctx, x, y, w, h, r) {
    const radii = typeof r === "number" ? [r, r, r, r] : r;
    const [tl, tr, br, bl] = radii;
    ctx.beginPath();
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
    ctx.lineTo(x + w, y + h - br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    ctx.lineTo(x + bl, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
    ctx.lineTo(x, y + tl);
    ctx.quadraticCurveTo(x, y, x + tl, y);
    ctx.closePath();
  }

  getCursor(t) {
    // Keyframes: [time, x, y, clickPulse]
    const kf = [
      [0.0, 780, 1280],
      [1.2, 320, 1180],
      [2.2, 680, 960],
      [2.9, 540, 588], // Hover onto collapsed Notch -> auto-opens!
      [4.4, 540, 620],
      [6.4, 340, 735], // Hover over Antigravity card
      [8.2, 340, 735], // Clicks Antigravity card at 8.35!
      [10.8, 340, 735],
      [11.4, 340, 735], // Back on Home (Done Teal)
      [12.75, 340, 735], // Clicks Done Teal -> turns Emerald Green!
      [14.7, 540, 760], // Scroll to Namoz
      [18.1, 540, 760], // Scroll to Music
      [19.35, 540, 760], // Scroll to Focus
      [20.5, 540, 760], // Scroll to Todo
      [21.4, 830, 1240], // Cursor moves away -> island auto-closes!
      [25.0, 860, 1320],
    ];
    let x = kf[0][1];
    let y = kf[0][2];
    for (let i = 0; i < kf.length - 1; i++) {
      const [t0, x0, y0] = kf[i];
      const [t1, x1, y1] = kf[i + 1];
      if (t >= t0 && t <= t1) {
        const p = this.easeInOutCubic((t - t0) / Math.max(0.001, t1 - t0));
        x = this.lerp(x0, x1, p);
        y = this.lerp(y0, y1, p);
        break;
      }
    }
    const clicks = [8.35, 12.75];
    let clickRip = 0;
    for (const ct of clicks) {
      if (t >= ct && t <= ct + 0.42) clickRip = (t - ct) / 0.42;
    }
    return { x, y, clickRip };
  }

  render(t) {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, this.W, this.H);

    // 1. Top Cinema Caption Stage (0..560)
    this.drawCaptionStage(ctx, t);

    // 2. Windows 11 Desktop Stage (560..1920)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, this.DESKTOP_Y, this.W, this.H - this.DESKTOP_Y);
    ctx.clip();

    this.drawWallpaper(ctx, t);
    this.drawWindowsTaskbar(ctx, t);

    // Compute Island expansion progress (opens smoothly at t=2.95, closes smoothly at t=21.6)
    let expandP = 0;
    if (t >= 2.95 && t < 21.6) {
      expandP = this.easeOutExpo((t - 2.95) / 0.46);
    } else if (t >= 21.6) {
      expandP = 1 - this.easeInOutCubic((t - 21.6) / 0.34);
    }

    // Active tab & agent state across storyboard
    const state = this.computeStoryState(t);
    const cursor = this.getCursor(t);

    // Draw Antik Dynamic Island anchored cleanly to top edge of desktop!
    this.drawAntikIsland(ctx, t, expandP, state, cursor);

    // Scroll Wheel Indicator pill during scroll scenes
    if (t >= 14.55 && t <= 21.35) {
      this.drawScrollHint(ctx, t);
    }

    // Outro Hero Logo + Download CTA (21.9..25.0)
    if (t >= 21.85) {
      this.drawOutroHero(ctx, t);
    }

    // Animated Cursor (fade out during outro)
    if (t < 22.4) {
      const alpha = t > 21.8 ? 1 - (t - 21.8) / 0.6 : 1;
      this.drawCursor(ctx, cursor.x, cursor.y, cursor.clickRip, alpha);
    }

    ctx.restore();

    // Subtle crisp top-monitor bevel separator line
    const sepGrad = ctx.createLinearGradient(0, this.DESKTOP_Y, this.W, this.DESKTOP_Y);
    sepGrad.addColorStop(0, "rgba(255,255,255,0.04)");
    sepGrad.addColorStop(0.5, "rgba(34,211,238,0.35)");
    sepGrad.addColorStop(1, "rgba(255,255,255,0.04)");
    ctx.fillStyle = sepGrad;
    ctx.fillRect(0, this.DESKTOP_Y - 1, this.W, 2);

    ctx.restore();
  }

  computeStoryState(t) {
    let tab = "home";
    let agentStatus = "idle";
    let agentPhase = "idle";
    let stepIndex = 0;
    let elapsed = 0;
    let showPrayerAlert = false;

    if (t >= 6.4 && t < 11.1) {
      agentStatus = "working";
      elapsed = Math.floor(t - 6.0);
      if (t < 8.35) {
        tab = "home";
        agentPhase = "reading";
        stepIndex = 0;
      } else if (t < 9.85) {
        tab = "antigravity";
        agentPhase = "editing";
        stepIndex = 1;
      } else {
        tab = "antigravity";
        agentPhase = "testing";
        stepIndex = 2;
      }
    } else if (t >= 11.1 && t < 12.75) {
      tab = "home";
      agentStatus = "done_unread";
      agentPhase = "done";
      stepIndex = 3;
      elapsed = 5;
    } else if (t >= 12.75 && t < 14.7) {
      tab = "antigravity";
      agentStatus = "done_viewed";
      agentPhase = "done";
      stepIndex = 3;
      elapsed = 5;
    } else if (t >= 14.7 && t < 18.1) {
      tab = "prayer";
      agentStatus = "idle";
      showPrayerAlert = t >= 15.2 && t <= 17.8;
    } else if (t >= 18.1 && t < 19.35) {
      tab = "music";
    } else if (t >= 19.35 && t < 20.5) {
      tab = "focus";
    } else if (t >= 20.5 && t < 21.8) {
      tab = "todo";
    }

    return {
      tab,
      agentStatus,
      agentPhase,
      stepIndex,
      elapsed,
      showPrayerAlert,
      musicPlaying: t >= 4.2,
      focusRunning: t >= 19.55,
      focusSecs: t >= 19.55 ? Math.max(0, 1500 - Math.floor(t - 19.55)) : 1500,
    };
  }

  drawCaptionStage(ctx, t) {
    // Rich dark studio backdrop
    ctx.fillStyle = "#0a0b10";
    ctx.fillRect(0, 0, this.W, this.DESKTOP_Y);

    const active =
      this.scenes.find((s) => t >= s.start && t < s.end) || this.scenes[this.scenes.length - 1];
    const localT = t - active.start;
    const dur = active.end - active.start;

    const fadeIn = this.easeOutExpo(Math.min(1, localT / 0.42));
    const fadeOut = localT > dur - 0.28 ? Math.max(0, (dur - localT) / 0.28) : 1;
    const alpha = fadeIn * fadeOut;
    const yShift = (1 - fadeIn) * 28;

    // Subtle colored top studio backlight matching active scene
    const glow = ctx.createRadialGradient(540, 520, 40, 540, 480, 520);
    glow.addColorStop(0, active.accent + "2a");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, this.W, this.DESKTOP_Y);

    // Small brand pill above title
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.font = "600 22px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = active.accent;
    ctx.fillText("ANTIK · WINDOWS DYNAMIC ISLAND", 540, 198 + yShift * 0.5);

    // Main bold kinetic title
    ctx.globalAlpha = alpha;
    ctx.font = "800 68px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(active.title, 540, 296 + yShift);

    // Subtitle
    ctx.globalAlpha = alpha * 0.7;
    ctx.font = "500 32px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText(active.sub, 540, 366 + yShift * 1.15);
    ctx.restore();
  }

  drawWallpaper(ctx, t) {
    // Deep Samarkand Midnight Sapphire gradient
    const bg = ctx.createLinearGradient(0, this.DESKTOP_Y, 0, this.H);
    bg.addColorStop(0, "#050b18");
    bg.addColorStop(0.45, "#0a1c3a");
    bg.addColorStop(1, "#040a16");
    ctx.fillStyle = bg;
    ctx.fillRect(0, this.DESKTOP_Y, this.W, this.H - this.DESKTOP_Y);

    // Sculpted glowing Windows 11-inspired glass bloom petals (slow breathing motion)
    const cx = 540;
    const cy = 1400;
    const breathe = Math.sin(t * 0.55) * 0.03;

    const petals = [
      { angle: -1.15, rx: 430, ry: 170, c1: "#0284c7", c2: "#0f172a", a: 0.45 },
      { angle: -0.58, rx: 470, ry: 185, c1: "#06b6d4", c2: "#1e1b4b", a: 0.52 },
      { angle: 0.0, rx: 500, ry: 195, c1: "#3b82f6", c2: "#0c4a6e", a: 0.6 },
      { angle: 0.58, rx: 470, ry: 185, c1: "#6366f1", c2: "#0f172a", a: 0.52 },
      { angle: 1.15, rx: 430, ry: 170, c1: "#0ea5e9", c2: "#082f49", a: 0.45 },
    ];

    for (const p of petals) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(p.angle + breathe);
      const grad = ctx.createLinearGradient(0, -p.rx, 0, 80);
      grad.addColorStop(0, p.c1);
      grad.addColorStop(1, p.c2);
      ctx.globalAlpha = p.a;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, -p.rx * 0.45, p.ry, p.rx * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(186,230,253,0.16)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  drawWindowsTaskbar(ctx, t) {
    const ty = this.H - 76;
    ctx.fillStyle = "rgba(10, 14, 24, 0.86)";
    ctx.fillRect(0, ty, this.W, 76);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(0, ty, this.W, 1.5);

    // Centered minimal taskbar icons
    const icons = ["#38bdf8", "#a78bfa", "#34d399", "#fbbf24", "#f43f5e", "#22d3ee"];
    const startX = 540 - (icons.length * 56) / 2 + 12;
    icons.forEach((col, i) => {
      this.roundRectPath(ctx, startX + i * 56, ty + 20, 34, 34, 9);
      ctx.fillStyle = col + "30";
      ctx.fill();
      ctx.strokeStyle = col + "90";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // Right clock & battery
    ctx.font = "600 18px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillText("21:52", this.W - 28, ty + 35);
    ctx.font = "500 14px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillText("08.12.2026", this.W - 28, ty + 57);
  }

  drawAntikIsland(ctx, t, expandP, state, cursor) {
    // Scale 1.48x so the 652px island fills ~965px of our 1080px phone frame cleanly!
    const S = 1.48;
    const colW = 242 * S;
    const colH = 38 * S;
    const expW = 652 * S;
    const expH = (state.showPrayerAlert ? 260 : 222) * S;

    const curW = this.lerp(colW, expW, expandP);
    const curH = this.lerp(colH, expH, expandP);
    const curR = this.lerp(22 * S, 28 * S, expandP);

    const x = (this.W - curW) / 2;
    const y = this.DESKTOP_Y;

    ctx.save();

    // Main Obsidian Shell
    this.roundRectPath(ctx, x, y, curW, curH, [0, 0, curR, curR]);
    const surf = ctx.createLinearGradient(x, y, x, y + curH);
    surf.addColorStop(0, "#0b101b");
    surf.addColorStop(1, "#05070c");
    ctx.fillStyle = surf;
    ctx.fill();

    // Accent border matching live state
    let borderCol = "rgba(255,255,255,0.14)";
    if (state.agentStatus === "working") borderCol = "rgba(34,211,238,0.5)";
    else if (state.agentStatus === "done_unread") borderCol = "rgba(45,212,191,0.55)";
    else if (state.agentStatus === "done_viewed") borderCol = "rgba(52,211,153,0.55)";
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Clip contents inside morphing shell
    ctx.clip();

    // A) Collapsed Notch Content (fades out as expandP rises)
    if (expandP < 0.75) {
      const pillAlpha = Math.max(0, 1 - expandP * 2.4);
      ctx.save();
      ctx.globalAlpha = pillAlpha;
      this.drawCollapsedPill(ctx, x, y, curW, colH, t, state, cursor, S);
      ctx.restore();
    }

    // B) Expanded Island Content (centered cleanly inside morphing shell!)
    if (expandP > 0.15) {
      const contentAlpha = Math.max(0, Math.min(1, (expandP - 0.18) / 0.52));
      const ex = (this.W - expW) / 2;
      ctx.save();
      ctx.globalAlpha = contentAlpha;
      ctx.translate(ex, y + (1 - contentAlpha) * -10);
      ctx.scale(S, S);
      this.drawExpandedContent(ctx, t, state, cursor);
      ctx.restore();
    }

    ctx.restore();
  }

  drawEyes(ctx, cx, cy, size, t, cursor, tone) {
    // Organic glancing toward cursor + playful blinks!
    const nx = Math.max(-1, Math.min(1, (cursor.x - 540) / 480));
    const ny = Math.max(0, Math.min(1, (cursor.y - this.DESKTOP_Y) / 1000));
    const glancing =
      (t > 0.6 && t < 2.95) || (t > 22.0 && t < 23.0);
    const gx = glancing ? nx * (size === "md" ? 7 : 3.5) : 0;
    const gy = glancing ? (ny - 0.1) * (size === "md" ? 3 : 1.5) : 0;

    // Natural blinks (including cute double blink at t=23.2..23.7!)
    const blinkTimes = [1.45, 5.2, 10.2, 16.4, 22.7, 22.98];
    let scaleY = 1;
    for (const bt of blinkTimes) {
      const dt = Math.abs(t - bt);
      if (dt < 0.09) scaleY = 0.14 + (dt / 0.09) * 0.86;
    }

    const color =
      tone === "working"
        ? "#67e8f9"
        : tone === "done_unread"
          ? "#5eead4"
          : tone === "done_viewed"
            ? "#6ee7b7"
            : "#dffef7";

    const ew = size === "md" ? 10 : 5.5;
    const eh = (size === "md" ? 14 : 7.5) * scaleY;
    const gap = size === "md" ? 14 : 6;

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = size === "md" ? 14 : 7;
    ctx.fillStyle = color;

    this.roundRectPath(ctx, cx + gx - gap / 2 - ew, cy + gy - eh / 2, ew, eh, ew / 2);
    ctx.fill();
    this.roundRectPath(ctx, cx + gx + gap / 2, cy + gy - eh / 2, ew, eh, ew / 2);
    ctx.fill();
    ctx.restore();
  }

  drawBattery(ctx, x, y, percent, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Glossy capsule pill
    this.roundRectPath(ctx, 0, 0, 56, 18, 9);
    ctx.fillStyle = "rgba(16, 185, 129, 0.16)";
    ctx.fill();
    ctx.strokeStyle = "rgba(52, 211, 153, 0.38)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Battery body
    this.roundRectPath(ctx, 6, 4, 18, 10, 3);
    ctx.strokeStyle = "rgba(110, 231, 183, 0.75)";
    ctx.lineWidth = 1;
    ctx.stroke();

    const fw = Math.max(3, (14 * percent) / 100);
    const fg = ctx.createLinearGradient(8, 0, 22, 0);
    fg.addColorStop(0, "#34d399");
    fg.addColorStop(1, "#67e8f9");
    this.roundRectPath(ctx, 8, 6, fw, 6, 1.5);
    ctx.fillStyle = fg;
    ctx.fill();

    // Battery cap
    ctx.fillStyle = "rgba(110, 231, 183, 0.7)";
    ctx.fillRect(25, 7, 2, 4);

    // Text %
    ctx.font = "700 9.5px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = "#a7f3d0";
    ctx.fillText(`${percent}%`, 30, 12.5);

    ctx.restore();
  }

  drawCollapsedPill(ctx, x, y, w, h, t, state, cursor, S) {
    // Bottom hairline aurora rim
    const rim = ctx.createLinearGradient(x + 24, y + h, x + w - 24, y + h);
    rim.addColorStop(0, "transparent");
    rim.addColorStop(0.5, "rgba(34,211,238,0.65)");
    rim.addColorStop(1, "transparent");
    ctx.fillStyle = rim;
    ctx.fillRect(x + 24, y + h - 2.5, w - 48, 2.5);

    // Left ANTIK mark
    ctx.font = "700 14px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(165,243,252,0.55)";
    ctx.fillText("ANTIK", x + 24, y + h / 2 + 5);

    // Center glancing eyes
    this.drawEyes(ctx, x + w / 2, y + h / 2, "md", t, cursor, state.agentStatus);

    // Right glossy battery pill
    this.drawBattery(ctx, x + w - 96, y + h / 2 - 12, 94, 1.32);
  }

  drawExpandedContent(ctx, t, state, cursor) {
    // Top Status Bar (652 x 32)
    this.drawEyes(ctx, 22, 17, "sm", t, cursor, state.agentStatus);
    ctx.font = "700 11.5px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fillText("Antik", 36, 20.5);

    // Center Clock & Uzbek Date
    ctx.textAlign = "center";
    ctx.font = "700 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("21:52", 295, 20.5);
    ctx.font = "500 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.fillText("·  Sesh 8 Dek 2026", 358, 20.5);

    // Right Battery Pill
    this.drawBattery(ctx, 566, 8, 94, 1.0);

    // Top bar subtle divider
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fillRect(0, 32, 652, 1);

    let bodyY = 39;

    // Optional live Prayer Alert strip
    if (state.showPrayerAlert) {
      this.roundRectPath(ctx, 14, 38, 624, 30, 10);
      ctx.fillStyle = "rgba(20, 184, 166, 0.22)";
      ctx.fill();
      ctx.strokeStyle = "rgba(45, 212, 191, 0.45)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = "600 11px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = "#ccfbf1";
      ctx.fillText("🕌  Asr namoziga 10 daqiqa qoldi (15:13 · Toshkent)", 26, 57);
      bodyY = 75;
    }

    // Active View (652 x 146)
    ctx.save();
    ctx.translate(0, bodyY);
    if (state.tab === "home") this.drawHomeView(ctx, t, state);
    else if (state.tab === "antigravity") this.drawAntigravityView(ctx, t, state);
    else if (state.tab === "prayer") this.drawPrayerView(ctx);
    else if (state.tab === "music") this.drawMusicView(ctx, t);
    else if (state.tab === "focus") this.drawFocusView(ctx, state);
    else if (state.tab === "todo") this.drawTodoView(ctx);
    ctx.restore();

    // Bottom Flush Navigation Dock
    const dockY = bodyY + 148;
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(0, dockY, 652, 35);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fillRect(0, dockY, 652, 1);

    const tabs = [
      { id: "home", label: "Bosh" },
      { id: "antigravity", label: "Agent" },
      { id: "prayer", label: "Namoz" },
      { id: "music", label: "Musiqa" },
      { id: "focus", label: "Fokus" },
      { id: "shelf", label: "Javon" },
      { id: "todo", label: "Vazifa" },
      { id: "tools", label: "Vosita" },
      { id: "settings", label: "Sozlama" },
    ];

    const slotW = 620 / tabs.length;
    tabs.forEach((tb, idx) => {
      const tx = 16 + idx * slotW;
      const isActive = state.tab === tb.id;
      if (isActive) {
        this.roundRectPath(ctx, tx + 2, dockY + 6, slotW - 4, 23, 10);
        ctx.fillStyle = "rgba(34,211,238,0.18)";
        ctx.fill();
        ctx.strokeStyle = "rgba(34,211,238,0.38)";
        ctx.lineWidth = 1;
        ctx.stroke();

        // Signature top active bar
        ctx.fillStyle = "#67e8f9";
        ctx.fillRect(tx + slotW / 2 - 10, dockY, 20, 2);
      }

      ctx.font = `${isActive ? "700" : "500"} 10.5px 'Segoe UI', system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = isActive ? "#cffafe" : "rgba(255,255,255,0.45)";
      ctx.fillText(tb.label, tx + slotW / 2, dockY + 21);
    });
  }

  drawHomeView(ctx, t, state) {
    // LEFT HERO: Antigravity Orbital Card (x=14, w=258, h=140)
    this.roundRectPath(ctx, 14, 0, 258, 140, 16);
    const g = ctx.createRadialGradient(70, 150, 10, 140, 80, 220);
    if (state.agentStatus === "working") {
      g.addColorStop(0, "rgba(139,92,246,0.72)");
      g.addColorStop(0.55, "rgba(6,182,212,0.28)");
      g.addColorStop(1, "#0d1222");
    } else if (state.agentStatus === "done_unread") {
      g.addColorStop(0, "rgba(20,184,166,0.78)");
      g.addColorStop(0.55, "rgba(14,165,233,0.34)");
      g.addColorStop(1, "#091820");
    } else if (state.agentStatus === "done_viewed") {
      g.addColorStop(0, "rgba(16,185,129,0.72)");
      g.addColorStop(1, "#091914");
    } else {
      g.addColorStop(0, "rgba(59,130,246,0.35)");
      g.addColorStop(1, "#0c111d");
    }
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle =
      state.agentStatus === "working"
        ? "rgba(34,211,238,0.45)"
        : state.agentStatus === "done_unread"
          ? "rgba(45,212,191,0.55)"
          : "rgba(255,255,255,0.1)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Header
    ctx.textAlign = "left";
    ctx.font = "700 11.5px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("Antigravity", 28, 22);

    this.roundRectPath(ctx, 98, 10, 58, 16, 5);
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.fill();
    ctx.font = "600 9px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#a5f3fc";
    ctx.fillText("webshop", 107, 21);

    ctx.font = "500 10px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    const statusSub =
      state.agentStatus === "working"
        ? "O‘qimoqda..."
        : state.agentStatus === "done_unread"
          ? "Ko‘rishingizni kutmoqda"
          : "Agent tayyor";
    ctx.fillText(statusSub, 28, 37);

    // Spinning Orbital Emblem top-right
    const ox = 244;
    const oy = 28;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(t * (state.agentStatus === "working" ? 3.2 : 1.0));
    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.strokeStyle = state.agentStatus === "working" ? "#67e8f9" : "rgba(255,255,255,0.28)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0, -15, 3, 0, Math.PI * 2);
    ctx.fillStyle = "#67e8f9";
    ctx.fill();
    ctx.restore();

    // Big metric
    ctx.font = "800 28px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    const bigText =
      state.agentStatus === "working"
        ? `0:0${state.elapsed}`
        : state.agentStatus === "done_unread"
          ? "Tayyor"
          : "4 ta";
    ctx.fillText(bigText, 28, 96);

    ctx.font = "500 10.5px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.68)";
    ctx.fillText(
      state.agentStatus === "done_unread"
        ? "QQS hisobi tuzatildi · 48 test"
        : state.agentStatus === "working"
          ? "checkout.ts tahlil qilinmoqda"
          : "Bugungi bajarilgan ishlar",
      28,
      113
    );

    // 4-step segmented indicator
    for (let i = 0; i < 4; i++) {
      const filled = state.agentStatus !== "idle" && i <= state.stepIndex;
      this.roundRectPath(ctx, 28 + i * 58, 124, 52, 3.5, 2);
      ctx.fillStyle = filled
        ? state.agentStatus === "done_unread"
          ? "#5eead4"
          : "#67e8f9"
        : "rgba(255,255,255,0.16)";
      ctx.fill();
    }

    // RIGHT TOP: Namoz Ribbon (x=282, y=0, w=356, h=40)
    this.roundRectPath(ctx, 282, 0, 356, 40, 14);
    const pg = ctx.createLinearGradient(282, 0, 638, 40);
    pg.addColorStop(0, "#0b1a1b");
    pg.addColorStop(1, "rgba(20,184,166,0.28)");
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.strokeStyle = "rgba(45,212,191,0.32)";
    ctx.stroke();

    ctx.font = "700 11.5px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("🕌  Asr", 296, 24);
    ctx.fillStyle = "#5eead4";
    ctx.fillText("15:13", 346, 24);
    ctx.font = "500 10.5px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillText("· Toshkent", 386, 24);

    this.roundRectPath(ctx, 548, 10, 78, 20, 10);
    ctx.fillStyle = "rgba(45,212,191,0.2)";
    ctx.fill();
    ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#ccfbf1";
    ctx.fillText("18 daq qoldi", 587, 23.5);

    // RIGHT BOTTOM LEFT: Music Card (x=282, y=48, w=173, h=92)
    this.roundRectPath(ctx, 282, 48, 173, 92, 16);
    const mg = ctx.createRadialGradient(390, 130, 8, 360, 95, 130);
    mg.addColorStop(0, state.musicPlaying ? "rgba(244,63,94,0.52)" : "rgba(244,63,94,0.24)");
    mg.addColorStop(1, "#120f1c");
    ctx.fillStyle = mg;
    ctx.fill();
    ctx.strokeStyle = state.musicPlaying ? "rgba(251,113,133,0.42)" : "rgba(255,255,255,0.09)";
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = "600 10.5px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillText("🎵 Musiqa", 294, 67);

    // Live animated equalizer bars
    if (state.musicPlaying) {
      for (let b = 0; b < 4; b++) {
        const bh = 4 + Math.abs(Math.sin(t * 7 + b * 1.4)) * 10;
        ctx.fillStyle = b % 2 === 0 ? "#fda4af" : "#a5b4fc";
        ctx.fillRect(422 + b * 5, 72 - bh, 3, bh);
      }
    }

    ctx.font = "700 13.5px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("Oltin Soat", 294, 112);
    ctx.font = "500 10px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.fillText("Nova Lane", 294, 127);

    // White play/pause circle
    ctx.beginPath();
    ctx.arc(432, 118, 13, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.fillStyle = "#000000";
    if (state.musicPlaying) {
      ctx.fillRect(428, 113, 3, 10);
      ctx.fillRect(433, 113, 3, 10);
    } else {
      ctx.beginPath();
      ctx.moveTo(429, 113);
      ctx.lineTo(438, 118);
      ctx.lineTo(429, 123);
      ctx.fill();
    }

    // RIGHT BOTTOM RIGHT: Focus + Water Card (x=465, y=48, w=173, h=92)
    this.roundRectPath(ctx, 465, 48, 173, 92, 16);
    const fg = ctx.createRadialGradient(580, 128, 8, 550, 90, 130);
    fg.addColorStop(0, "rgba(245,158,11,0.42)");
    fg.addColorStop(1, "#14120e");
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.strokeStyle = "rgba(251,191,36,0.28)";
    ctx.stroke();

    ctx.font = "600 10.5px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#fde68a";
    ctx.fillText("Fokus", 478, 67);

    this.roundRectPath(ctx, 586, 55, 40, 16, 8);
    ctx.fillStyle = "rgba(56,189,248,0.2)";
    ctx.fill();
    ctx.font = "700 9px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#bae6fd";
    ctx.fillText("💧 5/8", 606, 66);

    ctx.textAlign = "left";
    ctx.font = "800 21px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("25:00", 478, 114);
    ctx.font = "500 10px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(254,243,199,0.65)";
    ctx.fillText("Tayyor · + Vaqt", 478, 129);

    ctx.beginPath();
    ctx.arc(614, 118, 13, 0, Math.PI * 2);
    ctx.fillStyle = "#fcd34d";
    ctx.fill();
    ctx.fillStyle = "#000000";
    ctx.beginPath();
    ctx.moveTo(611, 113);
    ctx.lineTo(620, 118);
    ctx.lineTo(611, 123);
    ctx.fill();
  }

  drawAntigravityView(ctx, t, state) {
    this.roundRectPath(ctx, 14, 0, 624, 140, 16);
    const g = ctx.createRadialGradient(130, 150, 20, 320, 70, 420);
    if (state.agentStatus === "done_viewed") {
      g.addColorStop(0, "rgba(16,185,129,0.62)");
      g.addColorStop(1, "#091813");
    } else {
      g.addColorStop(0, "rgba(139,92,246,0.58)");
      g.addColorStop(0.55, "rgba(6,182,212,0.28)");
      g.addColorStop(1, "#0b1120");
    }
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle =
      state.agentStatus === "done_viewed"
        ? "rgba(52,211,153,0.45)"
        : "rgba(34,211,238,0.38)";
    ctx.stroke();

    // Workspace & 4 Step Capsules
    ctx.textAlign = "left";
    ctx.font = "700 11.5px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("📁  webshop", 28, 23);

    const steps = ["1. O‘qish", "2. Tahrir", "3. Test", "4. Tayyor"];
    steps.forEach((st, i) => {
      const sx = 355 + i * 68;
      const isCur = i === state.stepIndex;
      const reached = i <= state.stepIndex;
      this.roundRectPath(ctx, sx, 9, 63, 18, 9);
      ctx.fillStyle = isCur
        ? state.agentStatus === "done_viewed"
          ? "rgba(52,211,153,0.3)"
          : "rgba(34,211,238,0.3)"
        : reached
          ? "rgba(255,255,255,0.12)"
          : "rgba(255,255,255,0.04)";
      ctx.fill();
      ctx.font = "600 9.5px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isCur ? "#ffffff" : reached ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.35)";
      ctx.fillText(st, sx + 31.5, 21.5);
    });

    // Left Orbital Timer Ring
    const rx = 74;
    const ry = 85;
    const r = 33;
    ctx.beginPath();
    ctx.arc(rx, ry, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 4.5;
    ctx.stroke();

    const pct = (state.stepIndex + 1) / 4;
    ctx.beginPath();
    ctx.arc(rx, ry, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    ctx.strokeStyle = state.agentStatus === "done_viewed" ? "#34d399" : "#22d3ee";
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "800 17px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(`0:0${state.elapsed}`, rx, ry + 4);
    ctx.font = "500 9px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.fillText("vaqt", rx, ry + 17);

    // Right Frosted Diff / Terminal / Done Inspector
    this.roundRectPath(ctx, 132, 42, 490, 84, 12);
    ctx.fillStyle = "rgba(0,0,0,0.52)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = "left";
    if (state.agentPhase === "editing") {
      ctx.font = "600 10px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fillText("O‘zgartirish kiritilmoqda · 2/4 qadam", 148, 60);

      ctx.fillStyle = "#a78bfa";
      ctx.fillRect(148, 70, 2.5, 44);
      ctx.font = "700 12px Consolas, monospace";
      ctx.fillStyle = "#ffffff";
      ctx.fillText("TS  checkout.ts", 160, 82);
      ctx.font = "500 11px Consolas, monospace";
      ctx.fillStyle = "#fda4af";
      ctx.fillText("- const total = 0", 160, 98);
      ctx.fillStyle = "#6ee7b7";
      ctx.fillText("+ const total = sum(items) * 1.12", 160, 113);
    } else if (state.agentPhase === "testing") {
      ctx.font = "600 10px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fillText("Testlar tekshirilmoqda · 3/4 qadam", 148, 60);

      ctx.fillStyle = "#22d3ee";
      ctx.fillRect(148, 72, 2.5, 38);
      ctx.font = "700 13px Consolas, monospace";
      ctx.fillStyle = "#ffffff";
      ctx.fillText("$ npm test", 162, 88);
      ctx.font = "500 11px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "#67e8f9";
      ctx.fillText("Ishlamoqda · 48 ta test tekshirilmoqda...", 162, 106);
    } else {
      ctx.font = "600 10px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "#6ee7b7";
      ctx.fillText("Tayyor · barcha qadamlar bajarildi", 148, 60);

      ctx.fillStyle = "#34d399";
      ctx.fillRect(148, 72, 2.5, 38);
      ctx.font = "600 12.5px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.fillText("✓  QQS hisobi to‘g‘rilandi. Barcha 48 ta test o‘tdi.", 162, 95);
    }
  }

  drawPrayerView(ctx) {
    this.roundRectPath(ctx, 14, 0, 624, 140, 16);
    const g = ctx.createLinearGradient(14, 0, 638, 140);
    g.addColorStop(0, "#0b1a1b");
    g.addColorStop(1, "rgba(16,185,129,0.28)");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(45,212,191,0.34)";
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = "700 12.5px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("🕌  Keyingi: Asr", 28, 25);

    this.roundRectPath(ctx, 134, 11, 80, 19, 9.5);
    ctx.fillStyle = "rgba(16,185,129,0.28)";
    ctx.fill();
    ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#a7f3d0";
    ctx.fillText("10 daq qoldi", 174, 24);

    ctx.textAlign = "right";
    ctx.font = "600 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#a7f3d0";
    ctx.fillText("📍 Toshkent · Hanafiy", 622, 24);

    const prayers = [
      ["Bomdod", "05:55", false],
      ["Quyosh", "07:34", false],
      ["Peshin", "12:14", false],
      ["Asr", "15:13", true],
      ["Shom", "16:54", false],
      ["Xufton", "18:27", false],
    ];

    prayers.forEach(([name, tm, isNext], i) => {
      const px = 26 + i * 100.5;
      this.roundRectPath(ctx, px, 48, 94, 78, 13);
      ctx.fillStyle = isNext ? "rgba(16,185,129,0.3)" : "rgba(0,0,0,0.4)";
      ctx.fill();
      ctx.strokeStyle = isNext ? "rgba(110,231,183,0.7)" : "rgba(255,255,255,0.08)";
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.font = "600 10.5px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = isNext ? "#a7f3d0" : "rgba(255,255,255,0.55)";
      ctx.fillText(name, px + 47, 74);

      ctx.font = "800 16px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(tm, px + 47, 102);
    });
  }

  drawMusicView(ctx, t) {
    this.roundRectPath(ctx, 14, 0, 624, 140, 16);
    const g = ctx.createRadialGradient(180, 130, 10, 320, 70, 380);
    g.addColorStop(0, "rgba(244,63,94,0.45)");
    g.addColorStop(1, "#120f1c");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(251,113,133,0.35)";
    ctx.stroke();

    // Left controls
    this.roundRectPath(ctx, 28, 16, 46, 46, 12);
    ctx.fillStyle = "rgba(244,63,94,0.28)";
    ctx.fill();
    ctx.textAlign = "center";
    ctx.font = "22px 'Segoe UI', sans-serif";
    ctx.fillText("🎵", 51, 47);

    ctx.textAlign = "left";
    ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("Oltin Soat", 86, 36);
    ctx.font = "500 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.fillText("Nova Lane · Spotify", 86, 54);

    // Progress bar
    const prog = 0.38 + ((t - 18.1) / 10) * 0.15;
    this.roundRectPath(ctx, 28, 82, 290, 5, 3);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fill();
    this.roundRectPath(ctx, 28, 82, 290 * prog, 5, 3);
    ctx.fillStyle = "#fda4af";
    ctx.fill();
    ctx.font = "600 9.5px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.fillText("01:24", 28, 102);
    ctx.textAlign = "right";
    ctx.fillText("03:38", 318, 102);

    // Right Synced Lyrics box
    this.roundRectPath(ctx, 340, 14, 282, 112, 12);
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = "600 10px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#fda4af";
    ctx.fillText("Qo‘shiq matni · Sinxron", 354, 34);

    ctx.font = "500 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.38)";
    ctx.fillText("Yulduzlar nuri ekranda porlar...", 354, 62);
    ctx.font = "700 13px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("Har bir satrda yangi g‘oya uyg‘onar", 354, 84);
    ctx.font = "500 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.38)";
    ctx.fillText("Oltin soat boshlanar sokinlikda", 354, 106);
  }

  drawFocusView(ctx, state) {
    this.roundRectPath(ctx, 14, 0, 624, 140, 16);
    const g = ctx.createRadialGradient(200, 140, 10, 320, 70, 380);
    g.addColorStop(0, "rgba(245,158,11,0.48)");
    g.addColorStop(1, "#14110c");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(251,191,36,0.38)";
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = "700 11.5px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#fde68a";
    ctx.fillText("Fokus taymeri", 28, 24);

    ["15d", "25d", "50d", "+ Vaqt"].forEach((lbl, i) => {
      const px = 178 + i * 48;
      const act = i === 1;
      this.roundRectPath(ctx, px, 10, 44, 18, 9);
      ctx.fillStyle = act ? "rgba(251,191,36,0.3)" : "rgba(255,255,255,0.08)";
      ctx.fill();
      ctx.textAlign = "center";
      ctx.font = "600 9.5px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = act ? "#ffffff" : "#fde68a";
      ctx.fillText(lbl, px + 22, 22);
    });

    ctx.textAlign = "left";
    ctx.font = "800 42px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    const m = String(Math.floor(state.focusSecs / 60)).padStart(2, "0");
    const s = String(state.focusSecs % 60).padStart(2, "0");
    ctx.fillText(`${m}:${s}`, 28, 98);

    ctx.font = "500 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(254,243,199,0.75)";
    ctx.fillText("Diqqatni jamlang · O‘zingiz vaqt qo‘shishingiz mumkin", 28, 120);

    // Right Water tracker
    this.roundRectPath(ctx, 412, 16, 210, 108, 12);
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fill();
    ctx.strokeStyle = "rgba(56,189,248,0.25)";
    ctx.stroke();
    ctx.font = "700 11.5px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#bae6fd";
    ctx.fillText("💧  Suv eslatmasi", 426, 38);
    ctx.font = "800 28px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("5 / 8", 426, 80);
    this.roundRectPath(ctx, 426, 98, 180, 7, 3.5);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fill();
    this.roundRectPath(ctx, 426, 98, 114, 7, 3.5);
    ctx.fillStyle = "#38bdf8";
    ctx.fill();
  }

  drawTodoView(ctx) {
    this.roundRectPath(ctx, 14, 0, 624, 140, 16);
    ctx.fillStyle = "#0b0e16";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = "700 11px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillText("Vazifalar · Raqamlash, rang va shriftlar", 28, 22);

    const rows = [
      { n: "01", txt: "Antigravity hook'larini ulash", bar: "#22d3ee", bg: "rgba(6,182,212,0.14)", col: "#cffafe", font: "700 12px 'Segoe UI', sans-serif", done: true },
      { n: "02", txt: "checkout.ts testlarini yakunlash", bar: "#a78bfa", bg: "rgba(139,92,246,0.14)", col: "#ede9fe", font: "600 11.5px Consolas, monospace", done: false },
      { n: "03", txt: "GitHub’ga yangi reliz chiqarish", bar: "#34d399", bg: "rgba(16,185,129,0.14)", col: "#d1fae5", font: "italic 600 12px 'Segoe UI', sans-serif", done: false },
    ];

    rows.forEach((r, i) => {
      const ry = 34 + i * 33;
      this.roundRectPath(ctx, 26, ry, 600, 27, 8);
      ctx.fillStyle = r.bg;
      ctx.fill();
      ctx.fillStyle = r.bar;
      ctx.fillRect(26, ry + 4, 3, 19);

      this.roundRectPath(ctx, 36, ry + 6, 22, 15, 4);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fill();
      ctx.font = "700 9.5px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = r.bar;
      ctx.fillText(r.n, 47, ry + 17);

      ctx.textAlign = "left";
      ctx.font = r.font;
      ctx.fillStyle = r.done ? "rgba(255,255,255,0.45)" : r.col;
      ctx.fillText(`${r.done ? "✓  " : "○  "}${r.txt}`, 68, ry + 18);
    });
  }

  drawScrollHint(ctx, t) {
    const alpha = Math.min(1, (t - 14.55) / 0.3, (21.35 - t) / 0.3);
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha) * 0.9;
    this.roundRectPath(ctx, 415, 945, 250, 44, 22);
    ctx.fillStyle = "rgba(5, 8, 15, 0.78)";
    ctx.fill();
    ctx.strokeStyle = "rgba(34,211,238,0.4)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "600 19px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#cffafe";
    ctx.fillText("🖱️  G‘ildirak bilan almashtiring", 540, 974);
    ctx.restore();
  }

  drawOutroHero(ctx, t) {
    const p = this.easeOutExpo((t - 21.85) / 0.65);
    const cy = 1230;

    ctx.save();
    ctx.globalAlpha = p;

    // Radiant cyan-violet aura behind logo
    const aura = ctx.createRadialGradient(540, cy, 30, 540, cy, 290);
    aura.addColorStop(0, "rgba(34,211,238,0.36)");
    aura.addColorStop(0.55, "rgba(139,92,246,0.22)");
    aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(540, cy, 290, 0, Math.PI * 2);
    ctx.fill();

    // Official ANTIK logo
    const logoSize = this.lerp(180, 236, p);
    if (this.logoLoaded) {
      ctx.drawImage(this.logoImg, 540 - logoSize / 2, cy - logoSize / 2 - 40, logoSize, logoSize);
    }

    // Download CTA pill
    const py = cy + 125 + (1 - p) * 24;
    this.roundRectPath(ctx, 210, py, 660, 74, 37);
    const cta = ctx.createLinearGradient(210, py, 870, py);
    cta.addColorStop(0, "rgba(6,182,212,0.28)");
    cta.addColorStop(1, "rgba(139,92,246,0.28)");
    ctx.fillStyle = cta;
    ctx.fill();
    ctx.strokeStyle = "rgba(103,232,249,0.65)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = "700 28px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("github.com/Aliakbar4k/antik-notch", 540, py + 47);

    ctx.font = "600 24px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#a5f3fc";
    ctx.fillText("Bepul · Ochiq kodli · Atigi 2.8 MB (.exe)", 540, py + 118);

    ctx.restore();
  }

  drawCursor(ctx, x, y, clickRip, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;

    // Click ripple ring
    if (clickRip > 0) {
      ctx.beginPath();
      ctx.arc(x, y, 10 + clickRip * 42, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(103, 232, 249, ${(1 - clickRip) * 0.85})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Crisp vector pointer
    ctx.translate(x, y);
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 34);
    ctx.lineTo(9, 26);
    ctx.lineTo(16, 39);
    ctx.lineTo(22, 36);
    ctx.lineTo(15, 23);
    ctx.lineTo(25, 22);
    ctx.closePath();
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
};
