import type { Attack } from './Session';
// Small allocation-free frame-time collector used by the in-game diagnostics.
// Samples are kept in a fixed ring buffer; no per-frame objects are created.
export interface PerfSnapshot {
  frames: number;
  seconds: number;
  fps: number;
  avgFrameMs: number;
  avgTickMs: number;
  avgRenderMs: number;
  avgUploadMs: number;
  avgDtMs: number;
  p95FrameMs: number;
  maxFrameMs: number;
  /** Frames slower than 20ms in the reported sample. */
  slowFrames: number;
  /** Frames slower than 33.4ms in the reported sample. */
  jankFrames: number;
}

export function nowMs() {
  const perf = typeof performance !== 'undefined' ? performance : undefined;
  return perf && typeof perf.now === 'function' ? perf.now() : Date.now();
}

export class PerfMeter {
  private readonly size: number;
  private readonly frames: Float32Array;
  private readonly ticks: Float32Array;
  private readonly renders: Float32Array;
  private readonly uploads: Float32Array;
  private readonly dts: Float32Array;
  private index = 0;
  private count = 0;
  constructor(size = 240) {
    this.size = size;
    this.frames = new Float32Array(size);
    this.ticks = new Float32Array(size);
    this.renders = new Float32Array(size);
    this.uploads = new Float32Array(size);
    this.dts = new Float32Array(size);
  }

  reset() {
    this.index = 0;
    this.count = 0;
  }

  add(frameMs: number, tickMs: number, renderMs: number, uploadMs: number, dtMs = frameMs) {
    this.frames[this.index] = frameMs;
    this.ticks[this.index] = tickMs;
    this.renders[this.index] = renderMs;
    this.uploads[this.index] = uploadMs;
    this.dts[this.index] = dtMs;
    this.index = (this.index + 1) % this.size;
    if (this.count < this.size) this.count++;
  }

  snapshot(): PerfSnapshot {
    const n = this.count;

    let sumFrame = 0,
      sumTick = 0,
      sumRender = 0,
      sumUpload = 0,
      sumDt = 0,
      maxFrame = 0,
      windowSlow = 0,
      windowJank = 0;
    const frames: number[] = [];
    for (let i = 0; i < n; i++) {
      const at = (this.index - 1 - i + this.size) % this.size;
      const frame = this.frames[at];
      sumFrame += frame;
      sumTick += this.ticks[at];
      sumRender += this.renders[at];
      sumUpload += this.uploads[at];
      sumDt += this.dts[at];
      if (frame > maxFrame) maxFrame = frame;
      if (frame > 20) windowSlow++;
      if (frame > 33.4) windowJank++;
      frames.push(frame);
    }
    frames.sort((a, b) => a - b);
    const p95 = n ? frames[Math.min(n - 1, Math.ceil(n * 0.95) - 1)] : 0;
    const avgFrameMs = n ? sumFrame / n : 0;
    return {
      frames: n,
      seconds: round(sumFrame / 1000),
      fps: avgFrameMs > 0 ? Math.round(1000 / avgFrameMs) : 0,
      avgFrameMs: round(avgFrameMs),
      avgTickMs: round(n ? sumTick / n : 0),
      avgRenderMs: round(n ? sumRender / n : 0),
      avgUploadMs: round(n ? sumUpload / n : 0),
      avgDtMs: round(n ? sumDt / n : 0),
      p95FrameMs: round(p95),
      maxFrameMs: round(maxFrame),
      slowFrames: windowSlow,
      jankFrames: windowJank,
    };
  }
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}

// Freeze a separate sample at the end of each move. A CLI read several
// seconds later must never replace attack frames with idle frames.
export class AttackProfiler {
  // The longest move is 2.45s, or 4.9s at half speed. Reject overflow in QA.
  private readonly capacity = 1024;
  private readonly meter = new PerfMeter(this.capacity);
  private active?: Attack;
  private count = 0;
  last?: {
    cat: number;
    k: number;
    startedAt: number;
    hits: { expected: number; actual: number; hpBefore: number; damage: number }[];
    perf: PerfSnapshot;
    overflow: boolean;
  };

  reset() {
    this.active = undefined;
    this.last = undefined;
    this.count = 0;
    this.meter.reset();
  }

  sample(
    before: Attack | null,
    after: Attack | null,
    interval: number,
    tick: number,
    render: number,
    upload: number,
    dt: number
  ) {
    const move = before || after;
    if (!move) {
      this.active = undefined;
      return;
    }
    if (this.active !== move) {
      this.active = move;
      this.count = 0;
      this.meter.reset();
    }
    this.meter.add(interval, tick, render, upload, dt);
    this.count++;
    if (move !== after) {
      this.last = {
        cat: move.cat,
        k: move.k,
        startedAt: move.t,
        hits: move.hits.map((h) => ({ expected: h.t, actual: h.settledAt, hpBefore: h.hp0, damage: h.d })),
        perf: this.meter.snapshot(),
        overflow: this.count > this.capacity,
      };
      this.active = undefined;
    }
  }
}
