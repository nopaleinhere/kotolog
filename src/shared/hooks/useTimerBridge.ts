import { useEffect, useRef } from '@lynx-js/react';
import type { ImmersionCategory, LanguageCode, MediaType, TimerMode } from '../types/immersion';
import { getNavigationModule } from './nativeBridge';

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
