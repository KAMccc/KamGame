// Dev/experience diagnostics for the WeChat host. This file is materialized to
// assets/scripts/Diagnostics.ts by tools/build-variant.cjs. The release variant
// replaces it with a no-op module at build time.
import * as Platform from './Platform';
import { AttackProfiler, PerfMeter, nowMs } from './Perf';
import type { Attack } from './Session';
import type { DiagnosticsApi, DiagnosticsHost } from './DiagnosticsTypes';
import type { LoggedError } from './Platform';

declare const wx: any;
declare const GameGlobal: any;

const SETTING_ERRORS = 'mimi.errors';

class WechatDiagnostics implements DiagnosticsApi {
  readonly enabled = Platform.diagnosticsEnabled();
  private readonly host: DiagnosticsHost;
  private readonly perf = new PerfMeter();
  private readonly moves = new AttackProfiler();
  private errors: LoggedError[] = [];
  private traceEvents: any[] = [];
  private diagAt = 0;
  private cmdAt = 0;
  private lastCmdId = '';
  private captureUntil = 0;
  private captureCat = -1;
  private captureStage = 4;
  private captureAt = 1690;

  constructor(host: DiagnosticsHost) {
    this.host = host;
    Platform.setErrorSink((entry) => {
      this.errors.push(entry);
      if (this.errors.length > 20) this.errors.shift();
      try {
        if (Platform.isWechat && this.enabled)
          wx.setStorageSync(
            SETTING_ERRORS,
            this.errors.map((e) => ({ time: e.time, source: e.source, message: e.message }))
          );
      } catch {
        /* ignore */
      }
    });
  }

  private roots(): any[] {
    const roots: any[] = [];
    try {
      roots.push(globalThis);
    } catch {
      /* ignore */
    }
    try {
      if (typeof GameGlobal !== 'undefined') roots.push(GameGlobal);
    } catch {
      /* ignore */
    }
    try {
      if (typeof window !== 'undefined') roots.push(window);
    } catch {
      /* ignore */
    }
    try {
      roots.push(wx);
    } catch {
      /* ignore */
    }
    return roots;
  }

  private writeGlobal(name: string, value: any) {
    for (const root of this.roots()) {
      try {
        root[name] = value;
      } catch {
        /* ignore */
      }
    }
  }

  boot() {
    if (!this.enabled) return;
    if (Platform.isWechat) {
      try {
        this.lastCmdId = wx.getStorageSync('mimi.cmd')?.id || '';
      } catch {
        /* optional */
      }
    }
    this.writeGlobal('__MIMI_BOOT__', {
      env: Platform.getEnvVersion(),
      diagnostics: Platform.diagnosticsEnabled(),
      isWechat: Platform.isWechat,
    });
  }

  trace(event: string, data?: any) {
    if (!this.enabled) return;
    this.traceEvents.push({ t: Date.now(), event, data });
    if (this.traceEvents.length > 80) this.traceEvents.shift();
    try {
      wx.setStorageSync('mimi.trace', this.traceEvents.slice(-10));
    } catch {
      /* ignore */
    }
  }

  expose() {
    if (!this.enabled) return;
    const game = () => this.host.game();
    this.writeGlobal('__MIMI__', {
      layout: () => this.host.layout(),
      perf: () => this.perf.snapshot(),
      resetPerf: () => this.perf.reset(),
      inspect: () => game()?.inspect?.(),
      state: () => ({
        ...(game()?.inspect?.() || {}),
        layout: this.host.layout(),
        audio: this.host.audio(),
        perf: this.perf.snapshot(),
      }),
      errors: () => this.errors.slice(),
      info: () => ({
        ...Platform.platformInfo(),
        font: this.host.font() || 'system',
        renderScale: this.host.renderScale(),
      }),
      audio: () => this.host.audio(),
      launch: () => game()?.launchSnapshot?.(),
      start: (i: number) => game()?.debug?.start(i),
      preview: (k: number) => game()?.debug?.preview(k),
      setActive: (id: number) => game()?.debug?.setActive(id),
      key: (code: string) => game()?.key?.(code),
      tick: (ms: number) => game()?.tick(ms),
      render: () => game()?.render(),
      resetProgress: () => game()?.resetProgress?.(),
    });
  }

  publish(force = false) {
    if (!this.enabled) return;
    const game = this.host.game();
    if (!game) return;
    const at = nowMs();
    if (!force && at - this.diagAt < 250) return;
    const s = game.inspect?.() || {};
    const interval = game.resting?.() || s.won ? 250 : 1500;
    if (!force && at - this.diagAt < interval) return;
    this.diagAt = at;
    const data = {
      time: Date.now(),
      env: Platform.getEnvVersion(),
      font: this.host.font() || 'system',
      fontWeight: this.host.fontWeight() || 'bold',
      renderScale: this.host.renderScale(),
      bootMs: this.host.bootMs(),
      layout: this.host.layout(),
      garden: this.host.garden(),
      homeLayout: this.host.home(),
      launchLayout: this.host.launch(),
      perf: this.perf.snapshot(),
      audio: this.host.audio(),
      lastMove: this.moves.last,
      captured: this.captureUntil > at ? this.captureCat : -1,
      state: {
        active: s.active,
        attack: s.attack
          ? {
              k: s.attack.k,
              cat: s.attack.cat,
              delay: s.attack.delay,
              d: s.attack.d,
              hits: s.attack.hits?.length,
            }
          : null,
        showing: s.showing,
        won: s.won,
        tool: s.tool,
        stock: s.stock?.slice(),
        paused: s.paused,
        rate: s.rate,
        sound: s.sound,
        free: s.free,
        over: s.over,
        victory: s.victory,
        mode: s.mode,
        home: s.home,
        nativeHud: this.host.nativeHud(),
        launch: s.launch || null,
        levelIndex: s.level ? s.level.index : null,
        levelGoal: s.level ? s.level.level?.goal : null,
        levelFish: s.level ? s.level.fishCount : null,
        levelFishTotal: s.level ? s.level.level?.fish.length : null,
        levelBonus: s.level ? s.level.bonus : 0,
        levelProgress: s.levelProgress || null,
        now: s.now,
        rest: s.rest,
        stage: s.stage,
        board: s.s?.b?.slice(),
        hp: s.s?.hp,
        max: s.s?.max,
        moves: s.s?.moves,
        round: s.s?.round,
      },
      errors: this.errors.slice(-3),
      trace: this.traceEvents.slice(-10),
    };
    this.writeGlobal('__MIMI_DIAG__', data);
    try {
      wx.setStorageSync('mimi.diag', data);
    } catch {
      /* ignore */
    }
  }

  // Dev-only command bridge. The WeChat DevTools automation context does not
  // share JS globals with the game, so tests talk to the running game through
  // local storage. This module is replaced by a no-op in release builds.
  poll() {
    if (!this.enabled) return;
    const game = this.host.game();
    if (!game) return;
    const at = nowMs();
    if (at - this.cmdAt < 250) return;
    this.cmdAt = at;
    try {
      const cmd = wx.getStorageSync('mimi.cmd');
      if (!cmd || !cmd.id || cmd.id === this.lastCmdId) return;
      this.lastCmdId = cmd.id;
      let result = 'ok';
      let extra: any = undefined;
      try {
        switch (cmd.action) {
          case 'holdUltimate':
            this.captureCat = Number(cmd.cat);
            this.captureStage = cmd.k === undefined ? 4 : Number(cmd.k);
            this.captureAt = cmd.at === undefined ? 1690 : Number(cmd.at);
            this.captureUntil = 0;
            break;
          case 'releaseHold':
            this.host.resetFrameClock();
            this.captureUntil = 0;
            this.captureCat = -1;
            this.captureStage = 4;
            this.captureAt = 1690;
            break;
          case 'resetPerf':
            this.moves.reset();
            this.perf.reset();
            this.host.resetFrameClock();
            break;
          case 'start':
            if (game.mode() === 'launch') {
              result = 'blocked:launch';
              break;
            }
            game.debug?.start(Number(cmd.i));
            break;
          case 'forceUltimate':
            if (game.mode() !== 'battle') {
              result = 'blocked:' + game.mode();
              break;
            }
            game.debug?.forceUltimate(Number(cmd.cat) || 0);
            break;
          case 'preview':
            if (game.mode() === 'launch') {
              result = 'blocked:launch';
              break;
            }
            game.debug?.preview(Number(cmd.k));
            break;
          case 'setActive':
            if (game.mode() === 'launch') {
              result = 'blocked:launch';
              break;
            }
            game.debug?.setActive(Number(cmd.cat));
            break;
          case 'key':
            if (game.mode() === 'launch') {
              result = 'blocked:launch';
              break;
            }
            game.key?.(String(cmd.code));
            break;
          case 'setSound':
            game.setSound(!!cmd.on);
            break;
          case 'init':
            if (game.mode() === 'launch') {
              result = 'blocked:launch';
              break;
            }
            game.init(cmd.free !== false);
            break;
          case 'resetProgress':
            game.resetProgress();
            break;
          case 'snapshot':
            break;
          case 'inspect': {
            const st = game.inspect?.() || {};
            extra = {
              board: st.s?.b?.join(''),
              seed: st.s?.seed,
              hp: st.s?.hp,
              now: st.now,
              trace: this.traceEvents.slice(-3),
            };
            break;
          }
          default:
            result = 'unknown-action';
        }
      } catch (error) {
        result = 'error:' + String((error as any)?.message || error);
        Platform.logError('command', error);
      }
      wx.setStorageSync('mimi.cmdResult', {
        id: cmd.id,
        action: cmd.action,
        result,
        time: Date.now(),
        extra,
      });
      this.publish(true);
    } catch {
      /* ignore */
    }
  }

  holdFrame(now: number) {
    if (!this.enabled || !this.captureUntil) return false;
    if (now < this.captureUntil) return true;
    this.captureUntil = 0;
    this.captureCat = -1;
    this.captureStage = 4;
    this.captureAt = 1690;
    this.host.resetFrameClock();
    return false;
  }

  sample(
    before: Attack | null,
    after: Attack | null,
    interval: number,
    tickMs: number,
    renderMs: number,
    uploadMs: number,
    dtMs: number
  ) {
    if (!this.enabled) return;
    this.perf.add(interval, tickMs, renderMs, uploadMs, dtMs);
    this.moves.sample(before, after, interval, tickMs, renderMs, uploadMs, dtMs);
  }

  capture(after: Attack | null) {
    if (!this.enabled) return;
    const game = this.host.game();
    const state = game?.inspect?.();
    if (
      this.captureCat >= 0 &&
      after?.k === this.captureStage &&
      after.cat === this.captureCat &&
      state &&
      state.now - after.t - after.delay >= this.captureAt
    ) {
      this.captureUntil = nowMs() + 30000;
      this.host.resetFrameClock();
      this.publish(true);
    }
  }

  destroy() {
    for (const root of this.roots()) {
      try {
        if (root && root.__MIMI__) delete root.__MIMI__;
      } catch {
        /* ignore */
      }
    }
  }
}

export function createDiagnostics(host: DiagnosticsHost): DiagnosticsApi {
  return new WechatDiagnostics(host);
}
