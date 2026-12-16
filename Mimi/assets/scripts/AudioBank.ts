// Curated WAV files are packaged by tools/audio.cjs. No engine audio module,
// network fetches, OS codecs or DOM APIs are required by this player.
export type Music = 'home' | 'play' | 'rush';
export type Mix = 'normal' | 'paused' | 'result' | 'ultimate';
export type ReadAudio = (id: string) => ArrayBuffer;
export interface GameAudio {
  scene(track: Music): void;
  mix(mode: Mix): void;
  cue(id: string, volume?: number, fromMs?: number, toMs?: number): boolean;
}

const musicLevel = { normal: 0.43, paused: 0.11, result: 0.075, ultimate: 0.22 };
const master = 0.73;
const maxVoices = 9;
const sampleRate = 32000;
type Voice = { node: AudioBufferSourceNode; gain: GainNode; end: number; id: string };

export class AudioBank implements GameAudio {
  private track?: Music;
  private mode: Mix = 'normal';
  private music?: Voice;
  private voices: Voice[] = [];
  private cache = new Map<string, AudioBuffer>();
  private failed = new Set<string>();
  private error = '';
  private raw = new Map<string, ArrayBuffer>();
  private fading: Voice[] = [];
  private muted = false;
  private suspended = false;
  private last = '';
  private lastAttack = '';
  private attackSlices = 0;
  private plays = 0;
  private lastMiss = -1;
  constructor(
    private context: () => AudioContext | undefined,
    private read?: ReadAudio
  ) {}

  private buffer(id: string, from: number, to: number, music: boolean) {
    const ac = this.context()!;
    const key = id + ':' + from + ':' + to;
    const cached = this.cache.get(key);
    if (cached) return cached;
    // Canonical 44-byte PCM header, verified by both build paths. Read once
    // per sound and split on simulation cues, never schedule future hits.
    const bytes = this.raw.get(id) || this.read!(id);
    if (to) this.raw.set(id, bytes);
    else this.raw.delete(id);
    const header = new DataView(bytes);
    if (
      header.getUint32(0) !== 0x52494646 ||
      header.getUint32(24, true) !== sampleRate ||
      header.getUint32(40, true) !== bytes.byteLength - 44
    )
      throw Error('Invalid audio: ' + id);
    const pcm = new Int16Array(bytes, 44);
    const start = Math.round(from * 32),
      end = to ? Math.round(to * 32) : pcm.length;
    if (start >= end || end > pcm.length) throw Error('Invalid cue: ' + id);
    const buf = ac.createBuffer(1, end - start, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = pcm[start + i] / 32768;
    // 0.5 ms ramps avoid discontinuities at slice boundaries.
    if (from || to)
      for (let i = 0; i < 16 && i < data.length; i++) {
        if (from) data[i] *= i / 16;
        if (to) data[data.length - 1 - i] *= i / 16;
      }
    if (!music) this.cache.set(key, buf);
    return buf;
  }

  private start(id: string, volume: number, from = 0, to = 0, loop = false): Voice | undefined {
    const ac = this.context();
    if (
      !ac ||
      !this.read ||
      this.muted ||
      this.suspended ||
      this.failed.has(id) ||
      typeof ac.createBufferSource !== 'function' ||
      typeof ac.createBuffer !== 'function'
    )
      return;
    try {
      const buf = this.buffer(id, from, to, loop);
      const node = ac.createBufferSource(),
        gain = ac.createGain();
      node.buffer = buf;
      node.loop = loop;
      gain.gain.value = volume * master;
      node.connect(gain);
      gain.connect(ac.destination);
      node.start(0);
      this.last = id;
      if (id.startsWith('cat')) {
        this.lastAttack = id;
        this.attackSlices++;
      }
      this.plays++;
      return { id, node, gain, end: ac.currentTime + buf.duration };
    } catch (e) {
      this.error = String(e).slice(0, 160);
      this.failed.add(id);
      return;
    }
  }

  private stop(v: Voice, fade = 0) {
    try {
      if (fade) this.ramp(v, 0, fade);
      else v.gain.disconnect();
      v.node.stop(this.context()!.currentTime + fade);
    } catch {
      try {
        v.gain.disconnect();
      } catch {
        /* already stopped */
      }
    }
  }

  private ramp(v: Voice, value: number, duration: number) {
    const g = v.gain.gain,
      t = this.context()!.currentTime;
    try {
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(value * master, t + duration);
    } catch {
      g.value = value * master;
    }
  }

  cue(id: string, volume = 0.63, from = 0, to = 0) {
    const t = this.context()?.currentTime;
    if (t === undefined || this.muted || this.suspended) return false;
    if (id === 'miss') {
      if (t - this.lastMiss < 0.09) return true;
      this.lastMiss = t;
    }
    const v = this.start(id, volume, from, to);
    if (!v) return false;
    this.voices = this.voices.filter((x) => x.end > t);
    if (this.voices.length >= maxVoices) this.stop(this.voices.shift()!);
    this.voices.push(v);
    return true;
  }

  private clearEffects() {
    this.voices.forEach((v) => this.stop(v));
    this.voices = [];
    this.lastMiss = -1;
  }

  scene(track: Music) {
    this.clearEffects();
    this.track = track;
    this.mode = 'normal';
    if (this.music?.id === track) this.ramp(this.music, musicLevel.normal, 0.25);
    this.sync();
  }

  mix(mode: Mix) {
    if (mode === this.mode) return;
    this.mode = mode;
    if (mode === 'paused') this.clearEffects();
    if (this.music) this.ramp(this.music, musicLevel[mode], mode === 'normal' ? 0.28 : 0.12);
  }

  // Called after a touch has been routed so a direct first tap on Play
  // starts only the battle loop. The same loop survives next/retry.
  sync() {
    if (!this.track || this.muted || this.suspended || this.music?.id === this.track) return;
    this.fading = this.fading.filter((v) => v.end > (this.context()?.currentTime || 0));
    if (this.music) {
      this.stop(this.music, 0.18);
      this.music.end = this.context()!.currentTime + 0.18;
      this.fading.push(this.music);
    }
    this.music = this.start(this.track, 0, 0, 0, true);
    if (this.music) this.ramp(this.music, musicLevel[this.mode], 0.32);
  }

  setMuted(on: boolean) {
    this.muted = on;
    if (on) {
      this.clearEffects();
      for (const v of this.fading) this.stop(v);
      this.fading = [];
      if (this.music) this.stop(this.music);
      this.music = undefined;
    } else this.sync();
  }
  setSuspended(on: boolean) {
    this.suspended = on;
    if (on) this.clearEffects();
    else this.sync();
  }
  state() {
    return {
      track: this.music?.id || '',
      mix: this.mode,
      plays: this.plays,
      last: this.last,
      lastAttack: this.lastAttack,
      attackSlices: this.attackSlices,
      failed: Array.from(this.failed),
      error: this.error,
      muted: this.muted,
      suspended: this.suspended,
      cached: this.cache.size,
    };
  }
  dispose() {
    this.setMuted(true);
    this.cache.clear();
    this.raw.clear();
  }
}
