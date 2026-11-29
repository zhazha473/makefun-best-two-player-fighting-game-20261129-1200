// TIDEBOUND — audio.js
// One job: every sound the game makes, synthesized live with WebAudio.
// No audio files, no network, nothing copied: a handful of oscillators
// and filtered noise bursts shaped into hits, blocks, jumps, supers
// and a short round fanfare. M toggles mute.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  // Quieter for late-night rematches; the master gain caps at 0.5 so
  // the mix never clips the speakers.
  setVolume(level) {
    if (this.master && !this.muted) {
      this.master.gain.value = Math.max(0, Math.min(0.5, level));
    }
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
  }

  // A fist landing: low thump plus a bright crack.
  hit(heavy) {
    this.ensure();
    this.noise(heavy ? 0.14 : 0.09, heavy ? 0.9 : 0.6, heavy ? 900 : 1400);
    this.tone(heavy ? 110 : 160, 0.12, 'sine', 0.7, 55);
  }

  block() {
    this.ensure();
    this.tone(520, 0.08, 'square', 0.25, 380);
    this.noise(0.06, 0.35, 2600);
  }

  whiff() {
    this.ensure();
    this.noise(0.07, 0.25, 1800);
  }

  jump() {
    this.ensure();
    this.tone(280, 0.12, 'sine', 0.3, 520);
  }

  throwProjectile() {
    this.ensure();
    this.noise(0.12, 0.4, 1100);
    this.tone(700, 0.14, 'sawtooth', 0.15, 300);
  }

  trap() {
    this.ensure();
    this.tone(240, 0.2, 'triangle', 0.4, 120);
    this.noise(0.18, 0.4, 700);
  }

  superReady() {
    this.ensure();
    this.tone(660, 0.12, 'sine', 0.3);
    setTimeout(() => this.tone(880, 0.14, 'sine', 0.3), 110);
  }

  superFire() {
    this.ensure();
    this.noise(0.5, 0.8, 500);
    this.tone(90, 0.5, 'sawtooth', 0.5, 40);
    this.tone(180, 0.4, 'square', 0.25, 60);
  }

  roundStart() {
    this.ensure();
    this.tone(440, 0.1, 'square', 0.3);
    setTimeout(() => this.tone(660, 0.16, 'square', 0.3), 120);
  }

  ko() {
    this.ensure();
    this.noise(0.4, 0.9, 300);
    this.tone(70, 0.5, 'sine', 0.8, 30);
    setTimeout(() => this.tone(523, 0.2, 'triangle', 0.35), 420);
    setTimeout(() => this.tone(659, 0.2, 'triangle', 0.35), 620);
    setTimeout(() => this.tone(784, 0.4, 'triangle', 0.4), 820);
  }

  click() {
    this.ensure();
    this.tone(880, 0.05, 'square', 0.2);
  }
}
