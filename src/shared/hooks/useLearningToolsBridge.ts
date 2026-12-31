import { useEffect, useRef } from '@lynx-js/react';
import { getNavigationModule } from './nativeBridge';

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

export function playShadowingTakeWithOptions(speed: number, fileName = ''): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.playShadowingTakeWithOptions === 'function') {
      mod.playShadowingTakeWithOptions(speed, fileName);
      return true;
    }
    return playShadowingTake();
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function saveShadowingFavoriteTake(fileName: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.saveShadowingFavoriteTake === 'function') {
      mod.saveShadowingFavoriteTake(fileName);
      return true;
    }
  } catch {
    // No-op outside Android host
  }
  return false;
}

export function deleteShadowingFavoriteTake(fileName: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.deleteShadowingFavoriteTake === 'function') {
      mod.deleteShadowingFavoriteTake(fileName);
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

export interface SharedContentPayload {
  text: string;
  subject: string;
}

export function getInitialSharedContent(): SharedContentPayload | null {
  try {
    if (typeof lynx !== 'undefined' && lynx.__globalProps) {
      const raw = (lynx.__globalProps as Record<string, unknown>).initialSharedContent;
      if (typeof raw === 'string' && raw.length > 0) {
        const parsed = JSON.parse(raw) as Partial<SharedContentPayload>;
        const text = typeof parsed?.text === 'string' ? parsed.text.trim() : '';
        const subject = typeof parsed?.subject === 'string' ? parsed.subject.trim() : '';
        if (text.length > 0 || subject.length > 0) {
          return { text, subject };
        }
      }
    }
  } catch {
    // No-op outside Android native host
  }
  return null;
}

export function useSharedContentListener(
  onShared: (payload: SharedContentPayload) => void,
): void {
  const ref = useRef(onShared);
  ref.current = onShared;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }
    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }
    const listener = (...args: unknown[]) => {
      try {
        const raw = typeof args[0] === 'string' ? args[0] : '';
        if (!raw) return;
        const parsed = JSON.parse(raw) as Partial<SharedContentPayload>;
        const text = typeof parsed?.text === 'string' ? parsed.text.trim() : '';
        const subject = typeof parsed?.subject === 'string' ? parsed.subject.trim() : '';
        if (text.length > 0 || subject.length > 0) {
          ref.current({ text, subject });
        }
      } catch {
        // Ignore malformed share payload
      }
    };
    emitter.addListener('onSharedContent', listener);
    return () => {
      emitter.removeListener('onSharedContent', listener);
    };
  }, []);
}

export function useNativeLogsAddedListener(
  onLogsAdded: (logsJson: string) => void,
): void {
  const ref = useRef(onLogsAdded);
  ref.current = onLogsAdded;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }
    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }
    const listener = (...args: unknown[]) => {
      const raw = typeof args[0] === 'string' ? args[0] : '';
      if (!raw) return;
      ref.current(raw);
    };
    emitter.addListener('onNativeLogsAdded', listener);
    return () => {
      emitter.removeListener('onNativeLogsAdded', listener);
    };
  }, []);
}

/* =====================================================================
 * Global LIFO Back-Overlay Stack (BottomSheets & Dialogs)
 * ===================================================================== */
