/**
 * Copyright-free procedural Lo-Fi Tech Groove + UI SFX engine (WebAudio API)
 * Synced to Antik's 25-second promo timeline and routed to both speakers & MediaStreamDestination.
 */
window.AntikPromoAudio = class AntikPromoAudio {
  constructor() {
    this.ctx = null;
    this.dest = null;
    this.master = null;
    this.timers = [];
  }

  init() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();
    this.dest = this.ctx.createMediaStreamDestination();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.78;
    this.master.connect(this.ctx.destination);
    this.master.connect(this.dest);
    return this.dest.stream;
  }

  stop() {
    this.timers.forEach((id) => clearTimeout(id));
    this.timers = [];
    if (this.ctx) {
      try {
        this.ctx.close();
      } catch {}
      this.ctx = null;
    }
  }

  scheduleAll(durationSec = 25) {
    if (!this.ctx) this.init();
    if (this.ctx.state === "suspended") this.ctx.resume();

    const start = this.ctx.currentTime + 0.08;
    const bpm = 104;
    const beat = 60 / bpm; // ~0.577s
    const totalBeats = Math.ceil(durationSec / beat);

    // Warm chill lo-fi Rhodes chord progression (Amaj7 -> F#m9 -> Dmaj7 -> E9sus4)
    const chords = [
      [220.0, 277.18, 329.63, 415.3],
      [185.0, 220.0, 277.18, 329.63],
      [146.83, 220.0, 277.18, 369.99],
      [164.81, 246.94, 293.66, 369.99],
    ];
    const bassNotes = [110.0, 92.5, 73.42, 82.41];

    // Chords every 4 beats
    for (let bar = 0; bar * 4 < totalBeats; bar++) {
      const t = start + bar * 4 * beat;
      if (t - start > durationSec - 0.5) break;
      const chord = chords[bar % chords.length];
      chord.forEach((freq, idx) => {
        this._playPad(freq, t + idx * 0.018, beat * 3.85, 0.065);
      });
      this._playBass(bassNotes[bar % bassNotes.length], t, beat * 1.8, 0.16);
      this._playBass(bassNotes[bar % bassNotes.length] * 1.5, t + beat * 2.5, beat * 1.2, 0.1);
    }

    // Crisp lo-fi percussive groove + gentle synth pluck melody
    const melody = [659.25, 0, 554.37, 440, 0, 493.88, 554.37, 0, 659.25, 739.99, 0, 659.25, 554.37, 0, 493.88, 440];
    for (let step = 0; step < totalBeats * 2; step++) {
      const t = start + step * (beat / 2);
      if (t - start > durationSec - 1.2) break;

      // Kick on 0, 5, 8 (synced chill bounce)
      const inBar = step % 8;
      if (inBar === 0 || inBar === 5) this._playKick(t, 0.22);
      if (inBar === 4) this._playSnare(t, 0.075);
      if (inBar % 2 === 1) this._playHat(t, 0.028);

      const note = melody[step % melody.length];
      if (note > 0 && step >= 4) {
        this._playPluck(note, t, 0.24, 0.048);
      }
    }

    // Tactile UI SFX synced to storyboard beats!
    this._playWhoosh(start + 2.95, true);   // Island hover-open
    this._playPop(start + 6.45, 520);       // Antigravity starts working
    this._playPop(start + 8.35, 680);       // Open Orbital console
    this._playChime(start + 11.1, [523.25, 659.25, 783.99]); // Done (Teal)
    this._playPop(start + 12.75, 740);      // Click -> Emerald green
    this._playChime(start + 14.8, [587.33, 739.99, 880]); // Namoz tab
    this._playPop(start + 18.2, 580);       // Scroll -> Music
    this._playPop(start + 19.35, 620);      // Scroll -> Focus
    this._playPop(start + 20.5, 660);       // Scroll -> Todo
    this._playWhoosh(start + 21.6, false);  // Island closes cleanly
    this._playChime(start + 22.3, [440, 554.37, 659.25, 880]); // Outro logo reveal

    // Smooth master fade-out on final 1.2s
    this.master.gain.setValueAtTime(0.78, start + durationSec - 1.2);
    this.master.gain.exponentialRampToValueAtTime(0.001, start + durationSec);
  }

  _playPad(freq, t, dur, vol) {
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc2.type = "sine";
    osc.frequency.value = freq;
    osc2.frequency.value = freq * 2;
    filter.type = "lowpass";
    filter.frequency.value = 1350;

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(this.master);

    osc.start(t);
    osc2.start(t);
    osc.stop(t + dur + 0.04);
    osc2.stop(t + dur + 0.04);
  }

  _playBass(freq, t, dur, vol) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  _playPluck(freq, t, dur, vol) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _playKick(t, vol) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(118, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  _playSnare(t, vol) {
    const bufSize = Math.floor(this.ctx.sampleRate * 0.11);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  _playHat(t, vol) {
    const bufSize = Math.floor(this.ctx.sampleRate * 0.045);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 6500;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  _playPop(t, freq = 600) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq * 0.72, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.15, t + 0.065);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  _playWhoosh(t, up = true) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(up ? 260 : 520, t);
    osc.frequency.exponentialRampToValueAtTime(up ? 540 : 240, t + 0.16);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.085, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  _playChime(t, notes) {
    notes.forEach((freq, i) => {
      const st = t + i * 0.075;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.08, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.38);
      osc.connect(g);
      g.connect(this.master);
      osc.start(st);
      osc.stop(st + 0.4);
    });
  }
};
