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

export function communityFetchFeed(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.communityFetchFeed === 'function') {
      mod.communityFetchFeed();
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function communityCreatePost(payloadJson: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.communityCreatePost === 'function') {
      mod.communityCreatePost(payloadJson);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function communityDeletePost(postId: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.communityDeletePost === 'function') {
      mod.communityDeletePost(postId);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function communityToggleCheer(postId: string, emoji: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.communityToggleCheer === 'function') {
      mod.communityToggleCheer(postId, emoji);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function communitySubmitReport(payloadJson: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.communitySubmitReport === 'function') {
      mod.communitySubmitReport(payloadJson);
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
  onFeedResult?: (
    ok: boolean,
    postsJson: string,
    currentUid: string,
    message: string,
  ) => void;
  onPostActionResult?: (ok: boolean, action: string, message: string) => void;
  onReportResult?: (ok: boolean, message: string) => void;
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
    const feedListener = (...args: unknown[]) => {
      ref.current.onFeedResult?.(
        args[0] === true,
        typeof args[1] === 'string' ? args[1] : '[]',
        typeof args[2] === 'string' ? args[2] : '',
        typeof args[3] === 'string' ? args[3] : '',
      );
    };
    const postActionListener = (...args: unknown[]) => {
      ref.current.onPostActionResult?.(
        args[0] === true,
        typeof args[1] === 'string' ? args[1] : '',
        typeof args[2] === 'string' ? args[2] : '',
      );
    };
    const reportListener = (...args: unknown[]) => {
      ref.current.onReportResult?.(
        args[0] === true,
        typeof args[1] === 'string' ? args[1] : '',
      );
    };
    emitter.addListener('onCommunityProfileSyncResult', syncListener);
    emitter.addListener('onCommunityLeaderboardResult', boardListener);
    emitter.addListener('onCommunityFeedResult', feedListener);
    emitter.addListener('onCommunityPostActionResult', postActionListener);
    emitter.addListener('onCommunityReportResult', reportListener);
    return () => {
      emitter.removeListener('onCommunityProfileSyncResult', syncListener);
      emitter.removeListener('onCommunityLeaderboardResult', boardListener);
      emitter.removeListener('onCommunityFeedResult', feedListener);
      emitter.removeListener('onCommunityPostActionResult', postActionListener);
      emitter.removeListener('onCommunityReportResult', reportListener);
    };
  }, []);
}
