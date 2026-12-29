import { useEffect, useRef } from '@lynx-js/react';
import { getNavigationModule } from './nativeBridge';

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
