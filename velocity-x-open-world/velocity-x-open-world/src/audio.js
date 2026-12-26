// Fully procedural WebAudio: per-car engine, tyre, wind, rain and ambience.
// No audio files, nothing copyrighted. Starts only after a user gesture.
export class GameAudio {
  constructor() {
    this.ctx = null;
    this.volume = 0.8;
    this.muted = false;
    this.spec = { base: 48, wave: 'sawtooth', growl: 0.5 };
    this.started = false;
  }

  setVolume(v, muted) {
    this.volume = v;
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : v;
  }

  setCarSound(spec) {
    if (spec) this.spec = spec;
    if (this.engineOsc) this.engineOsc.type = this.spec.wave;
    if (this.subOsc) this.subOsc.type = this.spec.wave === 'square' ? 'triangle' : 'sine';
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    this.master.connect(ctx.destination);

    // Engine: two detuned oscillators through a lowpass + waveshape growl
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineFilter.Q.value = 2.2;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = this.spec.wave;
    this.subOsc = ctx.createOscillator();
    this.subOsc.type = 'sine';
    const subGain = ctx.createGain();
    subGain.gain.value = 0.65;
    this.engineOsc.connect(this.engineFilter);
    this.subOsc.connect(subGain).connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
    this.subOsc.start();

    // Noise buffer shared by tyre / wind / rain
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noiseSource = () => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.start();
      return src;
    };
    const noiseChain = (type, freq, q = 0.8) => {
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      noiseSource().connect(filter).connect(gain).connect(this.master);
      return { filter, gain };
    };
    this.tyre = noiseChain('bandpass', 900, 1.4);
    this.wind = noiseChain('lowpass', 500);
    this.rain = noiseChain('highpass', 1800);
    this.ambience = noiseChain('lowpass', 320); // distant city / countryside wash
    this.started = true;
    return true;
  }

  // Engine-start flourish when a car is chosen / drive begins
  startEngine() {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime;
    const base = this.spec.base;
    this.engineOsc.frequency.cancelScheduledValues(t);
    this.engineOsc.frequency.setValueAtTime(base * 0.7, t);
    this.engineOsc.frequency.exponentialRampToValueAtTime(base * 3.4, t + 0.42);
    this.engineOsc.frequency.exponentialRampToValueAtTime(base * 1.15, t + 0.95);
    this.subOsc.frequency.setValueAtTime(base * 0.35, t);
    this.subOsc.frequency.exponentialRampToValueAtTime(base * 1.7, t + 0.42);
    this.subOsc.frequency.exponentialRampToValueAtTime(base * 0.58, t + 0.95);
    this.engineGain.gain.cancelScheduledValues(t);
    this.engineGain.gain.setValueAtTime(0.0001, t);
    this.engineGain.gain.exponentialRampToValueAtTime(0.16, t + 0.12);
    this.engineGain.gain.exponentialRampToValueAtTime(0.055, t + 1.0);
  }

  horn() {
    if (!this.ensure()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    for (const f of [370, 466]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.09, t + 0.03);
      gain.gain.setValueAtTime(0.09, t + 0.32);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.5);
    }
  }

  thud(strength = 0.5) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.22);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.35, strength * 0.4), t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  // Called every frame while driving (cheap parameter ramps only)
  update(v, input, opts = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const rpmFrac = Math.min(1, Math.max(0, (v.rpm - 900) / 6500));
    const freq = this.spec.base * (1.1 + rpmFrac * 5.2) * (1 + (input.throttle || 0) * 0.08);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.045);
    this.subOsc.frequency.setTargetAtTime(freq * 0.5, t, 0.045);
    this.engineFilter.frequency.setTargetAtTime(
      320 + rpmFrac * 2600 * (0.5 + this.spec.growl), t, 0.06);
    const engineLevel = opts.menu ? 0.028 : 0.045 + rpmFrac * 0.075 + (input.throttle || 0) * 0.03;
    this.engineGain.gain.setTargetAtTime(engineLevel, t, 0.09);

    const slip = Math.abs(v.lateral || 0);
    const tyreLevel = Math.min(0.16, Math.max(0, (slip - 2.2) * 0.02) + (v.onRoad ? 0 : Math.min(0.05, v.speed * 0.0012)));
    this.tyre.gain.gain.setTargetAtTime(opts.menu ? 0 : tyreLevel, t, 0.08);
    this.tyre.filter.frequency.setTargetAtTime(750 + slip * 90, t, 0.1);

    const windLevel = opts.menu ? 0.004 : Math.min(0.11, Math.pow(v.speed / 85, 2) * 0.13);
    this.wind.gain.gain.setTargetAtTime(windLevel, t, 0.15);
    this.wind.filter.frequency.setTargetAtTime(380 + v.speed * 9, t, 0.2);

    this.rain.gain.gain.setTargetAtTime(opts.rain ? 0.05 : 0, t, 0.4);
    // Ambience: a little more wash in the city, birdsong-quiet elsewhere
    this.ambience.gain.gain.setTargetAtTime(opts.city ? 0.02 : 0.008, t, 0.6);
  }
}
