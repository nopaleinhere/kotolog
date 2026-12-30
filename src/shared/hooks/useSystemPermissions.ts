import { useEffect, useRef } from '@lynx-js/react';
import { getNavigationModule } from './nativeBridge';

let cachedOverlayGranted: boolean | null = null;
let cachedBatteryExempt: boolean | null = null;
let cachedDndGranted: boolean | null = null;
let cachedAppIcon: AppIconKey | null = null;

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
  if (cachedOverlayGranted !== null) {
    return cachedOverlayGranted;
  }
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
      const granted = args[0] === 'granted';
      cachedOverlayGranted = granted;
      handlerRef.current(granted);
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
  if (cachedBatteryExempt !== null) {
    return cachedBatteryExempt;
  }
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
      const granted = args[0] === 'granted';
      cachedBatteryExempt = granted;
      handlerRef.current(granted);
    };

    emitter.addListener('onBatteryOptimizationResult', listener);
    return () => {
      emitter.removeListener('onBatteryOptimizationResult', listener);
    };
  }, []);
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
 * Reads initial Do Not Disturb (DND) policy access permission state injected via globalProps.
 */
export function getInitialDndPermission(): boolean {
  if (cachedDndGranted !== null) {
    return cachedDndGranted;
  }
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
      const granted = args[0] === 'granted';
      cachedDndGranted = granted;
      handlerRef.current(granted);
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

export type AppIconKey = 'default' | 'light' | 'midnight' | 'sakura';

/**
 * Reads the active Android launcher icon alias key injected via globalProps.
 */
export function getInitialAppIcon(): AppIconKey {
  if (cachedAppIcon !== null) {
    return cachedAppIcon;
  }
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
      cachedAppIcon = iconKey;
      return true;
    }
  } catch {
    // No-op when running without native host module
  }
  return false;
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
