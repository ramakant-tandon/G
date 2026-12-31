export type SoundEvent =
  | 'launch'
  | 'wall_bounce'
  | 'brick_hit'
  | 'brick_destroy'
  | 'corner_crit'
  | 'ball_return'
  | 'turn_ready'
  | 'power_activate'
  | 'lightning'
  | 'bomb'
  | 'coin'
  | 'purchase_ok'
  | 'purchase_fail'
  | 'victory'
  | 'boss_shield_break'
  | 'boss_defeat';

/**
 * Phase 16: Voice-limited, zero-dependency procedural Web Audio synthesizer.
 * Respects browser autoplay restrictions (unlocks cleanly on first pointer/key gesture)
 * and throttles rapid overlapping hit sounds during dense volleys.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.7;
  private lastPlayed: Partial<Record<SoundEvent, number>> = {};
  private activeVoices = 0;
  private readonly maxVoices = 12;

  public configure(muted: boolean, volume: number): void {
    this.muted = muted;
    this.volume = Math.max(0, Math.min(1, volume));
  }

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Ignore if AudioContext is blocked
    }
  }

  public play(event: SoundEvent, pitchScale = 1): void {
    if (this.muted || this.volume <= 0.001) return;
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.activeVoices >= this.maxVoices) return;

    const nowMs = performance.now();
    const cooldown =
      event === 'brick_hit'
        ? 38
        : event === 'wall_bounce'
        ? 45
        : event === 'ball_return'
        ? 55
        : event === 'launch'
        ? 50
        : event === 'coin'
        ? 45
        : 20;

    const prev = this.lastPlayed[event] ?? 0;
    if (nowMs - prev < cooldown) return;
    this.lastPlayed[event] = nowMs;

    const ctx = this.ctx;
    const t = ctx.currentTime;
    const vol = this.volume;

    switch (event) {
      case 'launch':
        this.tone(ctx, 'triangle', 320 * pitchScale, 540 * pitchScale, 0.075, 0.14 * vol, t);
        break;
      case 'wall_bounce':
        this.tone(ctx, 'sine', 210, 155, 0.055, 0.11 * vol, t);
        break;
      case 'brick_hit':
        this.tone(ctx, 'sine', 920 * pitchScale, 680 * pitchScale, 0.055, 0.1 * vol, t);
        this.tone(ctx, 'triangle', 1640 * pitchScale, 1280 * pitchScale, 0.04, 0.06 * vol, t);
        break;
      case 'corner_crit':
        this.tone(ctx, 'sine', 1240, 1880, 0.11, 0.13 * vol, t);
        this.tone(ctx, 'triangle', 1960, 2640, 0.09, 0.09 * vol, t + 0.015);
        break;
      case 'brick_destroy':
        this.tone(ctx, 'sine', 1320 * pitchScale, 520, 0.11, 0.11 * vol, t);
        this.tone(ctx, 'triangle', 2280 * pitchScale, 1420, 0.09, 0.075 * vol, t + 0.012);
        this.noiseBurst(ctx, 0.09, 0.11 * vol, 3200, t);
        break;
      case 'ball_return':
        this.tone(ctx, 'sine', 280, 390, 0.05, 0.08 * vol, t);
        break;
      case 'turn_ready':
        this.tone(ctx, 'sine', 440, 660, 0.12, 0.12 * vol, t);
        break;
      case 'power_activate':
        this.tone(ctx, 'sawtooth', 260, 780, 0.22, 0.16 * vol, t);
        this.tone(ctx, 'sine', 520, 1040, 0.18, 0.12 * vol, t + 0.05);
        break;
      case 'lightning':
        this.tone(ctx, 'sawtooth', 1200, 320, 0.15, 0.15 * vol, t);
        this.noiseBurst(ctx, 0.14, 0.14 * vol, 2600, t);
        break;
      case 'bomb':
        this.tone(ctx, 'sine', 150, 38, 0.3, 0.25 * vol, t);
        this.noiseBurst(ctx, 0.26, 0.2 * vol, 550, t);
        break;
      case 'coin':
        this.tone(ctx, 'sine', 880, 1320, 0.09, 0.14 * vol, t);
        this.tone(ctx, 'sine', 1320, 1760, 0.08, 0.1 * vol, t + 0.05);
        break;
      case 'purchase_ok':
        this.tone(ctx, 'triangle', 523.25, 659.25, 0.1, 0.16 * vol, t);
        this.tone(ctx, 'triangle', 659.25, 783.99, 0.14, 0.16 * vol, t + 0.09);
        break;
      case 'purchase_fail':
        this.tone(ctx, 'sawtooth', 200, 130, 0.16, 0.14 * vol, t);
        break;
      case 'victory':
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          this.tone(ctx, 'triangle', freq, freq * 1.02, 0.24, 0.16 * vol, t + idx * 0.09);
        });
        break;
      case 'boss_shield_break':
        this.tone(ctx, 'sawtooth', 620, 180, 0.28, 0.2 * vol, t);
        this.noiseBurst(ctx, 0.22, 0.18 * vol, 1800, t);
        break;
      case 'boss_defeat':
        this.tone(ctx, 'sine', 180, 40, 0.45, 0.26 * vol, t);
        this.noiseBurst(ctx, 0.35, 0.22 * vol, 700, t);
        [440, 554.37, 659.25, 880].forEach((freq, idx) => {
          this.tone(ctx, 'triangle', freq, freq * 1.01, 0.28, 0.16 * vol, t + 0.18 + idx * 0.09);
        });
        break;
    }
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    peakGain: number,
    startTime: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, startFreq), startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    this.activeVoices++;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private noiseBurst(
    ctx: AudioContext,
    duration: number,
    peakGain: number,
    cutoffHz: number,
    startTime: number
  ): void {
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    this.activeVoices++;
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    src.start(startTime);
  }
}

export const soundEngine = new SoundEngine();
