// Thin WeChat Mini Game adapter. Only this module (and FourPaws) touches the
// `wx` host; the game core stays platform independent.
import { ScreenMetrics, computeLayout, GameLayout } from './Layout';
import { DIAGNOSTICS_BUILD } from './BuildVariant';

declare const wx: any;
declare const window: any;
declare const document: any;

export type EnvVersion = 'develop' | 'trial' | 'release' | 'web' | 'unknown';

export const isWechat = typeof wx !== 'undefined';

function readEnvironment(): EnvVersion {
  if (!isWechat) return 'web';
  try {
    const info = wx.getAccountInfoSync?.();
    const version = info?.miniProgram?.envVersion;
    if (version === 'develop' || version === 'trial' || version === 'release') return version;
  } catch {
    /* ignore */
  }
  return 'unknown';
}

// The host environment is fixed for the lifetime of the game process.
const environment = readEnvironment();
export function getEnvVersion(): EnvVersion {
  return environment;
}

/**
 * Diagnostics depend on the build-time variant, never on envVersion alone:
 * the review/release build compiles Diagnostics.ts to a no-op and this returns
 * false even when WeChat runs the package in the develop/trial environment.
 */
export function diagnosticsEnabled() {
  if (!DIAGNOSTICS_BUILD) return false;
  const version = getEnvVersion();
  return version === 'web' || version === 'develop' || version === 'trial';
}

export function isDebugBuild() {
  return getEnvVersion() === 'develop';
}

export function getMetrics(): ScreenMetrics {
  if (isWechat) {
    let info: any = {};
    try {
      info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    } catch {
      /* ignore */
    }
    let capsule: ScreenMetrics['capsule'];
    try {
      const rect = wx.getMenuButtonBoundingClientRect?.();
      if (rect && rect.width > 0 && rect.height > 0) {
        capsule = { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
      }
    } catch {
      /* ignore */
    }
    const width = info.windowWidth || info.screenWidth || 390;
    const height = info.windowHeight || info.screenHeight || 844;
    // Capsule metrics use screen coordinates; normalise to the window when the
    // window starts below the screen top (Android split-screen / PC windows).
    const screenTop = Number(info.screenTop) || 0;
    const rawSafe = info.safeArea || { top: 0, left: 0, right: width, bottom: height };
    const safeArea = {
      top: Math.max(0, rawSafe.top - screenTop),
      left: Math.max(0, rawSafe.left),
      right: Math.min(width, rawSafe.right),
      bottom: Math.min(height, rawSafe.bottom - screenTop),
    };
    if (capsule) {
      capsule.top = Math.max(0, capsule.top - screenTop);
      capsule.bottom = Math.max(0, capsule.bottom - screenTop);
    }
    return {
      width,
      height,
      safeArea,
      capsule,
      pixelRatio: info.pixelRatio || 1,
    };
  }
  if (typeof window !== 'undefined' && window.innerWidth) {
    return { width: window.innerWidth, height: window.innerHeight };
  }
  return { width: 520, height: 1024 };
}

export function layout(): GameLayout {
  return computeLayout(getMetrics());
}

// The art subpackage has already loaded by the first interactive frame.
export function readAudio(id: string): ArrayBuffer {
  return wx.getFileSystemManager().readFileSync('subpackages/art/audio/' + id + '.wav');
}

export function createAudioContext(): AudioContext | undefined {
  try {
    if (isWechat) {
      if (typeof wx.createWebAudioContext === 'function') return wx.createWebAudioContext();
      return undefined;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    return Ctor ? new Ctor() : undefined;
  } catch (error) {
    logError('audio-context', error);
    return undefined;
  }
}

// ---------------------------------------------------------------- local storage

const memory = new Map<string, any>();

export function getStored<T>(key: string, fallback: T): T {
  try {
    if (memory.has(key)) return memory.get(key);
    let value: any;
    if (isWechat) value = wx.getStorageSync(key);
    else if (typeof window !== 'undefined' && window.localStorage) value = window.localStorage.getItem(key);
    if (value === '' || value === undefined || value === null) return fallback;
    if (typeof value === 'string') {
      try {
        value = JSON.parse(value);
      } catch {
        /* plain string */
      }
    }
    memory.set(key, value);
    return value as T;
  } catch {
    return fallback;
  }
}

export function setStored(key: string, value: any) {
  memory.set(key, value);
  try {
    if (isWechat) wx.setStorageSync(key, value);
    else if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    }
  } catch (error) {
    logError('storage-write', error);
  }
}

export const SETTING_SOUND = 'mimi.sound';

export function loadSoundSetting() {
  return getStored<boolean>(SETTING_SOUND, true) !== false;
}

export function saveSoundSetting(on: boolean) {
  setStored(SETTING_SOUND, !!on);
}

// ---------------------------------------------------------------- error logging

export interface LoggedError {
  time: number;
  source: string;
  message: string;
  stack?: string;
}

export type ErrorSink = (entry: LoggedError) => void;
// The dev diagnostics module registers the sink (memory list + error storage).
// Release builds never register one and never reference that storage key.
let errorSink: ErrorSink | undefined;
export function setErrorSink(sink: ErrorSink | undefined) {
  errorSink = sink;
}
let errorHandlersInstalled = false;

function describe(error: any): { message: string; stack?: string } {
  if (error == null) return { message: 'Unknown error' };
  if (typeof error === 'string') return { message: error };
  const message = String(error.message || error.errMsg || error);
  return {
    message: message.slice(0, 600),
    stack: error.stack ? String(error.stack).slice(0, 1200) : undefined,
  };
}

export function logError(source: string, error: any) {
  const detail = describe(error);
  const entry: LoggedError = { time: Date.now(), source, message: detail.message, stack: detail.stack };
  try {
    errorSink?.(entry);
  } catch {
    /* ignore */
  }
  // Local console only: no remote upload and no user identity is collected.
  console.error('[mimi] ' + source + ': ' + detail.message);
}

export function installErrorHandlers() {
  if (errorHandlersInstalled) return;
  errorHandlersInstalled = true;
  if (isWechat) {
    try {
      wx.onError?.((detail: any) => logError('wx.onError', detail));
      wx.onUnhandledRejection?.((detail: any) => logError('unhandledRejection', detail?.reason ?? detail));
    } catch {
      /* ignore */
    }
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('error', (event: any) =>
      logError('window.error', event?.error || event?.message)
    );
    window.addEventListener('unhandledrejection', (event: any) =>
      logError('unhandledrejection', event?.reason)
    );
  }
}

// ---------------------------------------------------------------- lifecycle

export interface LifecycleHandlers {
  onHide?: () => void;
  onShow?: () => void;
  onResize?: () => void;
  onAudioInterruption?: (interrupted: boolean) => void;
}

export function bindLifecycle(handlers: LifecycleHandlers): () => void {
  if (isWechat) {
    const onHide = () => handlers.onHide?.();
    const onShow = () => handlers.onShow?.();
    const onResize = () => handlers.onResize?.();
    const onInterruptBegin = () => handlers.onAudioInterruption?.(true);
    const onInterruptEnd = () => handlers.onAudioInterruption?.(false);
    try {
      wx.onHide?.(onHide);
      wx.onShow?.(onShow);
      wx.onWindowResize?.(onResize);
      wx.onAudioInterruptionBegin?.(onInterruptBegin);
      wx.onAudioInterruptionEnd?.(onInterruptEnd);
    } catch (error) {
      logError('lifecycle', error);
    }
    return () => {
      try {
        wx.offHide?.(onHide);
        wx.offShow?.(onShow);
        wx.offWindowResize?.(onResize);
        wx.offAudioInterruptionBegin?.(onInterruptBegin);
        wx.offAudioInterruptionEnd?.(onInterruptEnd);
      } catch {
        /* ignore */
      }
    };
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    const onChange = () => {
      if (document.hidden) handlers.onHide?.();
      else handlers.onShow?.();
    };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }
  return () => {};
}

export function keepScreenOn() {
  if (!isWechat) return;
  try {
    wx.setKeepScreenOn?.({ keepScreenOn: true });
  } catch {
    /* ignore */
  }
}

export function onMemoryWarning(callback: (level: number) => void) {
  if (!isWechat) return;
  try {
    wx.onMemoryWarning?.((res: any) => {
      try {
        wx.triggerGC?.();
      } catch {
        /* ignore */
      }
      callback(Number(res?.level) || 0);
    });
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------- version update

let updateManager: any = null;

export function setupUpdate(onReady?: () => void) {
  if (!isWechat) return;
  try {
    updateManager = wx.getUpdateManager?.();
    if (!updateManager) return;
    updateManager.onCheckForUpdate?.((res: any) => {
      if (res?.hasUpdate) console.info('[mimi] update available');
    });
    updateManager.onUpdateReady?.(() => {
      console.info('[mimi] update ready');
      onReady?.();
    });
    updateManager.onUpdateFailed?.(() => logError('update', 'update download failed'));
  } catch (error) {
    logError('update', error);
  }
}

export function promptApplyUpdate() {
  if (!isWechat || !updateManager) return;
  try {
    const apply = () => {
      try {
        updateManager?.applyUpdate?.();
      } catch (error) {
        logError('update-apply', error);
      }
    };
    if (typeof wx.showModal === 'function') {
      wx.showModal({
        title: '发现新版本',
        content: '新版本已准备好，重启后生效。',
        confirmText: '立即更新',
        cancelText: '稍后',
        success: (res: any) => {
          if (res?.confirm) apply();
        },
      });
    }
  } catch (error) {
    logError('update-prompt', error);
  }
}

// ---------------------------------------------------------------- privacy / info

export function setupPrivacy() {
  if (!isWechat || typeof wx.onNeedPrivacyAuthorization !== 'function') return;
  try {
    // The game currently stores only a local sound preference and local error
    // text; it never requests privacy-protected APIs. If a future feature does,
    // the platform will ask for authorization through this hook.
    wx.onNeedPrivacyAuthorization((resolve: any) => {
      try {
        if (typeof wx.showModal === 'function') {
          wx.showModal({
            title: '隐私保护提示',
            content: '本游戏仅在本机保存音效开关与错误日志，不会上传个人信息。继续游戏即表示同意。',
            confirmText: '同意',
            cancelText: '暂不',
            success: (res: any) => resolve({ event: res?.confirm ? 'agree' : 'disagree' }),
            fail: () => resolve({ event: 'disagree' }),
          });
        } else {
          resolve({ event: 'disagree' });
        }
      } catch {
        resolve({ event: 'disagree' });
      }
    });
  } catch (error) {
    logError('privacy', error);
  }
}

export function platformInfo() {
  return {
    wechat: isWechat,
    envVersion: getEnvVersion(),
    diagnostics: diagnosticsEnabled(),
    sdk: isWechat ? wx.getAppBaseInfo?.().SDKVersion || wx.getSystemInfoSync?.().SDKVersion || '' : 'web',
    device: isWechat ? wx.getDeviceInfo?.() || {} : { platform: 'web' },
    metrics: getMetrics(),
  };
}
