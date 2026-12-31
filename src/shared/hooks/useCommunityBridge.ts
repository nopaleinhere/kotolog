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

export function communityFetchSquads(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.communityFetchSquads === 'function') {
      mod.communityFetchSquads();
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function communityCreateSquad(payloadJson: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.communityCreateSquad === 'function') {
      mod.communityCreateSquad(payloadJson);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function communityJoinSquad(inviteCode: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.communityJoinSquad === 'function') {
      mod.communityJoinSquad(inviteCode);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function communityLeaveSquad(squadId: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.communityLeaveSquad === 'function') {
      mod.communityLeaveSquad(squadId);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function communityDeleteSquad(squadId: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.communityDeleteSquad === 'function') {
      mod.communityDeleteSquad(squadId);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function communityFetchRecommendations(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.communityFetchRecommendations === 'function') {
      mod.communityFetchRecommendations();
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function communityCreateRecommendation(payloadJson: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.communityCreateRecommendation === 'function') {
      mod.communityCreateRecommendation(payloadJson);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function communityDeleteRecommendation(recId: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.communityDeleteRecommendation === 'function') {
      mod.communityDeleteRecommendation(recId);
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
  onSquadsResult?: (
    ok: boolean,
    squadsJson: string,
    currentUid: string,
    message: string,
  ) => void;
  onSquadActionResult?: (ok: boolean, action: string, message: string) => void;
  onRecommendationsResult?: (
    ok: boolean,
    recsJson: string,
    currentUid: string,
    message: string,
  ) => void;
  onRecommendationActionResult?: (ok: boolean, action: string, message: string) => void;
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
    const squadsListener = (...args: unknown[]) => {
      ref.current.onSquadsResult?.(
        args[0] === true,
        typeof args[1] === 'string' ? args[1] : '[]',
        typeof args[2] === 'string' ? args[2] : '',
        typeof args[3] === 'string' ? args[3] : '',
      );
    };
    const squadActionListener = (...args: unknown[]) => {
      ref.current.onSquadActionResult?.(
        args[0] === true,
        typeof args[1] === 'string' ? args[1] : '',
        typeof args[2] === 'string' ? args[2] : '',
      );
    };
    const recsListener = (...args: unknown[]) => {
      ref.current.onRecommendationsResult?.(
        args[0] === true,
        typeof args[1] === 'string' ? args[1] : '[]',
        typeof args[2] === 'string' ? args[2] : '',
        typeof args[3] === 'string' ? args[3] : '',
      );
    };
    const recActionListener = (...args: unknown[]) => {
      ref.current.onRecommendationActionResult?.(
        args[0] === true,
        typeof args[1] === 'string' ? args[1] : '',
        typeof args[2] === 'string' ? args[2] : '',
      );
    };
    emitter.addListener('onCommunityProfileSyncResult', syncListener);
    emitter.addListener('onCommunityLeaderboardResult', boardListener);
    emitter.addListener('onCommunityFeedResult', feedListener);
    emitter.addListener('onCommunityPostActionResult', postActionListener);
    emitter.addListener('onCommunityReportResult', reportListener);
    emitter.addListener('onCommunitySquadsResult', squadsListener);
    emitter.addListener('onCommunitySquadActionResult', squadActionListener);
    emitter.addListener('onCommunityRecommendationsResult', recsListener);
    emitter.addListener('onCommunityRecommendationActionResult', recActionListener);
    return () => {
      emitter.removeListener('onCommunityProfileSyncResult', syncListener);
      emitter.removeListener('onCommunityLeaderboardResult', boardListener);
      emitter.removeListener('onCommunityFeedResult', feedListener);
      emitter.removeListener('onCommunityPostActionResult', postActionListener);
      emitter.removeListener('onCommunityReportResult', reportListener);
      emitter.removeListener('onCommunitySquadsResult', squadsListener);
      emitter.removeListener('onCommunitySquadActionResult', squadActionListener);
      emitter.removeListener('onCommunityRecommendationsResult', recsListener);
      emitter.removeListener('onCommunityRecommendationActionResult', recActionListener);
    };
  }, []);
}
