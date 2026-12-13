// Procedural WebAudio: birdsong-ish chirps, pickups, stings. No audio files.
'use strict';
const Audio8 = {
  ctx: null, muted: false,
  ensure() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* silent */ } }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone(freq, dur, type, vol, slideTo, delay) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol || 0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.ctx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  },
  step()  { this.tone(180 + Math.random() * 60, 0.05, 'triangle', 0.03); },
  seed()  { this.tone(880, 0.12, 'sine', 0.12, 1320); this.tone(1760, 0.1, 'sine', 0.06, null, 0.05); },
  key()   { [659, 880, 1175].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.14, null, i * 0.09)); },
  oil()   { this.tone(420, 0.18, 'sine', 0.12, 760); },
  snip()  { this.tone(2400, 0.05, 'square', 0.05, 900); this.tone(300, 0.12, 'triangle', 0.1, 140, 0.04); },
  chalk() { this.tone(1200, 0.06, 'sawtooth', 0.025, 800); },
  portal(){ this.tone(300, 0.35, 'sine', 0.14, 1500); },
  sting() { this.tone(720, 0.25, 'sawtooth', 0.12, 180); },
  locked(){ this.tone(220, 0.14, 'square', 0.07); this.tone(185, 0.18, 'square', 0.07, null, 0.13); },
  clear() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.15, null, i * 0.13)); },
  win()   { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.16, null, i * 0.16)); },
  chirp() { const f = 2200 + Math.random() * 900; this.tone(f, 0.09, 'sine', 0.035, f * 1.3); this.tone(f * 1.1, 0.08, 'sine', 0.03, f * 0.9, 0.12); },
};
