import { useEffect, useRef } from '@lynx-js/react';
import { getNavigationModule } from './nativeBridge';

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
