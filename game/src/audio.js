// Synthesised sound: no audio files, everything is oscillators.
// Starts on the first key press or click, as browsers require.
export class SoundKit {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambient = null;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
  }
  startAmbient() {
    // A low two-note drone, quiet enough to sit under the game.
    const gain = this.ctx.createGain();
    gain.gain.value = 0.035;
    gain.connect(this.master);
    for (const freq of [110, 164.8]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      osc.start();
    }
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.015;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    lfo.start();
    this.ambient = gain;
  }
  tone(freq, dur, type = 'sine', vol = 0.18, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  step() { this.tone(190 + Math.random() * 40, 0.05, 'triangle', 0.03); }
  ember() { this.tone(880, 0.12, 'sine', 0.12, 1320); }
  flask() { this.tone(520, 0.18, 'sine', 0.14, 780); this.tone(780, 0.2, 'sine', 0.1, 1040, 0.08); }
  keyPickup() { [660, 880, 1100].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.16, null, i * 0.07)); }
  gateOpen() { this.tone(160, 0.5, 'sawtooth', 0.08, 90); this.tone(440, 0.3, 'triangle', 0.14, 660, 0.15); }
  hurt() { this.tone(300, 0.25, 'square', 0.12, 110); }
  alert() { this.tone(1180, 0.1, 'square', 0.05); }
  chalk() { this.tone(1400, 0.04, 'triangle', 0.05); }
  depthClear() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.16, null, i * 0.1)); }
  win() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.16, null, i * 0.13)); }
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.4, 'sine', 0.16, null, i * 0.16)); }
  click() { this.tone(700, 0.06, 'triangle', 0.1); }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
