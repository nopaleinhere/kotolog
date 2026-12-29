import { useEffect, useRef, useState } from '@lynx-js/react';
import type { AppTheme, TabId } from '../types/immersion';
import { getNavigationModule } from './nativeBridge';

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
