// Procedural Web Audio soundscape: soft valley wind, shard chimes, boost swoosh, beacon chord.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.windGain = null;
    this.enabled = false;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.enabled = true;
      this._startWindLoop();
    } catch {
      this.enabled = false;
    }
  }

  _startWindLoop() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.025 * white) / 1.025;
      data[i] = last * 2.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 320;
    filter.Q.value = 0.7;

    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.04;

    src.connect(filter);
    filter.connect(this.windGain);
    this.windGain.connect(ctx.destination);
    src.start();
  }

  updateWind(speed) {
    if (!this.windGain || !this.ctx) return;
    const target = Math.min(0.14, 0.03 + speed * 0.003);
    this.windGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
  }

  playTone(freq, duration = 0.25, gainVal = 0.12, type = 'triangle') {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(gainVal, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playShard() {
    this.playTone(587.33, 0.22, 0.11, 'sine');
    setTimeout(() => this.playTone(880, 0.34, 0.1, 'triangle'), 70);
  }

  playBoost() {
    this.playTone(220, 0.35, 0.1, 'sawtooth');
    setTimeout(() => this.playTone(330, 0.3, 0.08, 'triangle'), 80);
  }

  playJump() {
    this.playTone(196, 0.14, 0.07, 'sine');
  }

  playBeaconLit() {
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25];
    chord.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 1.35, 0.09, 'triangle'), idx * 85);
    });
  }
}
