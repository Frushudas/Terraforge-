// Short, synthesized tool and material sounds keep the game self-contained.
export class FieldAudio {
  constructor(enabled = true, volume = 0.65) {
    this.enabled = enabled;
    this.volume = volume;
    this.context = null;
    this.lastHit = -1;
    this.lastMotor = -1;
  }

  unlock() {
    if (!this.enabled) return;
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    if (!this.context) {
      try {
        this.context = new Audio();
        const rate = this.context.sampleRate;
        this.noise = this.context.createBuffer(1, Math.ceil(rate * 0.32), rate);
        const channel = this.noise.getChannelData(0);
        for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
      } catch {
        return;
      }
    }
    if (this.context.state === 'suspended') this.context.resume().catch(() => {});
  }

  tone(frequency, end, duration, volume, type = 'triangle', delay = 0) {
    const ctx = this.context;
    if (!this.enabled || ctx?.state !== 'running') return;
    const now = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(end, now + duration);
    gain.gain.setValueAtTime(Math.max(0.001, volume * this.volume), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  noiseBurst(frequency, duration, volume) {
    const ctx = this.context;
    if (!this.enabled || ctx?.state !== 'running' || !this.noise) return;
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = this.noise;
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    gain.gain.setValueAtTime(Math.max(0.001, volume * this.volume), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(now, Math.random() * 0.07);
    source.stop(now + duration);
  }

  hit(material, broken = false) {
    const now = this.context?.currentTime ?? 0;
    if (!broken && now - this.lastHit < 0.15) return;
    this.lastHit = now;
    const earthy = material.hardness <= 1;
    this.noiseBurst(earthy ? 380 : 1400 + material.hardness * 220, broken ? 0.16 : 0.07, broken ? 0.15 : 0.10);
    if (!earthy) this.tone(545 + material.hardness * 62, 260, 0.075, 0.031);
    if (broken && material.value > 2) this.tone(740, 980, 0.12, 0.035, 'sine', 0.025);
  }

  step() {
    this.noiseBurst(290 + Math.random() * 95, 0.085, 0.043);
  }

  motor(drilling) {
    const now = this.context?.currentTime ?? 0;
    if (now - this.lastMotor < 0.24) return;
    this.lastMotor = now;
    this.tone(drilling ? 76 : 58, 52, 0.2, drilling ? 0.058 : 0.03, 'sawtooth');
    if (drilling) this.noiseBurst(430, 0.12, 0.048);
  }

  rumble() {
    this.tone(53, 28, 0.95, 0.14, 'sine');
    this.noiseBurst(160, 0.22, 0.11);
  }

  machine() {
    this.noiseBurst(290, 0.13, 0.027);
    this.tone(88, 65, 0.14, 0.019, 'triangle');
  }

  confirm() {
    this.tone(435, 540, 0.12, 0.04);
    this.tone(585, 705, 0.18, 0.037, 'sine', 0.075);
  }
}
