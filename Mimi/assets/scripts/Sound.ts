import { AudioBank, type ReadAudio } from './AudioBank';
export type Tone = (
  when: number,
  from: number,
  to: number,
  duration: number,
  gain: number,
  wave: OscillatorType
) => void;
export class Sound {
  private context?: AudioContext;
  private output?: GainNode;
  private muted = false;
  private suspended = false;
  // Disconnect the old bus permanently. Re-enabling uses a fresh bus so
  // previously scheduled oscillators cannot become audible again.
  setMuted(muted: boolean) {
    this.muted = muted;
    this.bank.setMuted(muted);
    if (!muted || !this.output) return;
    const old = this.output;
    this.output = undefined;
    try {
      old.gain.setValueAtTime(0, this.context.currentTime);
    } catch {
      /* optional */
    }
    try {
      old.disconnect();
    } catch {
      /* gain is already zero */
    }
  }
  private disabled = false;
  readonly bank: AudioBank;
  constructor(
    private readonly create: () => AudioContext | undefined,
    read?: ReadAudio
  ) {
    this.bank = new AudioBank(() => this.context, read);
  }
  unlock() {
    if (this.disabled || this.suspended) return;
    try {
      this.context ??= this.create();
      const ac = this.context;
      if (!ac || typeof ac.createOscillator !== 'function') {
        this.disabled = true;
        return;
      }
      ac.resume?.()?.catch?.(() => {});
    } catch {
      this.disabled = true;
    }
  }
  play: Tone = (when, from, to, duration, volume, wave) => {
    const ac = this.context;
    if (!ac || this.disabled || this.muted || this.suspended) return;
    try {
      const t = ac.currentTime + when,
        o = ac.createOscillator(),
        g = ac.createGain();
      o.type = wave;
      o.frequency.setValueAtTime(from, t);
      o.frequency.exponentialRampToValueAtTime(to, t + duration);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(volume, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      o.connect(g);
      if (!this.output) {
        this.output = ac.createGain();
        this.output.connect(ac.destination);
      }
      g.connect(this.output);
      o.start(t);
      o.stop(t + duration);
    } catch {
      // Audio is an enhancement; never let a failed tone break a frame.
      this.disabled = true;
    }
  };
  /** Suspend/resume the audio context when the game goes to background or the OS interrupts audio. */
  setSuspended(suspended: boolean) {
    this.suspended = suspended;
    // Fallback oscillators use the context clock, which freezes during interruptions.
    if (suspended && this.output) {
      try { this.output.disconnect(); } catch { /* already disconnected */ }
      this.output = undefined;
    }
    this.bank.setSuspended(suspended);
    const ac = this.context;
    if (!ac || this.disabled) return;
    try {
      if (suspended) ac.suspend?.()?.catch?.(() => {});
      else ac.resume?.()?.catch?.(() => {});
    } catch {
      /* ignore */
    }
  }
  state() {
    const ac = this.context;
    return {
      ...this.bank.state(),
      created: !!ac,
      disabled: this.disabled,
      state: ac && 'state' in ac ? (ac as AudioContext).state : 'none',
    };
  }
  dispose() {
    this.setMuted(true);
    this.bank.dispose();
    try {
      this.context?.close?.()?.catch?.(() => {});
    } catch {
      /* ignore */
    }
    this.context = undefined;
  }
}
