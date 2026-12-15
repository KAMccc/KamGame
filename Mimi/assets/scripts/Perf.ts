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
  /** Frames slower than 20ms (below 50 FPS) since start / in the window. */
  slowFrames: number;
  /** Frames slower than 33.4ms (below 30 FPS) since start / in the window. */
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
  private totalFrames = 0;
  private totalMs = 0;
  private slow = 0;
  private jank = 0;
  private started = nowMs();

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
    this.totalFrames = 0;
    this.totalMs = 0;
    this.slow = 0;
    this.jank = 0;
    this.started = nowMs();
  }

  add(frameMs: number, tickMs: number, renderMs: number, uploadMs: number, dtMs = frameMs) {
    this.frames[this.index] = frameMs;
    this.ticks[this.index] = tickMs;
    this.renders[this.index] = renderMs;
    this.uploads[this.index] = uploadMs;
    this.dts[this.index] = dtMs;
    this.index = (this.index + 1) % this.size;
    if (this.count < this.size) this.count++;
    this.totalFrames++;
    this.totalMs += frameMs;
    if (frameMs > 20) this.slow++;
    if (frameMs > 33.4) this.jank++;
  }

  snapshot(): PerfSnapshot {
    const n = this.count;
    const seconds = Math.max(0.001, (nowMs() - this.started) / 1000);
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
    const p95 = n ? frames[Math.min(n - 1, Math.floor(n * 0.95))] : 0;
    const avgFrameMs = n ? sumFrame / n : 0;
    return {
      frames: this.totalFrames,
      seconds: Math.round(seconds * 10) / 10,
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
