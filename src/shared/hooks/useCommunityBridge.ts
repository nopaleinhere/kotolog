import { useEffect, useRef } from '@lynx-js/react';
import { getNavigationModule } from './nativeBridge';

export function communitySyncPublicProfile(payloadJson: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.communitySyncPublicProfile === 'function') {
      mod.communitySyncPublicProfile(payloadJson);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function communityFetchLeaderboard(
  language: string,
  period: string,
  mode: string,
): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.communityFetchLeaderboard === 'function') {
      mod.communityFetchLeaderboard(language, period, mode);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function useCommunityListeners(handlers: {
  onProfileSyncResult?: (ok: boolean, message: string) => void;
  onLeaderboardResult?: (
    ok: boolean,
    entriesJson: string,
    currentUid: string,
    message: string,
  ) => void;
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
    const syncListener = (...args: unknown[]) => {
      ref.current.onProfileSyncResult?.(
        args[0] === true,
        typeof args[1] === 'string' ? args[1] : '',
      );
    };
    const boardListener = (...args: unknown[]) => {
      ref.current.onLeaderboardResult?.(
        args[0] === true,
        typeof args[1] === 'string' ? args[1] : '[]',
        typeof args[2] === 'string' ? args[2] : '',
        typeof args[3] === 'string' ? args[3] : '',
      );
    };
    emitter.addListener('onCommunityProfileSyncResult', syncListener);
    emitter.addListener('onCommunityLeaderboardResult', boardListener);
    return () => {
      emitter.removeListener('onCommunityProfileSyncResult', syncListener);
      emitter.removeListener('onCommunityLeaderboardResult', boardListener);
    };
  }, []);
}
