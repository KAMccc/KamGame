import { gardenLayout, GardenLayout } from './GardenLayout';
import { homeLayout, HomeLayout } from './HomeLayout';
import { NativePanels, NativeBoard } from './NativeBoard';
import {
  _decorator,
  assetManager,
  Component,
  EventTouch,
  ImageAsset,
  Node,
  Sprite,
  SpriteFrame,
  Texture2D,
  UITransform,
  screen,
  view,
  ResolutionPolicy,
  Label,
  Color,
} from 'cc';
import { artNames, Art, ArtKey } from './Art';
import { createApp, AppApi } from './App';
import { createLevelView } from './LevelView';
import { Sound } from './Sound';
import { AttackProfiler, PerfMeter, nowMs } from './Perf';
import { GameLayout } from './Layout';
import { setNativePath2D } from './Drawing';
import * as Platform from './Platform';
const { ccclass } = _decorator;

declare const wx: any;
declare const document: any;
declare const GameGlobal: any;

// The 2D surface is 520x1024 on WeChat (2.13 MB per texture upload) and 2x in
// the browser. Raise WECHAT_RENDER_SCALE only after real-device measurements:
// 1.5x costs 2.25x and 2x costs 4x the upload bandwidth.
const WECHAT_RENDER_SCALE = 1;

function surface(width: number, height: number) {
  // Keep wx.createCanvas(): the engine wrapper uses the same constructor for
  // offscreen canvases, and ImageAsset's native-image detection relies on it.
  const cv = Platform.isWechat ? wx.createCanvas() : document.createElement('canvas');
  cv.width = width;
  cv.height = height;
  return cv;
}

@ccclass('FourPaws')
export class FourPaws extends Component {
  private game?: AppApi;
  private screen?: HTMLCanvasElement;
  private frame?: SpriteFrame;
  private texture?: Texture2D;
  private board?: UITransform;
  private layer?: Node;
  private cats?: NativeBoard;
  private panels?: NativePanels;
  private garden?: GardenLayout;
  private home?: HomeLayout;
  private art: ImageAsset[] = [];
  private audio = new Sound(Platform.createAudioContext);
  private closed = false;
  private hidden = false;
  private pausePainted = false;
  private readonly diagnostics = Platform.diagnosticsEnabled();
  private interrupted = false;
  private updateReady = false;
  private layout?: GameLayout;
  private perf = this.diagnostics ? new PerfMeter() : undefined;
  private moves = this.diagnostics ? new AttackProfiler() : undefined;
  private captureUntil = 0;
  private captureCat = -1;
  private captureStage = 4;
  private captureAt = 1690;
  private unbindLifecycle?: () => void;
  private fontFamily?: string;
  private fontWeight?: string;
  private lastFrameAt = 0;
  private diagAt = 0;
  private traceEvents: any[] = [];
  private cmdAt = 0;
  private lastCmdId = '';
  private bootAt = 0;
  private bootMs = 0;

  private syncAudio() {
    this.audio.setSuspended(this.hidden || this.interrupted);
  }

  private trace(event: string, data?: any) {
    if (!Platform.diagnosticsEnabled()) return;
    this.traceEvents.push({ t: Date.now(), event, data });
    if (this.traceEvents.length > 80) this.traceEvents.shift();
    try {
      wx.setStorageSync('mimi.trace', this.traceEvents.slice(-10));
    } catch {
      /* ignore */
    }
  }

  private publish(name: string, value: any) {
    // The WeChat game context and the automation/evaluate context do not always
    // expose the same global alias; publish on every available root in dev/trial.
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
    for (const root of roots) {
      try {
        root[name] = value;
      } catch {
        /* ignore */
      }
    }
  }

  private loadArtBundle(onProgress?: (progress: number) => void): Promise<any> {
    return new Promise((resolve, reject) => {
      const options: any = {};
      if (onProgress) {
        options.onFileProgress = (progress: any) => {
          const bytes = Number(progress?.totalBytesExpectedToWrite);
          const ratio =
            bytes > 0 && Number.isFinite(progress?.totalBytesWritten)
              ? progress.totalBytesWritten / bytes
              : Number(progress?.progress) / 100;
          if (Number.isFinite(ratio)) onProgress(Math.max(0, Math.min(1, ratio)));
        };
      }
      assetManager.loadBundle('art', options, (error, bundle) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(bundle);
      });
    });
  }

  private loadImage(bundle: any, key: ArtKey): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      bundle.load(key, ImageAsset, (error: Error | null, asset: ImageAsset) => {
        if (error) {
          reject(error);
          return;
        }
        if (this.closed) {
          reject(new Error('Scene closed'));
          return;
        }
        const image = asset.data;
        if (!image || ArrayBuffer.isView(image)) {
          reject(new Error('Expected uncompressed ImageAsset: ' + key));
          return;
        }
        asset.addRef();
        this.art.push(asset);
        resolve(image as HTMLImageElement);
      });
    });
  }

  private tryLoadFont() {
    if (!Platform.isWechat || typeof wx.loadFont !== 'function') return;
    try {
      // Copied into the code package root by tools/build-wechat.cjs.
      const family = wx.loadFont('fonts/mimi.ttf');
      if (family) {
        this.fontFamily = '"' + family + '", KaiTi, STKaiti, "Microsoft YaHei", sans-serif';
        this.fontWeight = 'normal';
      }
    } catch (error) {
      Platform.logError('font', error);
    }
  }

  private applyLayout() {
    this.pausePainted = false;
    this.layout = Platform.layout();
    const metrics = Platform.getMetrics();
    const g = (this.garden = gardenLayout(metrics));
    this.home = homeLayout(metrics);
    if (this.layer) {
      // Fit the complete screen, including the space behind the system capsule.
      const ratio = g.h / g.w;
      view.setDesignResolutionSize(
        520,
        1024,
        ratio >= 1024 / 520 ? ResolutionPolicy.FIXED_WIDTH : ResolutionPolicy.FIXED_HEIGHT
      );
      const scale = this.layout.viewScale;
      this.layer.setPosition(0, 0, 0);
      this.layer.setScale(g.w / 520 / scale, g.h / 1024 / scale, 1);
      this.cats?.place(g);
      this.game?.resize?.(g, this.home);
    }
  }

  private maybePromptUpdate() {
    if (!this.updateReady || !this.game) return;
    // Never interrupt an attack; apply the update after the current action.
    if (this.hidden || this.closed || !this.game.canPromptUpdate()) return;
    this.updateReady = false;
    Platform.promptApplyUpdate();
  }

  private exposeDiagnostics() {
    this.publish('__MIMI__', {
      layout: () => this.layout,
      perf: () => this.perf.snapshot(),
      resetPerf: () => this.perf.reset(),
      inspect: () => this.game?.inspect?.(),
      state: () => ({
        ...(this.game?.inspect?.() || {}),
        layout: this.layout,
        audio: this.audio.state(),
        perf: this.perf.snapshot(),
      }),
      errors: () => Platform.getLoggedErrors(),
      info: () => ({
        ...Platform.platformInfo(),
        font: this.fontFamily || 'system',
        renderScale: Platform.isWechat ? WECHAT_RENDER_SCALE : 2,
      }),
      audio: () => this.audio.state(),
      start: (i: number) => this.game?.debug?.start(i),
      preview: (k: number) => this.game?.debug?.preview(k),
      setActive: (id: number) => this.game?.debug?.setActive(id),
      key: (code: string) => this.game?.key?.(code),
      tick: (ms: number) => this.game?.tick(ms),
      render: () => this.game?.render(),
      resetProgress: () => this.game?.resetProgress?.(),
    });
  }

  private publishDiag(force = false) {
    if (!this.game || !Platform.diagnosticsEnabled()) return;
    const at = nowMs();
    // Dev/trial diagnostics: publish faster only while an idle rest is playing
    // (1.4-1.8s window) so tests can observe it; otherwise 1500ms keeps short
    // attack states visible across the automation CLI round-trip.
    const interval = this.game.resting?.() ? 250 : 1500;
    if (!force && at - this.diagAt < interval) return;
    this.diagAt = at;
    const s = this.game.inspect?.() || {};
    const data = {
      time: Date.now(),
      env: Platform.getEnvVersion(),
      font: this.fontFamily || 'system',
      fontWeight: this.fontWeight || 'bold',
      renderScale: Platform.isWechat ? WECHAT_RENDER_SCALE : 2,
      bootMs: this.bootMs,
      layout: this.layout,
      garden: this.garden,
      homeLayout: this.home,
      perf: this.perf.snapshot(),
      audio: this.audio.state(),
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
        levelIndex: s.level ? s.level.index : null,
        levelGoal: s.level ? s.level.level?.goal : null,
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
      errors: Platform.getLoggedErrors().slice(-3),
      trace: this.traceEvents.slice(-10),
    };
    this.publish('__MIMI_DIAG__', data);
    try {
      wx.setStorageSync('mimi.diag', data);
    } catch {
      /* ignore */
    }
  }

  // Dev/trial-only command bridge. The WeChat DevTools automation context does
  // not share JS globals with the game, so tests talk to the running game
  // through local storage. Release builds (envVersion=release) never poll it.
  private pollCommand() {
    if (!this.game || !this.diagnostics) return;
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
            this.lastFrameAt = 0;
            this.captureUntil = 0;
            this.captureCat = -1;
            this.captureStage = 4;
            this.captureAt = 1690;
            break;
          case 'resetPerf':
            this.moves.reset();
            this.perf.reset();
            this.lastFrameAt = 0;
            break;
          case 'start':
            this.game.debug?.start(Number(cmd.i));
            break;
          case 'preview':
            this.game.debug?.preview(Number(cmd.k));
            break;
          case 'setActive':
            this.game.debug?.setActive(Number(cmd.cat));
            break;
          case 'key':
            this.game.key?.(String(cmd.code));
            break;
          case 'setSound':
            this.game.setSound(!!cmd.on);
            break;
          case 'init':
            this.game.init(cmd.free !== false);
            break;
          case 'resetProgress':
            this.game.resetProgress();
            break;
          case 'snapshot':
            break;
          case 'inspect': {
            const st = this.game.inspect?.() || {};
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
      this.publishDiag(true);
    } catch {
      /* ignore */
    }
  }

  protected async start() {
    this.bootAt = nowMs();
    // Stored commands are valid only for the session that received them.
    if (this.diagnostics && Platform.isWechat) {
      try {
        this.lastCmdId = wx.getStorageSync('mimi.cmd')?.id || '';
      } catch {
        /* optional */
      }
    }
    view.setDesignResolutionSize(520, 1024, ResolutionPolicy.SHOW_ALL);
    Platform.installErrorHandlers();
    Platform.setupPrivacy();
    Platform.keepScreenOn();
    if (Platform.diagnosticsEnabled()) {
      this.publish('__MIMI_BOOT__', {
        env: Platform.getEnvVersion(),
        diagnostics: Platform.diagnosticsEnabled(),
        isWechat: Platform.isWechat,
      });
    }
    const status = new Node('Loading');
    status.layer = this.node.layer;
    this.node.addChild(status);
    const label = status.addComponent(Label);
    label.fontSize = 24;
    label.lineHeight = 34;
    label.color = new Color(255, 240, 218);
    label.string = '猫咪准备中…';
    this.unbindLifecycle = Platform.bindLifecycle({
      onHide: () => {
        this.hidden = true;
        this.lastFrameAt = 0;
        this.syncAudio();
      },
      onShow: () => {
        this.hidden = false;
        this.lastFrameAt = 0;
        this.syncAudio();
        this.applyLayout();
        this.maybePromptUpdate();
      },
      onResize: () => this.applyLayout(),
      onAudioInterruption: (interrupted) => {
        this.interrupted = interrupted;
        this.syncAudio();
      },
    });
    Platform.setupUpdate(() => {
      this.updateReady = true;
      this.maybePromptUpdate();
    });
    Platform.onMemoryWarning((level) => console.warn('[mimi] memory warning, level=' + level));
    this.tryLoadFont();
    try {
      const bundle = await this.loadArtBundle((ratio) => {
        if (!this.closed) label.string = '猫咪准备中  ' + Math.round(ratio * 100) + '%';
      });
      if (this.closed) return;
      const images = {} as Art;
      let count = 0;
      await Promise.all(
        artNames.map(async (key) => {
          images[key] = await this.loadImage(bundle, key);
          if (!this.closed) label.string = '猫咪准备中  ' + ++count + ' / ' + artNames.length;
        })
      );
      if (this.closed) return;
      // One persistent 2D drawing surface and one GPU texture. Never allocate per frame.
      const scale = Platform.isWechat ? WECHAT_RENDER_SCALE : 2;
      const cv = (this.screen = surface(520 * scale, 1024 * scale));
      // Use the tested absolute-segment path fallback on WeChat devices.
      setNativePath2D(!Platform.isWechat);
      const layer = (this.layer = new Node('FourPaws'));
      layer.layer = this.node.layer;
      this.node.addChild(layer);
      this.board = layer.addComponent(UITransform);
      const sprite = layer.addComponent(Sprite);
      sprite.sizeMode = Sprite.SizeMode.CUSTOM;
      this.cats = new NativeBoard(layer, images, surface);
      this.panels = new NativePanels(layer);
      this.applyLayout();
      const levelFont = (size: number) =>
        (this.fontWeight || 'bold') +
        ' ' +
        size +
        'px ' +
        (this.fontFamily || 'KaiTi,STKaiti,"Microsoft YaHei",sans-serif');
      const levels = createLevelView(images, images.levelPieces, levelFont, {
        campaign: true,
        makeCanvas: surface,
      });
      this.game = createApp(cv, images, surface, this.audio.play, {
        boardLayer: this.cats,
        panels: this.panels,
        garden: this.garden,
        levels,
        home: true,
        homeLayout: this.home,
        dev: Platform.diagnosticsEnabled(),
        sound: Platform.loadSoundSetting(),
        onHome: () => this.node.emit('mimi-home'),
        fontFamily: this.fontFamily,
        fontWeight: this.fontWeight,
        onSoundChange: (on) => {
          this.audio.setMuted(!on);
          Platform.saveSoundSetting(on);
        },
        trace: this.diagnostics ? (event, data) => this.trace(event, data) : undefined,
      });
      const texture = (this.texture = new Texture2D());
      texture.reset({ width: cv.width, height: cv.height });
      texture.uploadData(cv);
      const frame = (this.frame = new SpriteFrame());
      frame.texture = texture;
      frame.packable = false;
      sprite.spriteFrame = frame;
      this.board.setContentSize(520, 1024);
      layer.on(Node.EventType.TOUCH_START, this.onTouch, this);
      layer.on(Node.EventType.TOUCH_MOVE, this.onTouch, this);
      layer.on(Node.EventType.TOUCH_CANCEL, this.onTouch, this);
      layer.on(Node.EventType.TOUCH_END, this.onTouch, this);
      status.destroy();
      this.bootMs = Math.round(nowMs() - this.bootAt);
      if (Platform.diagnosticsEnabled()) this.exposeDiagnostics();
      this.publishDiag(true);
    } catch (e) {
      if (!this.closed) {
        label.string = '猫咪加载失败，请重新进入';
        Platform.logError('start', e);
      }
    }
  }

  private onTouch(event: EventTouch) {
    if (!this.game || !this.board) return;
    // Cocos mini-game events and screen.windowSize share physical pixels.
    // The design-space origin can shift when the viewport grows beyond 1024.
    const point = event.getLocation();
    const { width, height } = screen.windowSize;
    if (!width || !height) return;
    const x = (520 * point.x) / width,
      y = 1024 * (1 - point.y / height);
    if (event.type === Node.EventType.TOUCH_CANCEL) {
      this.game.cancelAim?.();
      return;
    }
    if (event.type === Node.EventType.TOUCH_MOVE) {
      this.game.aim?.(x, y);
      return;
    }
    if (event.type === Node.EventType.TOUCH_END) {
      this.game.release?.(x, y);
      return;
    }
    if (x < 0 || y < 0 || x >= 520 || y >= 1024) return;
    this.audio.unlock();
    try {
      this.game.press(x, y);
    } catch (error) {
      Platform.logError('click', error);
    }
    this.publishDiag(true);
  }

  protected update(dt: number) {
    if (!this.game || !this.texture || !this.screen || this.hidden) return;
    if (this.diagnostics) this.pollCommand();
    if (this.captureUntil) {
      if (nowMs() < this.captureUntil) return;
        this.captureUntil = 0;
        this.captureCat = -1;
        this.captureStage = 4;
        this.captureAt = 1690;
      this.lastFrameAt = 0;
    }
    const paused = this.game.isPaused();
    if (paused && this.pausePainted) {
      this.lastFrameAt = 0;
      if (this.diagnostics) this.publishDiag();
      return;
    }
    const before = this.diagnostics ? this.game.currentAttack() : null;
    const t0 = this.diagnostics ? nowMs() : 0;
    const interval = this.lastFrameAt ? t0 - this.lastFrameAt : dt * 1000;
    this.lastFrameAt = t0;
    this.game.tick(Math.min(55, dt * 1000));
    const t1 = this.diagnostics ? nowMs() : 0;
    this.game.render();
    const t2 = this.diagnostics ? nowMs() : 0;
    this.texture.uploadData(this.screen);
    this.pausePainted = paused;
    if (this.diagnostics) {
      const t3 = nowMs();
      const after = this.game.currentAttack();
      if (!paused) {
        this.perf.add(interval, t1 - t0, t2 - t1, t3 - t2, dt * 1000);
        this.moves.sample(before, after, interval, t1 - t0, t2 - t1, t3 - t2, dt * 1000);
      }
      // DevTools screenshots have a variable round-trip time. Keep a real
      // rendered frame on screen without drawing the player's pause overlay.
      if (
        this.captureCat >= 0 &&
        after?.k === this.captureStage &&
        after.cat === this.captureCat &&
        this.game.inspect().now - after.t - after.delay >= this.captureAt
      ) {
        // The DevTools screenshot bridge can take 10s+ per capture; hold the
        // frozen ultimate frame long enough for the evidence shot, then release
        // it explicitly from the test command.
        this.captureUntil = nowMs() + 30000;
        this.lastFrameAt = 0;
        this.publishDiag(true);
      }
    }
    this.maybePromptUpdate();
    if (this.diagnostics) this.publishDiag();
  }

  protected onDestroy() {
    this.closed = true;
    for (const name of [
      Node.EventType.TOUCH_START,
      Node.EventType.TOUCH_MOVE,
      Node.EventType.TOUCH_CANCEL,
      Node.EventType.TOUCH_END,
    ])
      this.layer?.off(name, this.onTouch, this);
    this.panels?.destroy();
    this.unbindLifecycle?.();
    this.unbindLifecycle = undefined;
    if (typeof globalThis !== 'undefined' && (globalThis as any).__MIMI__) {
      delete (globalThis as any).__MIMI__;
    }
    this.game = undefined;
    this.audio.dispose();
    this.cats?.destroy();
    this.frame?.destroy();
    this.texture?.destroy();
    this.screen = undefined;
    for (const image of this.art) image.decRef();
    this.art = [];
  }
}
