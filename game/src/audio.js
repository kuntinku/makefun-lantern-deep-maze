// audio.js — tiny WebAudio synth: no audio files, every sound is a few
// oscillators. Footsteps, ember chimes, the key, a sentinel's warning drone
// and the portal swell are all generated, and M mutes the lot.

export class SoundKit {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.drone = null;
  }

  /** Browsers only allow audio after a gesture; call from input handlers. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, dur, { type = 'sine', gain = 0.2, slide = 0, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  step() { this.tone(90 + Math.random() * 40, 0.07, { type: 'triangle', gain: 0.05 }); }
  bump() { this.tone(70, 0.09, { type: 'square', gain: 0.06 }); }
  ember() { this.tone(880, 0.16, { gain: 0.12 }); this.tone(1318, 0.22, { gain: 0.1, delay: 0.06 }); }
  flask() { this.tone(392, 0.18, { type: 'triangle', gain: 0.16, slide: 240 }); }
  key() { [659, 880, 1175].forEach((f, i) => this.tone(f, 0.24, { gain: 0.13, delay: i * 0.09 })); }
  gate() { this.tone(196, 0.5, { type: 'sawtooth', gain: 0.08, slide: -80 }); this.tone(523, 0.4, { gain: 0.1, delay: 0.15 }); }
  locked() { this.tone(220, 0.14, { type: 'square', gain: 0.08 }); this.tone(208, 0.18, { type: 'square', gain: 0.08, delay: 0.12 }); }
  chalk() { this.tone(1500, 0.05, { type: 'triangle', gain: 0.05, slide: -500 }); }
  hit() { this.tone(160, 0.35, { type: 'sawtooth', gain: 0.22, slide: -110 }); }
  dash() { this.tone(300, 0.18, { type: 'triangle', gain: 0.07, slide: 420 }); }
  portal() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.5, { gain: 0.12, delay: i * 0.11 })); }
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.7, { gain: 0.13, delay: i * 0.14 })); }
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.6, { type: 'triangle', gain: 0.14, delay: i * 0.18 })); }
  click() { this.tone(660, 0.06, { type: 'triangle', gain: 0.07 }); }

  /** A low drone whose volume follows the nearest chasing sentinel. */
  setDanger(level) {
    if (!this.ctx) return;
    if (!this.drone) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      gain.gain.value = 0;
      osc.connect(gain).connect(this.master);
      osc.start();
      this.drone = { osc, gain };
    }
    const target = this.muted ? 0 : Math.min(0.09, level * 0.09);
    this.drone.gain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
    this.drone.osc.frequency.setTargetAtTime(55 + level * 38, this.ctx.currentTime, 0.12);
  }
}
