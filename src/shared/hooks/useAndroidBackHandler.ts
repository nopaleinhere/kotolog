import { useEffect, useRef, useState } from '@lynx-js/react';

import type {
  AppTheme,
  ImmersionCategory,
  LanguageCode,
  MediaType,
  TabId,
  TimerMode,
} from '../types/immersion';

export type ProfileView = 'none' | 'profile' | 'edit-profile' | 'achievements';

export interface BackResolution {
  handled: boolean;
  nextProfileView: ProfileView;
  nextTab: TabId;
}

export interface SystemBarsConfig {
  statusBarColor: string;
  navigationBarColor: string;
  isLight: boolean;
}

export function getSystemBarsConfig(theme: AppTheme): SystemBarsConfig {
  if (theme === 'light') {
    return {
      statusBarColor: '#F1F5F9',
      navigationBarColor: '#FFFFFF',
      isLight: true,
    };
  }
  if (theme === 'midnight') {
    return {
      statusBarColor: '#050811',
      navigationBarColor: '#0C1222',
      isLight: false,
    };
  }
  return {
    statusBarColor: '#0B0F17',
    navigationBarColor: '#131A26',
    isLight: false,
  };
}

/**
 * Pure navigation stack resolver for Android hardware/gesture back presses:
 * AchievementsModal -> Profile -> active tab -> Beranda -> allow OS exit.
 */
export function resolveBackStep(profileView: ProfileView, activeTab: TabId): BackResolution {
  if (profileView === 'achievements' || profileView === 'edit-profile') {
    return { handled: true, nextProfileView: 'profile', nextTab: activeTab };
  }
  if (profileView === 'profile') {
    return { handled: true, nextProfileView: 'none', nextTab: activeTab };
  }
  if (activeTab !== 'dashboard') {
    return { handled: true, nextProfileView: 'none', nextTab: 'dashboard' };
  }
  return { handled: false, nextProfileView: 'none', nextTab: 'dashboard' };
}

interface KotoLogNavigationNativeModule {
  setCanGoBack?: (canGoBack: boolean) => void;
  exitApp?: () => void;
  setSystemBars?: (statusBarColor: string, navigationBarColor: string, isLight: boolean) => void;
  requestNotificationPermission?: () => void;
  requestOverlayPermission?: () => void;
  requestBatteryOptimizationExemption?: () => void;
  requestDndPermission?: () => void;
  setFocusModeDnd?: (active: boolean) => void;
  playTimerSound?: (kind: 'complete' | 'save') => void;
  setAmbientSound?: (soundType: string, volume: number) => void;
  stopAmbientSound?: () => void;
  hideKeyboard?: () => void;
  setAppIcon?: (iconKey: AppIconKey) => void;
  fetchGitHubReleases?: (url: string) => void;
  fetchDictionaryLookup?: (url: string) => void;
  downloadAndInstallApk?: (url: string, fileName: string) => void;
  testDailyReminder?: () => void;
  exportBackupFile?: (fileName: string, mimeType: string, content: string) => void;
  pickBackupFile?: () => void;
  shareWrappedCard?: (payloadJson: string) => void;
  pickAvatar?: (source: 'gallery' | 'camera') => void;
  cloudAuthGetUser?: () => void;
  cloudAuthSignIn?: (email: string, password: string) => void;
  cloudAuthSignInWithProvider?: (provider: 'google' | 'github') => void;
  cloudAuthSignUp?: (email: string, password: string) => void;
  cloudAuthSignOut?: () => void;
  cloudSyncPull?: () => void;
  cloudSyncPush?: (stateJson: string, logCount: number, schemaVersion: number) => void;
  checkAnkiDroidStatus?: () => void;
  requestAnkiDroidPermission?: () => void;
  sendToAnkiDroid?: (
    front: string,
    back: string,
    deckName: string,
    tagsCsv: string,
    languageCode: string,
    includeAudio: boolean,
    speechText: string,
  ) => void;
  openAnkiDroidApp?: () => void;
  previewAnkiPronunciation?: (text: string, languageCode: string) => void;
  checkMediaDetectPermission?: () => void;
  openMediaDetectSettings?: () => void;
  scanActiveMedia?: () => void;
  checkShadowingStatus?: () => void;
  requestShadowingMicPermission?: () => void;
  startShadowingRecord?: (languageCode: string) => void;
  stopShadowingRecord?: () => void;
  playShadowingTake?: () => void;
  stopShadowingPlay?: () => void;
  deleteShadowingTake?: () => void;
  openExternalUrl?: (url: string) => void;
  openOemBackgroundSettings?: (appDetailsOnly: boolean) => void;
  updateTimerNotification?: (
    active: boolean,
    running: boolean,
    elapsedSeconds: number,
    label: string,
    metaJson: string,
    isCountdown: boolean,
    countdownTargetSeconds: number,
  ) => void;
}

function getNavigationModule(): KotoLogNavigationNativeModule | undefined {
  if (typeof NativeModules === 'undefined') return undefined;
  return NativeModules?.KotoLogNavigation as KotoLogNavigationNativeModule | undefined;
}

/**
 * Syncs Android status bar & navigation bar colors and icon appearance with the active app theme.
 */
export function useSystemBars(theme: AppTheme): void {
  useEffect(() => {
    try {
      const cfg = getSystemBarsConfig(theme);
      getNavigationModule()?.setSystemBars?.(
        cfg.statusBarColor,
        cfg.navigationBarColor,
        cfg.isLight,
      );
    } catch {
      // No-op when running inside hosts without KotoLogNavigation (e.g. Lynx Explorer)
    }
  }, [theme]);
}

/**
 * Subscribes to Lynx's `GlobalEventEmitter` `onBackPress` event emitted by Android's
 * `OnBackPressedDispatcher` and syncs `canGoBack` for predictive back support.
 */
export function useAndroidBackHandler(canGoBack: boolean, onBackPress: () => boolean): void {
  const handlerRef = useRef(onBackPress);
  handlerRef.current = onBackPress;

  useEffect(() => {
    try {
      getNavigationModule()?.setCanGoBack?.(canGoBack);
    } catch {
      // No-op when running in hosts without KotoLogNavigation (e.g. Lynx Explorer)
    }
  }, [canGoBack]);

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }

    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }

    const listener = () => {
      const handled = handlerRef.current();
      if (!handled) {
        try {
          getNavigationModule()?.exitApp?.();
        } catch {
          // Ignore when native module is absent
        }
      }
    };

    emitter.addListener('onBackPress', listener);
    return () => {
      emitter.removeListener('onBackPress', listener);
    };
  }, []);
}

export type AmbientSoundType = 'off' | 'claude_fm' | 'lofi' | 'rain' | 'cafe' | 'brown';

export function setSystemAmbientSound(sound: AmbientSoundType, volume: number): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.setAmbientSound === 'function') {
      mod.setAmbientSound(sound, Math.max(0, Math.min(1, volume)));
      return true;
    }
  } catch {
    // No-op outside Android native host
  }
  return false;
}

export function stopSystemAmbientSound(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.stopAmbientSound === 'function') {
      mod.stopAmbientSound();
      return true;
    }
  } catch {
    // No-op outside Android native host
  }
  return false;
}

/**
 * Triggers Android's native system notification permission dialog when running in the Android host.
 * Returns true if the native call was dispatched, or false if unavailable (e.g. unit tests/web).
 */
export function requestSystemNotificationPermission(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.requestNotificationPermission === 'function') {
      mod.requestNotificationPermission();
      return true;
    }
  } catch {
    // No-op when running without native host module
  }
  return false;
}

/**
 * Listens for native Android `onNotificationPermissionResult` events (`'granted'` | `'denied'`).
 */
export function useNotificationPermissionListener(onResult: (granted: boolean) => void): void {
  const handlerRef = useRef(onResult);
  handlerRef.current = onResult;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }

    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }

    const listener = (...args: unknown[]) => {
      handlerRef.current(args[0] === 'granted');
    };

    emitter.addListener('onNotificationPermissionResult', listener);
    return () => {
      emitter.removeListener('onNotificationPermissionResult', listener);
    };
  }, []);
}

/**
 * Reads initial overlay permission state injected via Lynx globalProps on launch.
 */
export function getInitialOverlayPermission(): boolean {
  try {
    if (typeof lynx !== 'undefined' && lynx.__globalProps) {
      return (lynx.__globalProps as Record<string, unknown>).overlayPermissionGranted === true;
    }
  } catch {
    // Fallback to false when running outside Android native host
  }
  return false;
}

/**
 * Opens Android's "Display over other apps" settings page for KotoLog.
 */
export function requestSystemOverlayPermission(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.requestOverlayPermission === 'function') {
      mod.requestOverlayPermission();
      return true;
    }
  } catch {
    // No-op when running without native host module
  }
  return false;
}

/**
 * Listens for native Android `onOverlayPermissionResult` events (`'granted'` | `'denied'`).
 */
export function useOverlayPermissionListener(onResult: (granted: boolean) => void): void {
  const handlerRef = useRef(onResult);
  handlerRef.current = onResult;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }

    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }

    const listener = (...args: unknown[]) => {
      handlerRef.current(args[0] === 'granted');
    };

    emitter.addListener('onOverlayPermissionResult', listener);
    return () => {
      emitter.removeListener('onOverlayPermissionResult', listener);
    };
  }, []);
}

/**
 * Reads initial battery optimization exemption state injected via Lynx globalProps on launch.
 */
export function getInitialBatteryOptimizationIgnored(): boolean {
  try {
    if (typeof lynx !== 'undefined' && lynx.__globalProps) {
      return (lynx.__globalProps as Record<string, unknown>).batteryOptimizationIgnored === true;
    }
  } catch {
    // Fallback to false when running outside Android native host
  }
  return false;
}

/**
 * Requests Android battery optimization exemption so background timer notifications survive Recents swipe.
 */
export function requestSystemBatteryOptimizationExemption(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.requestBatteryOptimizationExemption === 'function') {
      mod.requestBatteryOptimizationExemption();
      return true;
    }
  } catch {
    // No-op when running without native host module
  }
  return false;
}

/**
 * Listens for native Android `onBatteryOptimizationResult` events (`'granted'` | `'denied'`).
 */
export function useBatteryOptimizationListener(onResult: (granted: boolean) => void): void {
  const handlerRef = useRef(onResult);
  handlerRef.current = onResult;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }

    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }

    const listener = (...args: unknown[]) => {
      handlerRef.current(args[0] === 'granted');
    };

    emitter.addListener('onBatteryOptimizationResult', listener);
    return () => {
      emitter.removeListener('onBatteryOptimizationResult', listener);
    };
  }, []);
}

/**
 * Reads initial Android launcher shortcut action injected via globalProps on cold launch.
 */
export function getInitialShortcutAction(): string | null {
  try {
    if (typeof lynx !== 'undefined' && lynx.__globalProps) {
      const val = (lynx.__globalProps as Record<string, unknown>).initialShortcutAction;
      return typeof val === 'string' && val.length > 0 ? val : null;
    }
  } catch {
    // Fallback to null outside native host
  }
  return null;
}

/**
 * Listens for warm launcher shortcut intents forwarded as `onShortcutAction` global events.
 */
export function useShortcutActionListener(onAction: (action: string) => void): void {
  const handlerRef = useRef(onAction);
  handlerRef.current = onAction;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }

    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }

    const listener = (...args: unknown[]) => {
      if (typeof args[0] === 'string' && args[0].length > 0) {
        handlerRef.current(args[0]);
      }
    };

    emitter.addListener('onShortcutAction', listener);
    return () => {
      emitter.removeListener('onShortcutAction', listener);
    };
  }, []);
}

export interface ActiveLiveTimerSnapshot {
  active: boolean;
  running: boolean;
  elapsedSeconds: number;
  language?: LanguageCode;
  category?: ImmersionCategory;
  media?: MediaType;
  title?: string;
  activity?: string;
  notes?: string;
  timerMode?: TimerMode;
  countdownTargetSeconds?: number;
}

/**
 * Reads an active background timer snapshot injected by Android when re-opening
 * the app after it was closed/swiped from Recent Apps.
 */
export function getInitialActiveLiveTimer(): ActiveLiveTimerSnapshot | null {
  try {
    if (typeof lynx !== 'undefined' && lynx.__globalProps) {
      const raw = (lynx.__globalProps as Record<string, unknown>).activeLiveTimer;
      if (typeof raw === 'string' && raw.length > 0) {
        const parsed = JSON.parse(raw) as Partial<ActiveLiveTimerSnapshot>;
        if (parsed && parsed.active === true) {
          return {
            active: true,
            running: parsed.running === true,
            elapsedSeconds: Math.max(0, Number(parsed.elapsedSeconds) || 0),
            language: parsed.language,
            category: parsed.category,
            media: parsed.media,
            title: typeof parsed.title === 'string' ? parsed.title : '',
            activity: typeof parsed.activity === 'string' ? parsed.activity : '',
            notes: typeof parsed.notes === 'string' ? parsed.notes : '',
            timerMode: parsed.timerMode === 'countdown' ? 'countdown' : 'stopwatch',
            countdownTargetSeconds:
              typeof parsed.countdownTargetSeconds === 'number' && parsed.countdownTargetSeconds > 0
                ? parsed.countdownTargetSeconds
                : undefined,
          };
        }
      }
    }
  } catch {
    // Fallback to null outside Android native host
  }
  return null;
}

export function openExternalUrl(url: string): boolean {
  if (!url || !url.trim()) return false;
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.openExternalUrl === 'function') {
      mod.openExternalUrl(url.trim());
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const win = (globalThis as unknown as { open?: (u: string, target?: string) => void });
    if (typeof win.open === 'function') {
      win.open(url.trim(), '_blank');
      return true;
    }
  } catch {
    // Ignore restricted environments
  }
  return false;
}

export interface NativeDeviceInfo {
  manufacturer: string;
  brand: string;
  model: string;
  display: string;
  sdkInt: number;
}

export function getNativeDeviceInfo(): NativeDeviceInfo {
  try {
    if (typeof lynx !== 'undefined' && lynx.__globalProps) {
      const props = lynx.__globalProps as Record<string, unknown>;
      return {
        manufacturer: typeof props.deviceManufacturer === 'string' ? props.deviceManufacturer : '',
        brand: typeof props.deviceBrand === 'string' ? props.deviceBrand : '',
        model: typeof props.deviceModel === 'string' ? props.deviceModel : '',
        display: typeof props.deviceDisplay === 'string' ? props.deviceDisplay : '',
        sdkInt: typeof props.sdkInt === 'number' ? props.sdkInt : 0,
      };
    }
  } catch {
    // Fallback outside native host
  }
  return {
    manufacturer: '',
    brand: '',
    model: '',
    display: '',
    sdkInt: 0,
  };
}

export function openSystemOemBackgroundSettings(appDetailsOnly = false): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.openOemBackgroundSettings === 'function') {
      mod.openOemBackgroundSettings(appDetailsOnly);
      return true;
    }
  } catch {
    // No-op outside native host
  }
  return false;
}

/**
 * Syncs the live immersion timer status-bar notification with Android's Foreground Service.
 */
export function syncTimerNotification(
  active: boolean,
  running: boolean,
  elapsedSeconds: number,
  label: string,
  metaJson = '',
  isCountdown = false,
  countdownTargetSeconds = 0,
): void {
  try {
    getNavigationModule()?.updateTimerNotification?.(
      active,
      running,
      elapsedSeconds,
      label,
      metaJson,
      isCountdown,
      countdownTargetSeconds,
    );
  } catch {
    // No-op when running outside Android native host
  }
}

export type TimerNotificationAction =
  | 'toggle'
  | 'reset'
  | 'save'
  | 'start_countdown'
  | 'start_stopwatch';

/**
 * Listens for action button taps (`Jeda`/`Lanjut`, `Reset`, `Simpan`) from the timer notification
 * and countdown start events from the countdown widget.
 */
export function useTimerNotificationActionListener(
  onAction: (action: TimerNotificationAction, elapsedSeconds: number) => void,
): void {
  const handlerRef = useRef(onAction);
  handlerRef.current = onAction;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }

    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }

    const listener = (...args: unknown[]) => {
      const action = args[0];
      const elapsedSeconds = typeof args[1] === 'number' ? args[1] : Number(args[1]) || 0;
      if (
        action === 'toggle' ||
        action === 'reset' ||
        action === 'save' ||
        action === 'start_countdown' ||
        action === 'start_stopwatch'
      ) {
        handlerRef.current(action, elapsedSeconds);
      }
    };

    emitter.addListener('onTimerNotificationAction', listener);
    return () => {
      emitter.removeListener('onTimerNotificationAction', listener);
    };
  }, []);
}

/**
 * Reads initial Do Not Disturb (DND) policy access permission state injected via globalProps.
 */
export function getInitialDndPermission(): boolean {
  try {
    if (typeof lynx !== 'undefined' && lynx.__globalProps) {
      return (lynx.__globalProps as Record<string, unknown>).dndPermissionGranted === true;
    }
  } catch {
    // Fallback to false outside Android native host
  }
  return false;
}

/**
 * Opens Android's Do Not Disturb access settings so Focus Mode can silence notifications.
 */
export function requestSystemDndPermission(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.requestDndPermission === 'function') {
      mod.requestDndPermission();
      return true;
    }
  } catch {
    // No-op when running without native host module
  }
  return false;
}

/**
 * Listens for native Android `onDndPermissionResult` events (`'granted'` | `'denied'`).
 */
export function useDndPermissionListener(onResult: (granted: boolean) => void): void {
  const handlerRef = useRef(onResult);
  handlerRef.current = onResult;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }

    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }

    const listener = (...args: unknown[]) => {
      handlerRef.current(args[0] === 'granted');
    };

    emitter.addListener('onDndPermissionResult', listener);
    return () => {
      emitter.removeListener('onDndPermissionResult', listener);
    };
  }, []);
}

/**
 * Enables or restores Android Do Not Disturb (priority interruption filter) during Focus Mode.
 */
export function setSystemFocusDnd(active: boolean): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.setFocusModeDnd === 'function') {
      mod.setFocusModeDnd(active);
      return true;
    }
  } catch {
    // No-op when running without native host module
  }
  return false;
}

/**
 * Plays a short native Android tone when a countdown completes or a Live Timer session is saved.
 * Respects silent/vibrate ringer mode on the native side.
 */
export function playSystemTimerSound(kind: 'complete' | 'save'): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.playTimerSound === 'function') {
      mod.playTimerSound(kind);
      return true;
    }
  } catch {
    // No-op when running without native host module
  }
  return false;
}

export type AppIconKey = 'default' | 'light' | 'midnight' | 'sakura';

/**
 * Reads the active Android launcher icon alias key injected via globalProps.
 */
export function getInitialAppIcon(): AppIconKey {
  try {
    if (typeof lynx !== 'undefined' && lynx.__globalProps) {
      const value = (lynx.__globalProps as Record<string, unknown>).activeAppIcon;
      if (value === 'light' || value === 'midnight' || value === 'sakura' || value === 'default') {
        return value;
      }
    }
  } catch {
    // Fallback to default outside Android native host
  }
  return 'default';
}

/**
 * Switches the Android launcher icon using `<activity-alias>` components.
 */
export function setSystemAppIcon(iconKey: AppIconKey): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.setAppIcon === 'function') {
      mod.setAppIcon(iconKey);
      return true;
    }
  } catch {
    // No-op when running without native host module
  }
  return false;
}

export interface NativeHttpResponse {
  status: number;
  body: string;
}

/**
 * Fetches GitHub Releases JSON via Android's native `HttpURLConnection` bridge,
 * since Lynx Android does not ship a built-in `LynxHttpService` for `fetch()`.
 * Returns `null` when the native bridge is unavailable (e.g. unit tests/web).
 */
export function fetchGitHubReleasesNative(url: string): Promise<NativeHttpResponse | null> {
  try {
    const mod = getNavigationModule();
    if (!mod || typeof mod.fetchGitHubReleases !== 'function') {
      return Promise.resolve(null);
    }
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return Promise.resolve(null);
    }
    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      let settled = false;
      const cleanup = () => {
        try {
          emitter.removeListener('onGitHubReleasesResult', listener);
        } catch {
          // Ignore cleanup errors
        }
      };

      const timeout = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve({ status: 0, body: 'Timeout' });
      }, 12000);

      const listener = (...args: unknown[]) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        cleanup();
        const status = typeof args[0] === 'number' ? args[0] : Number(args[0]) || 0;
        const body = typeof args[1] === 'string' ? args[1] : String(args[1] ?? '');
        resolve({ status, body });
      };

      emitter.addListener('onGitHubReleasesResult', listener);
      mod.fetchGitHubReleases?.(url);
    });
  } catch {
    return Promise.resolve(null);
  }
}

/**
 * Fetches dictionary JSON (Jisho / Wiktionary / Free Dictionary) via Android native
 * `HttpURLConnection` bridge (allowlisted hosts only).
 */
export function fetchDictionaryLookupNative(url: string): Promise<NativeHttpResponse | null> {
  try {
    const mod = getNavigationModule();
    if (!mod || typeof mod.fetchDictionaryLookup !== 'function') {
      return Promise.resolve(null);
    }
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return Promise.resolve(null);
    }
    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      let settled = false;
      const cleanup = () => {
        try {
          emitter.removeListener('onDictionaryLookupResult', listener);
        } catch {
          // Ignore cleanup errors
        }
      };

      const timeout = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve({ status: 0, body: 'Timeout' });
      }, 12000);

      const listener = (...args: unknown[]) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        cleanup();
        const status = typeof args[0] === 'number' ? args[0] : Number(args[0]) || 0;
        const body = typeof args[1] === 'string' ? args[1] : String(args[1] ?? '');
        resolve({ status, body });
      };

      emitter.addListener('onDictionaryLookupResult', listener);
      mod.fetchDictionaryLookup?.(url);
    });
  } catch {
    return Promise.resolve(null);
  }
}

export interface ApkDownloadProgress {
  status: 'downloading' | 'installing' | 'permission_required' | 'error';
  progress: number;
  message: string;
}

/**
 * Downloads an APK directly inside the app and launches Android's installer (OTA-style).
 */
export function downloadAndInstallSystemApk(url: string, fileName: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.downloadAndInstallApk === 'function') {
      mod.downloadAndInstallApk(url, fileName);
      return true;
    }
  } catch {
    // No-op when running without native host module
  }
  return false;
}

/**
 * Listens for native Android `onApkDownloadProgress` updates.
 */
export function useApkDownloadProgressListener(
  onProgress: (event: ApkDownloadProgress) => void,
): void {
  const handlerRef = useRef(onProgress);
  handlerRef.current = onProgress;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }
    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }
    const listener = (...args: unknown[]) => {
      const status = args[0];
      if (
        status === 'downloading' ||
        status === 'installing' ||
        status === 'permission_required' ||
        status === 'error'
      ) {
        const progress = typeof args[1] === 'number' ? args[1] : Number(args[1]) || 0;
        const message = typeof args[2] === 'string' ? args[2] : '';
        handlerRef.current({ status, progress, message });
      }
    };
    emitter.addListener('onApkDownloadProgress', listener);
    return () => {
      emitter.removeListener('onApkDownloadProgress', listener);
    };
  }, []);
}

/**
 * Sends an immediate test daily-reminder notification on Android.
 */
export function sendTestDailyReminder(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.testDailyReminder === 'function') {
      mod.testDailyReminder();
      return true;
    }
  } catch {
    // No-op when running without native host module
  }
  return false;
}

export function exportSystemBackupFile(
  fileName: string,
  mimeType: string,
  content: string,
): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.exportBackupFile === 'function') {
      mod.exportBackupFile(fileName, mimeType, content);
      return true;
    }
  } catch {
    // No-op when running without native host module
  }
  return false;
}

export function pickSystemBackupFile(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.pickBackupFile === 'function') {
      mod.pickBackupFile();
      return true;
    }
  } catch {
    // No-op when running without native host module
  }
  return false;
}

export function useBackupEventsListener(handlers: {
  onExportResult: (ok: boolean, message: string) => void;
  onFilePicked: (ok: boolean, fileName: string, contentOrError: string) => void;
}): void {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }
    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }
    const exportListener = (...args: unknown[]) => {
      const ok = args[0] === true;
      const message = typeof args[1] === 'string' ? args[1] : '';
      ref.current.onExportResult(ok, message);
    };
    const pickListener = (...args: unknown[]) => {
      const ok = args[0] === true;
      const fileName = typeof args[1] === 'string' ? args[1] : '';
      const contentOrError = typeof args[2] === 'string' ? args[2] : '';
      ref.current.onFilePicked(ok, fileName, contentOrError);
    };
    emitter.addListener('onBackupExportResult', exportListener);
    emitter.addListener('onBackupFilePicked', pickListener);
    return () => {
      emitter.removeListener('onBackupExportResult', exportListener);
      emitter.removeListener('onBackupFilePicked', pickListener);
    };
  }, []);
}

export function shareSystemWrappedCard(payloadJson: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.shareWrappedCard === 'function') {
      mod.shareWrappedCard(payloadJson);
      return true;
    }
  } catch {
    // No-op when running without native host module
  }
  return false;
}

export function useWrappedShareResultListener(
  onResult: (ok: boolean, message: string) => void,
): void {
  const ref = useRef(onResult);
  ref.current = onResult;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }
    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }
    const listener = (...args: unknown[]) => {
      ref.current(args[0] === true, typeof args[1] === 'string' ? args[1] : '');
    };
    emitter.addListener('onWrappedShareResult', listener);
    return () => {
      emitter.removeListener('onWrappedShareResult', listener);
    };
  }, []);
}

export function pickSystemAvatar(source: 'gallery' | 'camera'): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.pickAvatar === 'function') {
      mod.pickAvatar(source);
      return true;
    }
  } catch {
    // No-op when running without native host module
  }
  return false;
}

export function useAvatarPickedListener(
  onPicked: (ok: boolean, dataUriOrError: string) => void,
): void {
  const ref = useRef(onPicked);
  ref.current = onPicked;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }
    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }
    const listener = (...args: unknown[]) => {
      ref.current(args[0] === true, typeof args[1] === 'string' ? args[1] : '');
    };
    emitter.addListener('onAvatarPicked', listener);
    return () => {
      emitter.removeListener('onAvatarPicked', listener);
    };
  }, []);
}

export function cloudAuthGetUser(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.cloudAuthGetUser === 'function') {
      mod.cloudAuthGetUser();
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function cloudAuthSignIn(email: string, password: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.cloudAuthSignIn === 'function') {
      mod.cloudAuthSignIn(email, password);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function cloudAuthSignInWithProvider(provider: 'google' | 'github'): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.cloudAuthSignInWithProvider === 'function') {
      mod.cloudAuthSignInWithProvider(provider);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function cloudAuthSignUp(email: string, password: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.cloudAuthSignUp === 'function') {
      mod.cloudAuthSignUp(email, password);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function cloudAuthSignOut(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.cloudAuthSignOut === 'function') {
      mod.cloudAuthSignOut();
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function cloudSyncPull(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.cloudSyncPull === 'function') {
      mod.cloudSyncPull();
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function cloudSyncPush(
  stateJson: string,
  logCount: number,
  schemaVersion: number,
): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.cloudSyncPush === 'function') {
      mod.cloudSyncPush(stateJson, logCount, schemaVersion);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function useCloudSyncListeners(handlers: {
  onAuthState: (signedIn: boolean, email: string, message: string) => void;
  onPullResult: (ok: boolean, stateJson: string, updatedAt: string, message: string) => void;
  onPushResult: (ok: boolean, updatedAt: string, message: string) => void;
}): void {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }
    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }
    const authListener = (...args: unknown[]) => {
      ref.current.onAuthState(
        args[0] === true,
        typeof args[1] === 'string' ? args[1] : '',
        typeof args[2] === 'string' ? args[2] : '',
      );
    };
    const pullListener = (...args: unknown[]) => {
      ref.current.onPullResult(
        args[0] === true,
        typeof args[1] === 'string' ? args[1] : '',
        typeof args[2] === 'string' ? args[2] : '',
        typeof args[3] === 'string' ? args[3] : '',
      );
    };
    const pushListener = (...args: unknown[]) => {
      ref.current.onPushResult(
        args[0] === true,
        typeof args[1] === 'string' ? args[1] : '',
        typeof args[2] === 'string' ? args[2] : '',
      );
    };
    emitter.addListener('onCloudAuthState', authListener);
    emitter.addListener('onCloudSyncPullResult', pullListener);
    emitter.addListener('onCloudSyncPushResult', pushListener);
    return () => {
      emitter.removeListener('onCloudAuthState', authListener);
      emitter.removeListener('onCloudSyncPullResult', pullListener);
      emitter.removeListener('onCloudSyncPushResult', pushListener);
    };
  }, []);
}

export function getInitialNetworkOnline(): boolean {
  try {
    if (typeof lynx !== 'undefined' && lynx.__globalProps) {
      const flag = (lynx.__globalProps as Record<string, unknown>).isNetworkOnline;
      if (typeof flag === 'boolean') return flag;
    }
  } catch {
    // Ignore outside Lynx native runtime
  }
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
}

export function useNetworkStatusListener(onChange: (online: boolean) => void): void {
  const ref = useRef(onChange);
  ref.current = onChange;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }
    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }
    const listener = (...args: unknown[]) => {
      ref.current(args[0] === true);
    };
    emitter.addListener('onNetworkStatusChanged', listener);
    return () => {
      emitter.removeListener('onNetworkStatusChanged', listener);
    };
  }, []);
}

/**
 * Dismisses the Android soft keyboard and clears focus from active inputs.
 */
export function hideSystemKeyboard(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.hideKeyboard === 'function') {
      mod.hideKeyboard();
      return true;
    }
  } catch {
    // No-op when running without native host module
  }
  return false;
}

export function checkAnkiDroidStatus(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.checkAnkiDroidStatus === 'function') {
      mod.checkAnkiDroidStatus();
      return true;
    }
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function requestAnkiDroidPermission(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.requestAnkiDroidPermission === 'function') {
      mod.requestAnkiDroidPermission();
      return true;
    }
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function sendToAnkiDroid(
  front: string,
  back: string,
  deckName: string,
  tagsCsv: string,
  languageCode = 'ja',
  includeAudio = true,
  speechText = '',
): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.sendToAnkiDroid === 'function') {
      mod.sendToAnkiDroid(
        front,
        back,
        deckName,
        tagsCsv,
        languageCode,
        includeAudio,
        speechText,
      );
      return true;
    }
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function openAnkiDroidApp(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.openAnkiDroidApp === 'function') {
      mod.openAnkiDroidApp();
      return true;
    }
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function previewAnkiPronunciation(text: string, languageCode = 'ja'): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.previewAnkiPronunciation === 'function') {
      mod.previewAnkiPronunciation(text, languageCode);
      return true;
    }
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function useAnkiMiningListener(handlers: {
  onStatus: (installed: boolean, permitted: boolean) => void;
  onResult: (ok: boolean, status: string, message: string) => void;
}): void {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }
    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }
    const statusListener = (...args: unknown[]) => {
      ref.current.onStatus(args[0] === true, args[1] === true);
    };
    const resultListener = (...args: unknown[]) => {
      ref.current.onResult(
        args[0] === true,
        typeof args[1] === 'string' ? args[1] : '',
        typeof args[2] === 'string' ? args[2] : '',
      );
    };
    emitter.addListener('onAnkiDroidStatus', statusListener);
    emitter.addListener('onAnkiDroidResult', resultListener);
    return () => {
      emitter.removeListener('onAnkiDroidStatus', statusListener);
      emitter.removeListener('onAnkiDroidResult', resultListener);
    };
  }, []);
}

export function checkMediaDetectPermission(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.checkMediaDetectPermission === 'function') {
      mod.checkMediaDetectPermission();
      return true;
    }
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function openMediaDetectSettings(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.openMediaDetectSettings === 'function') {
      mod.openMediaDetectSettings();
      return true;
    }
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function scanActiveMedia(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.scanActiveMedia === 'function') {
      mod.scanActiveMedia();
      return true;
    }
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function useMediaDetectListener(handlers: {
  onPermission: (granted: boolean) => void;
  onDetected: (session: {
    active: boolean;
    title: string;
    artist: string;
    packageName: string;
    isPlaying: boolean;
    durationSeconds: number;
    positionSeconds: number;
  }) => void;
}): void {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }
    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }
    const permListener = (...args: unknown[]) => {
      ref.current.onPermission(args[0] === true);
    };
    const mediaListener = (...args: unknown[]) => {
      ref.current.onDetected({
        active: args[0] === true,
        title: typeof args[1] === 'string' ? args[1] : '',
        artist: typeof args[2] === 'string' ? args[2] : '',
        packageName: typeof args[3] === 'string' ? args[3] : '',
        isPlaying: args[4] === true,
        durationSeconds: typeof args[5] === 'number' ? args[5] : 0,
        positionSeconds: typeof args[6] === 'number' ? args[6] : 0,
      });
    };
    emitter.addListener('onMediaDetectPermission', permListener);
    emitter.addListener('onMediaDetected', mediaListener);
    return () => {
      emitter.removeListener('onMediaDetectPermission', permListener);
      emitter.removeListener('onMediaDetected', mediaListener);
    };
  }, []);
}

export function checkShadowingStatus(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.checkShadowingStatus === 'function') {
      mod.checkShadowingStatus();
      return true;
    }
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function requestShadowingMicPermission(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.requestShadowingMicPermission === 'function') {
      mod.requestShadowingMicPermission();
      return true;
    }
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function startShadowingRecord(languageCode = 'ja'): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.startShadowingRecord === 'function') {
      mod.startShadowingRecord(languageCode);
      return true;
    }
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function stopShadowingRecord(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.stopShadowingRecord === 'function') {
      mod.stopShadowingRecord();
      return true;
    }
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function playShadowingTake(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.playShadowingTake === 'function') {
      mod.playShadowingTake();
      return true;
    }
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function stopShadowingPlay(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.stopShadowingPlay === 'function') {
      mod.stopShadowingPlay();
      return true;
    }
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function deleteShadowingTake(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.deleteShadowingTake === 'function') {
      mod.deleteShadowingTake();
      return true;
    }
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function useShadowingAudioListener(
  onStatus: (status: {
    hasMicPermission: boolean;
    hasRecording: boolean;
    isRecording: boolean;
    isPlaying: boolean;
    durationSeconds: number;
    message: string;
    transcript: string;
    isTranscribing: boolean;
  }) => void,
): void {
  const ref = useRef(onStatus);
  ref.current = onStatus;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }
    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }
    const listener = (...args: unknown[]) => {
      ref.current({
        hasMicPermission: args[0] === true,
        hasRecording: args[1] === true,
        isRecording: args[2] === true,
        isPlaying: args[3] === true,
        durationSeconds: typeof args[4] === 'number' ? args[4] : 0,
        message: typeof args[5] === 'string' ? args[5] : '',
        transcript: typeof args[6] === 'string' ? args[6] : '',
        isTranscribing: args[7] === true,
      });
    };
    emitter.addListener('onShadowingAudioStatus', listener);
    return () => {
      emitter.removeListener('onShadowingAudioStatus', listener);
    };
  }, []);
}

/* =====================================================================
 * Global LIFO Back-Overlay Stack (BottomSheets & Dialogs)
 * ===================================================================== */

interface BackOverlayEntry {
  id: number;
  handler: () => void;
}

let nextBackOverlayId = 1;
const backOverlayStack: BackOverlayEntry[] = [];
const backOverlayListeners = new Set<() => void>();

function notifyBackOverlayListeners() {
  for (const listener of backOverlayListeners) {
    listener();
  }
}

export function useBackDismissable(active: boolean, onDismiss: () => void): void {
  const ref = useRef(onDismiss);
  ref.current = onDismiss;

  useEffect(() => {
    if (!active) return;
    const entry: BackOverlayEntry = {
      id: nextBackOverlayId++,
      handler: () => ref.current(),
    };
    backOverlayStack.push(entry);
    notifyBackOverlayListeners();
    return () => {
      const idx = backOverlayStack.indexOf(entry);
      if (idx !== -1) {
        backOverlayStack.splice(idx, 1);
        notifyBackOverlayListeners();
      }
    };
  }, [active]);
}

export function consumeTopBackOverlay(): boolean {
  if (backOverlayStack.length === 0) return false;
  const top = backOverlayStack[backOverlayStack.length - 1];
  top.handler();
  return true;
}

export function useHasBackOverlay(): boolean {
  const [hasOverlay, setHasOverlay] = useState(() => backOverlayStack.length > 0);
  useEffect(() => {
    const sync = () => setHasOverlay(backOverlayStack.length > 0);
    sync();
    backOverlayListeners.add(sync);
    return () => {
      backOverlayListeners.delete(sync);
    };
  }, []);
  return hasOverlay;
}
