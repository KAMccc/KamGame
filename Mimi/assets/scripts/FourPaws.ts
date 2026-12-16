import { GardenLayout } from './GardenLayout';
import { mapleLayout } from './MapleLayout';
import { homeLayout, HomeLayout } from './HomeLayout';
import { launchLayout, LaunchLayout } from './LaunchLayout';
import { NativePanels, NativeBoard } from './NativeBoard';
import { MapleHomeView } from './MapleHomeView';
import { MapleBattleHUD } from './MapleBattleHUD';
import { mapleBattleHudVisible } from './MapleUI';
import { LaunchView } from './LaunchView';
import { LAUNCH_IMAGE_NAMES } from './LaunchUI';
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
  Prefab,
  instantiate,
} from 'cc';
import { artNames, Art } from './Art';
import { createApp, AppApi } from './App';
import { createLevelView } from './LevelView';
import { Sound } from './Sound';
import { nowMs } from './Perf';
import { GameLayout } from './Layout';
import { setNativePath2D } from './Drawing';
import * as Platform from './Platform';
import { createDiagnostics } from './Diagnostics';
import type { DiagnosticsApi } from './DiagnosticsTypes';
const { ccclass } = _decorator;

declare const wx: any;
declare const document: any;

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
  private spriteComp?: Sprite;
  private homeRoot?: Node;
  private battleRoot?: Node;
  private launchRoot?: Node;
  private homeView?: MapleHomeView;
  private battleHud?: MapleBattleHUD;
  private launchView?: LaunchView;
  private nativeReady = false;
  private garden?: GardenLayout;
  private home?: HomeLayout;
  private launch?: LaunchLayout;
  private art: ImageAsset[] = [];
  private audio = new Sound(Platform.createAudioContext, Platform.isWechat ? Platform.readAudio : undefined);
  private closed = false;
  private hidden = false;
  private pausePainted = false;
  private interrupted = false;
  private updateReady = false;
  private layout?: GameLayout;
  private unbindLifecycle?: () => void;
  private fontFamily?: string;
  private fontWeight?: string;
  private lastFrameAt = 0;
  private bootAt = 0;
  private bootMs = 0;
  private readonly diag: DiagnosticsApi = createDiagnostics({
    game: () => this.game,
    layout: () => this.layout,
    garden: () => this.garden,
    home: () => this.home,
    launch: () => this.launch,
    font: () => this.fontFamily,
    fontWeight: () => this.fontWeight,
    bootMs: () => this.bootMs,
    audio: () => this.audio.state(),
    renderScale: () => (Platform.isWechat ? WECHAT_RENDER_SCALE : 2),
    resetFrameClock: () => {
      this.lastFrameAt = 0;
    },
    nativeHud: () => (this.battleRoot ? this.battleRoot.active : null),
  });

  private syncAudio() {
    this.audio.setSuspended(this.hidden || this.interrupted);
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

  private loadImage(bundle: any, key: string): Promise<HTMLImageElement> {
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

  private loadPrefab(bundle: any, key: string): Promise<Prefab> {
    return new Promise((resolve, reject) => {
      bundle.load(key, Prefab, (error: Error | null, prefab: Prefab) => {
        if (error) reject(error);
        else resolve(prefab);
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
    const g = (this.garden = mapleLayout(metrics) as GardenLayout);
    this.home = homeLayout(metrics);
    this.launch = launchLayout(metrics);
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
      this.homeView?.place(this.home);
      this.launchView?.place(this.launch);
      this.battleHud?.place(g);
      this.game?.resize?.(g, this.home, this.launch);
    }
  }

  private maybePromptUpdate() {
    if (!this.updateReady || !this.game) return;
    // Never interrupt an attack; apply the update after the current action.
    if (this.hidden || this.closed || !this.game.canPromptUpdate()) return;
    this.updateReady = false;
    Platform.promptApplyUpdate();
  }

  protected async start() {
    this.bootAt = nowMs();
    view.setDesignResolutionSize(520, 1024, ResolutionPolicy.SHOW_ALL);
    Platform.installErrorHandlers();
    Platform.setupPrivacy();
    Platform.keepScreenOn();
    this.diag.boot();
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
        // Restore the normal button/press state when the app is backgrounded;
        // keep an open 8+ modal and never reset the launch page itself.
        if (this.game?.mode() === 'launch') this.game.cancelAim?.();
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
      this.spriteComp = sprite;
      this.cats = new NativeBoard(layer, images, surface);
      this.panels = new NativePanels(layer);
      this.panels.hide();
      let nativeUI = false;
      try {
        const [homePrefab, battlePrefab, launchPrefab] = await Promise.all([
          this.loadPrefab(bundle, 'maple/HomeView'),
          this.loadPrefab(bundle, 'maple/BattleHUD'),
          this.loadPrefab(bundle, 'launch/LaunchView'),
        ]);
        if (this.closed) return;
        const homeRoot = (this.homeRoot = instantiate(homePrefab));
        homeRoot.active = false;
        homeRoot.parent = layer;
        this.homeView = homeRoot.getComponent(MapleHomeView) || homeRoot.addComponent(MapleHomeView);
        const battleRoot = (this.battleRoot = instantiate(battlePrefab));
        battleRoot.active = false;
        battleRoot.parent = layer;
        this.battleHud = battleRoot.getComponent(MapleBattleHUD) || battleRoot.addComponent(MapleBattleHUD);
        // Launch is the topmost native page; its modal is inside the same
        // prefab and never shares DOM/Button hit handling with HomeView.
        const launchRoot = (this.launchRoot = instantiate(launchPrefab));
        launchRoot.active = false;
        launchRoot.parent = layer;
        this.launchView = launchRoot.getComponent(LaunchView) || launchRoot.addComponent(LaunchView);
        this.homeView.bind((name, value) => {
          this.audio.unlock();
          this.audio.bank.sync();
          this.game?.action(name, value);
        });
        this.battleHud.bind((name, value) => {
          this.audio.unlock();
          this.audio.bank.sync();
          this.game?.action(name, value);
        });
        nativeUI = true;
        this.nativeReady = true;
      } catch (error) {
        // Deterministic Node host fixtures and an unexpected prefab failure keep
        // the Canvas fallback alive; the real Cocos build always has the prefabs.
        Platform.logError('maple-ui', error);
      }
      if (!nativeUI) {
        // Canvas fallback: load the launch layers under the same bundle keys so
        // a failed native prefab still shows the launch page via App.render()
        // instead of silently dropping to home/battle.
        try {
          await Promise.all(
            LAUNCH_IMAGE_NAMES.map(async (name) => {
              (images as any)[name] = await this.loadImage(bundle, 'launch/' + name);
            })
          );
        } catch (error) {
          Platform.logError('launch-art', error);
        }
      }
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
      const sound = Platform.loadSoundSetting();
      this.audio.setMuted(!sound);
      this.game = createApp(cv, images, surface, this.audio.play, {
        audio: this.audio.bank,
        boardLayer: this.cats,
        panels: this.panels,
        garden: this.garden,
        levels,
        home: true,
        homeLayout: this.home,
        launch: true,
        launchLayout: this.launch,
        mapleUI: true,
        nativeUI,
        dev: this.diag.enabled,
        sound,
        onHome: () => this.node.emit('mimi-home'),
        fontFamily: this.fontFamily,
        fontWeight: this.fontWeight,
        onSoundChange: (on) => {
          this.audio.setMuted(!on);
          Platform.saveSoundSetting(on);
        },
        trace: this.diag.enabled ? (event, data) => this.diag.trace(event, data) : undefined,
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
      this.syncNativeViews(0);
      this.bootMs = Math.round(nowMs() - this.bootAt);
      this.diag.expose();
      this.diag.publish(true);
    } catch (e) {
      if (!this.closed) {
        label.string = '猫咪加载失败，请重新进入';
        Platform.logError('start', e);
      }
    }
  }

  private syncNativeViews(dt = 0) {
    if (!this.game || !this.nativeReady) return;
    const mode = this.game.mode();
    if (mode === 'launch') {
      if (this.spriteComp) this.spriteComp.enabled = false;
      if (this.homeRoot && this.homeRoot.active) this.homeRoot.active = false;
      if (this.battleRoot && this.battleRoot.active) this.battleRoot.active = false;
      if (this.launchRoot && !this.launchRoot.active) this.launchRoot.active = true;
      this.panels?.hide();
      this.cats?.sync(null);
      if (this.launchView) {
        this.launchView.sync(this.game.launchSnapshot?.() || null);
      }
      return;
    }
    if (this.launchRoot && this.launchRoot.active) this.launchRoot.active = false;
    if (mode === 'home') {
      if (this.spriteComp) this.spriteComp.enabled = false;
      if (this.homeRoot && !this.homeRoot.active) this.homeRoot.active = true;
      if (this.battleRoot && this.battleRoot.active) this.battleRoot.active = false;
      this.panels?.hide();
      this.cats?.sync(null);
      this.homeView?.sync(this.game.homeSnapshot?.());
      return;
    }
    if (this.spriteComp) this.spriteComp.enabled = true;
    if (this.homeRoot && this.homeRoot.active) this.homeRoot.active = false;
    const ui = this.game.uiState();
    const showHud = mapleBattleHudVisible(ui);
    if (this.battleRoot && this.battleRoot.active !== showHud) this.battleRoot.active = showHud;
    if (showHud) this.battleHud?.sync(ui, dt);
  }

  private onTouch(event: EventTouch) {
    if (!this.game || !this.board) return;
    // In the native home the prefab controls handle every input.
    if (this.nativeReady && this.game.mode() === 'home') return;
    // Cocos mini-game events and screen.windowSize share physical pixels.
    // The design-space origin can shift when the viewport grows beyond 1024.
    const point = event.getLocation();
    const { width, height } = screen.windowSize;
    if (!width || !height) return;
    const x = (520 * point.x) / width,
      y = 1024 * (1 - point.y / height);
    const id = typeof (event as any).getID === 'function' ? (event as any).getID() : undefined;
    if (event.type === Node.EventType.TOUCH_CANCEL) {
      this.game.cancelAim?.(id);
      return;
    }
    if (event.type === Node.EventType.TOUCH_MOVE) {
      this.game.aim?.(x, y, id);
      return;
    }
    if (event.type === Node.EventType.TOUCH_END) {
      this.game.release?.(x, y, id);
      return;
    }
    if (x < 0 || y < 0 || x >= 520 || y >= 1024) return;
    this.audio.unlock();
    try {
      this.game.press(x, y, id);
      this.audio.bank.sync();
    } catch (error) {
      Platform.logError('click', error);
    }
    this.diag.publish(true);
  }

  protected update(dt: number) {
    if (!this.game || !this.texture || !this.screen || this.hidden) return;
    this.diag.poll();
    if (this.game.mode() === 'launch') {
      // Keep the battle and home clocks frozen while the launch page is shown.
      // App.tick only advances the launch state machine.
      this.game.tick(Math.min(55, dt * 1000));
      const nativeLaunch = this.nativeReady && !!this.launchRoot && !!this.launchView;
      if (!nativeLaunch) {
        this.game.render();
        this.texture.uploadData(this.screen);
      }
      this.syncNativeViews(0);
      this.pausePainted = false;
      this.lastFrameAt = 0;
      this.diag.publish();
      return;
    }
    if (this.game.mode() === 'home') {
      this.game.tick(Math.min(55, dt * 1000));
      this.syncNativeViews(0);
      this.pausePainted = false;
      this.lastFrameAt = 0;
      // A platform update that becomes ready during launch/home waits here
      // instead of interrupting the launch page.
      this.maybePromptUpdate();
      this.diag.publish();
      return;
    }
    if (this.diag.holdFrame(nowMs())) return;
    const paused = this.game.isPaused();
    if (paused && this.pausePainted) {
      this.lastFrameAt = 0;
      this.syncNativeViews(0);
      this.diag.publish();
      return;
    }
    const sampling = this.diag.enabled;
    const before = sampling ? this.game.currentAttack?.() ?? null : null;
    const t0 = sampling ? nowMs() : 0;
    const interval = this.lastFrameAt ? t0 - this.lastFrameAt : dt * 1000;
    this.lastFrameAt = t0;
    this.game.tick(Math.min(55, dt * 1000));
    const t1 = sampling ? nowMs() : 0;
    this.game.render();
    const t2 = sampling ? nowMs() : 0;
    this.texture.uploadData(this.screen);
    this.pausePainted = paused;
    this.syncNativeViews(dt);
    if (sampling) {
      const t3 = nowMs();
      const after = this.game.currentAttack?.() ?? null;
      if (!paused) this.diag.sample(before, after, interval, t1 - t0, t2 - t1, t3 - t2, dt * 1000);
      this.diag.capture(after);
    }
    this.maybePromptUpdate();
    this.diag.publish();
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
    this.diag.destroy();
    this.game = undefined;
    this.launchRoot = undefined;
    this.launchView = undefined;
    this.launch = undefined;
    this.audio.dispose();
    this.cats?.destroy();
    this.frame?.destroy();
    this.texture?.destroy();
    this.screen = undefined;
    for (const image of this.art) image.decRef();
    this.art = [];
  }
}
