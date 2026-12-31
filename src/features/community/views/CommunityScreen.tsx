import { useEffect, useMemo, useRef, useState } from '@lynx-js/react';

import avatarDefault from '../../../assets/avatar-default.png';
import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { ExpandChevron } from '../../../shared/components/ExpandChevron';
import { HorizontalIndicator } from '../../../shared/components/HorizontalIndicator';
import { Icon, type IconName } from '../../../shared/components/Icon';
import { OptionChips } from '../../../shared/components/OptionChips';
import { OVERLAY_SURFACE_GUARD, OVERLAY_TOUCH_GUARD } from '../../../shared/components/overlayTouchGuard';
import { TitleCrestBadge } from '../../../shared/components/TitleCrestBadge';
import { ToastBanner } from '../../../shared/components/ToastBanner';
import { ToggleSwitch } from '../../../shared/components/ToggleSwitch';
import { LANGUAGE_MAP, LANGUAGES } from '../../../shared/constants/immersion';
import {
  cloudAuthGetUser,
  communityCreatePost,
  communityCreateRecommendation,
  communityCreateSquad,
  communityDeletePost,
  communityDeleteRecommendation,
  communityDeleteSquad,
  communityFetchFeed,
  communityFetchLeaderboard,
  communityFetchRecommendations,
  communityFetchSquads,
  communityJoinSquad,
  communityLeaveSquad,
  communitySubmitReport,
  communitySyncPublicProfile,
  communityToggleCheer,
  useBackDismissable,
  useCloudSyncListeners,
  useCommunityListeners,
} from '../../../shared/hooks/useAndroidBackHandler';
import { formatString, STRINGS } from '../../../shared/locales';
import { formatDuration, getLocalDateKey } from '../../../shared/services/analytics';
import type { LanguageCode } from '../../../shared/types/immersion';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import { evaluateAchievements, getActiveTitle, RARITY_META } from '../../profile';
import { CreateSquadSheet } from '../components/CreateSquadSheet';
import { JoinSquadSheet } from '../components/JoinSquadSheet';
import {
  ModerationActionSheet,
  type ModerationTarget,
} from '../components/ModerationActionSheet';
import { ReportSheet } from '../components/ReportSheet';
import { ShareMilestoneSheet } from '../components/ShareMilestoneSheet';
import { ShareRecommendationSheet } from '../components/ShareRecommendationSheet';
import {
  type CommunityMediaRecommendation,
  filterMediaRecommendations,
  filterUnsharedLibraryItems,
  inferDefaultCategoryForMedia,
  isAlreadyInLibrary,
  type RecommendationComprehensionFilter,
  sanitizeMediaRecommendation,
} from '../logic/communityRecommendations';
import {
  computeSquadCollectiveProgress,
  sanitizeStudySquad,
  type StudySquad,
} from '../logic/communitySquad';
import {
  applyOptimisticCheer,
  buildCommunityPostPayload,
  buildReportPayload,
  CHEER_EMOJIS,
  type CheerEmoji,
  type CommunityFeedPost,
  type CommunityPostKind,
  detectShareableMilestones,
  filterBlockedPosts,
  filterBlockedProfiles,
  filterUnsharedMilestones,
  getMilestoneSignature,
  type ReportReason,
  sanitizeCommunityFeedPost,
  type ShareableMilestoneCandidate,
} from '../logic/communityFeed';
import {
  buildPublicProfilePayload,
  computeVerifiedCommunityStats,
  type LeaderboardMode,
  type LeaderboardPeriod,
  type PublicProfileRecord,
  sanitizePublicProfile,
  sortLeaderboardEntries,
} from '../logic/communityStats';

interface CommunityScreenProps {
  store: KotoLogStore;
  isOnline: boolean;
  onOpenAuth: () => void;
}

export function CommunityScreen({ store, isOnline, onOpenAuth }: CommunityScreenProps) {
  const [cloudSignedIn, setCloudSignedIn] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [currentUid, setCurrentUid] = useState('');
  const [period, setPeriod] = useState<LeaderboardPeriod>('weekly');
  const [mode, setMode] = useState<LeaderboardMode>('consistency');
  const [languageFilter, setLanguageFilter] = useState<'all' | LanguageCode>('all');
  const [entries, setEntries] = useState<PublicProfileRecord[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [syncingProfile, setSyncingProfile] = useState(false);
  const [boardError, setBoardError] = useState('');
  const [toast, setToast] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [privacyPopoverOpen, setPrivacyPopoverOpen] = useState(false);
  const [langDialogOpen, setLangDialogOpen] = useState(false);
  const [fairnessInfoOpen, setFairnessInfoOpen] = useState(false);
  const [subTab, setSubTab] = useState<'leaderboard' | 'feed' | 'squads' | 'recommendations'>(
    'leaderboard',
  );
  const [recommendations, setRecommendations] = useState<CommunityMediaRecommendation[]>([]);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [recsError, setRecsError] = useState('');
  const [recMediaFilter, setRecMediaFilter] = useState<'all' | string>('all');
  const [recCompFilter, setRecCompFilter] = useState<RecommendationComprehensionFilter>('all');
  const [recFilterOpen, setRecFilterOpen] = useState(false);
  const [shareRecOpen, setShareRecOpen] = useState(false);
  const [submittingRec, setSubmittingRec] = useState(false);
  const activeRecFilterCount =
    (recMediaFilter !== 'all' ? 1 : 0) + (recCompFilter !== 'all' ? 1 : 0);
  const [feedPosts, setFeedPosts] = useState<CommunityFeedPost[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [feedError, setFeedError] = useState('');
  const [squads, setSquads] = useState<StudySquad[]>([]);
  const [loadingSquads, setLoadingSquads] = useState(false);
  const [squadError, setSquadError] = useState('');
  const [createSquadOpen, setCreateSquadOpen] = useState(false);
  const [joinSquadOpen, setJoinSquadOpen] = useState(false);
  const [submittingSquad, setSubmittingSquad] = useState(false);
  const [squadConfirm, setSquadConfirm] = useState<{
    mode: 'leave' | 'delete';
    squad: StudySquad;
  } | null>(null);
  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [modTarget, setModTarget] = useState<ModerationTarget | null>(null);
  const [reportTarget, setReportTarget] = useState<ModerationTarget | null>(null);
  const [submittingPost, setSubmittingPost] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [isPulling, setIsPulling] = useState(false);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const [sessionSharedKeys, setSessionSharedKeys] = useState<string[]>([]);
  const scrollTopRef = useRef(0);
  const pullStartYRef = useRef<number | null>(null);
  const pendingShareKeyRef = useRef<string | null>(null);
  const lastAutoSyncedRef = useRef<string | null>(null);
  const silentSyncRef = useRef(false);
  const isRefreshing = loadingBoard || loadingFeed || loadingSquads || loadingRecs;
  const PULL_THRESHOLD = 52;
  const PULL_MAX = 84;
  const REFRESHING_HEIGHT = 54;
  const ptrHeight = isPullRefreshing ? REFRESHING_HEIGHT : pullDistance;
  const pullProgress = Math.min(1, pullDistance / PULL_THRESHOLD);
  const ptrReady = pullDistance >= PULL_THRESHOLD || isPullRefreshing;
  const ptrOpacity = isPullRefreshing ? 1 : Math.min(1, Math.max(0, (pullDistance - 6) / 28));
  const ptrScale = isPullRefreshing ? 1 : 0.84 + 0.16 * pullProgress;
  const ptrRotateDeg = Math.round(pullProgress * 220);

  useEffect(() => {
    if (isPullRefreshing && !loadingBoard && !loadingFeed && !loadingSquads && !loadingRecs) {
      setIsPullRefreshing(false);
    }
  }, [isPullRefreshing, loadingBoard, loadingFeed, loadingSquads, loadingRecs]);

  const handleRefreshAll = () => {
    if (!cloudSignedIn || !isOnline || isRefreshing) return;
    setIsPullRefreshing(true);
    fetchBoard();
    fetchFeed();
    fetchSquads();
    fetchRecommendations();
  };

  const getTouchY = (e: unknown): number | null => {
    if (!e || typeof e !== 'object') return null;
    const ev = e as {
      touches?: Array<{ clientY?: number; pageY?: number }>;
      detail?: { y?: number; clientY?: number };
    };
    const touch = ev.touches?.[0];
    if (touch) {
      if (typeof touch.clientY === 'number') return touch.clientY;
      if (typeof touch.pageY === 'number') return touch.pageY;
    }
    if (typeof ev.detail?.clientY === 'number') return ev.detail.clientY;
    if (typeof ev.detail?.y === 'number') return ev.detail.y;
    return null;
  };

  useBackDismissable(privacyPopoverOpen, () => setPrivacyPopoverOpen(false));
  useBackDismissable(langDialogOpen, () => setLangDialogOpen(false));
  useBackDismissable(fairnessInfoOpen, () => setFairnessInfoOpen(false));

  const blockedUids = store.settings.blockedCommunityUids ?? [];

  const todayKey = getLocalDateKey(new Date(), store.settings.endOfDayHour);
  const isPublic = store.settings.communityPublicProfile === true;
  const isLight = store.settings.theme === 'light';
  const activeLangMeta = LANGUAGE_MAP[store.selectedLanguage];

  const achievements = useMemo(
    () => evaluateAchievements(store.logs, todayKey, store.dailyGoalMinutes),
    [store.logs, todayKey, store.dailyGoalMinutes],
  );
  const activeTitle = useMemo(
    () => getActiveTitle(achievements, store.equippedTitleId),
    [achievements, store.equippedTitleId],
  );
  const verifiedStats = useMemo(
    () =>
      computeVerifiedCommunityStats(store.logs, {
        todayKey,
        streakProtection: store.streakProtection,
      }),
    [store.logs, todayKey, store.streakProtection],
  );

  const showToast = (text: string, tone: 'success' | 'error') => {
    setToast({ text, tone });
    setTimeout(() => {
      setToast((prev) => (prev && prev.text === text ? null : prev));
    }, 3200);
  };

  useCloudSyncListeners({
    onAuthState: (signedIn) => {
      setCloudSignedIn(signedIn);
      setAuthChecked(true);
    },
    onPullResult: () => {},
    onPushResult: () => {},
  });

  useCommunityListeners({
    onProfileSyncResult: (ok, message) => {
      setSyncingProfile(false);
      const wasSilent = silentSyncRef.current;
      silentSyncRef.current = false;
      if (ok) {
        if (!wasSilent) {
          showToast(
            isPublic
              ? STRINGS.community.syncSuccessToast
              : STRINGS.community.syncPrivateToast,
            'success',
          );
        }
        if (cloudSignedIn && isOnline) {
          fetchBoard();
        }
      } else if (!wasSilent) {
        showToast(message || STRINGS.community.syncFailedToast, 'error');
      }
    },
    onLeaderboardResult: (ok, entriesJson, uid, message) => {
      setLoadingBoard(false);
      if (uid) setCurrentUid(uid);
      if (!ok) {
        setBoardError(message || STRINGS.community.errorLoadLeaderboard);
        return;
      }
      setBoardError('');
      try {
        const parsed: unknown = JSON.parse(entriesJson);
        if (!Array.isArray(parsed)) {
          setEntries([]);
          return;
        }
        const cleaned = parsed
          .map((item) => sanitizePublicProfile(item))
          .filter((item): item is PublicProfileRecord => item !== null);
        setEntries(cleaned);
      } catch {
        setEntries([]);
      }
    },
    onFeedResult: (ok, postsJson, uid, message) => {
      setLoadingFeed(false);
      if (uid) setCurrentUid(uid);
      if (!ok) {
        setFeedError(message || STRINGS.community.feedError);
        return;
      }
      setFeedError('');
      try {
        const parsed: unknown = JSON.parse(postsJson);
        if (!Array.isArray(parsed)) {
          setFeedPosts([]);
          return;
        }
        const cleaned = parsed
          .map((item) => sanitizeCommunityFeedPost(item))
          .filter((item): item is CommunityFeedPost => item !== null);
        setFeedPosts(cleaned);
      } catch {
        setFeedPosts([]);
      }
    },
    onPostActionResult: (ok, action, message) => {
      setSubmittingPost(false);
      if (action === 'create') {
        const createdKey = pendingShareKeyRef.current;
        pendingShareKeyRef.current = null;
        if (ok) {
          if (createdKey) {
            setSessionSharedKeys((prev) =>
              prev.includes(createdKey) ? prev : [...prev, createdKey],
            );
          }
          setShareSheetOpen(false);
          showToast(STRINGS.community.shareSuccessToast, 'success');
          if (cloudSignedIn && isOnline) fetchFeed();
        } else {
          showToast(message || STRINGS.community.feedError, 'error');
        }
      } else if (action === 'delete') {
        if (ok) {
          setSessionSharedKeys([]);
          showToast(STRINGS.community.deletePostSuccessToast, 'success');
          if (cloudSignedIn && isOnline) fetchFeed();
        } else {
          showToast(message || STRINGS.community.feedError, 'error');
        }
      } else if (action === 'cheer' && !ok) {
        showToast(message || STRINGS.community.feedError, 'error');
        if (cloudSignedIn && isOnline) fetchFeed();
      }
    },
    onReportResult: (ok, message) => {
      setSubmittingReport(false);
      if (ok) {
        setReportTarget(null);
        showToast(STRINGS.community.reportSuccessToast, 'success');
      } else {
        showToast(message || STRINGS.community.feedError, 'error');
      }
    },
    onSquadsResult: (ok, squadsJson, uid, message) => {
      setLoadingSquads(false);
      if (uid) setCurrentUid(uid);
      if (!ok) {
        setSquadError(message || STRINGS.community.squadError);
        return;
      }
      setSquadError('');
      try {
        const parsed: unknown = JSON.parse(squadsJson);
        if (!Array.isArray(parsed)) {
          setSquads([]);
          return;
        }
        const cleaned = parsed
          .map((item) => sanitizeStudySquad(item))
          .filter((item): item is StudySquad => item !== null);
        setSquads(cleaned);
      } catch {
        setSquads([]);
      }
    },
    onSquadActionResult: (ok, action, message) => {
      setSubmittingSquad(false);
      if (action === 'create') {
        if (ok) {
          setCreateSquadOpen(false);
          showToast(STRINGS.community.squadCreateSuccessToast, 'success');
          if (cloudSignedIn && isOnline) fetchSquads();
        } else {
          showToast(message || STRINGS.community.squadError, 'error');
        }
      } else if (action === 'join') {
        if (ok) {
          setJoinSquadOpen(false);
          showToast(STRINGS.community.squadJoinSuccessToast, 'success');
          if (cloudSignedIn && isOnline) fetchSquads();
        } else {
          showToast(message || STRINGS.community.squadError, 'error');
        }
      } else if (action === 'leave') {
        if (ok) {
          showToast(STRINGS.community.squadLeaveSuccessToast, 'success');
          if (cloudSignedIn && isOnline) fetchSquads();
        } else {
          showToast(message || STRINGS.community.squadError, 'error');
        }
      } else if (action === 'delete') {
        if (ok) {
          showToast(STRINGS.community.squadDeleteSuccessToast, 'success');
          if (cloudSignedIn && isOnline) fetchSquads();
        } else {
          showToast(message || STRINGS.community.squadError, 'error');
        }
      }
    },
    onRecommendationsResult: (ok, recsJson, uid, message) => {
      setLoadingRecs(false);
      if (uid) setCurrentUid(uid);
      if (!ok) {
        setRecsError(message || STRINGS.community.recError);
        return;
      }
      setRecsError('');
      try {
        const parsed: unknown = JSON.parse(recsJson);
        if (!Array.isArray(parsed)) {
          setRecommendations([]);
          return;
        }
        const cleaned = parsed
          .map((item) => sanitizeMediaRecommendation(item))
          .filter((item): item is CommunityMediaRecommendation => item !== null);
        setRecommendations(cleaned);
      } catch {
        setRecommendations([]);
      }
    },
    onRecommendationActionResult: (ok, action, message) => {
      setSubmittingRec(false);
      if (action === 'create') {
        if (ok) {
          setShareRecOpen(false);
          showToast(STRINGS.community.recShareSuccessToast, 'success');
          if (cloudSignedIn && isOnline) fetchRecommendations();
        } else {
          showToast(message || STRINGS.community.recError, 'error');
        }
      } else if (action === 'delete') {
        if (ok) {
          showToast(STRINGS.community.recDeleteSuccessToast, 'success');
          if (cloudSignedIn && isOnline) fetchRecommendations();
        } else {
          showToast(message || STRINGS.community.recError, 'error');
        }
      }
    },
  });

  const fetchRecommendations = () => {
    setLoadingRecs(true);
    setRecsError('');
    const ok = communityFetchRecommendations();
    if (!ok) {
      setLoadingRecs(false);
    }
  };

  const fetchSquads = () => {
    setLoadingSquads(true);
    setSquadError('');
    const ok = communityFetchSquads();
    if (!ok) {
      setLoadingSquads(false);
    }
  };

  const fetchFeed = () => {
    setLoadingFeed(true);
    setFeedError('');
    const ok = communityFetchFeed();
    if (!ok) {
      setLoadingFeed(false);
    }
  };

  const fetchBoard = () => {
    setLoadingBoard(true);
    setBoardError('');
    const ok = communityFetchLeaderboard(languageFilter, period, mode);
    if (!ok) {
      setLoadingBoard(false);
    }
  };

  useEffect(() => {
    const called = cloudAuthGetUser();
    if (!called) {
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    if (cloudSignedIn && isOnline) {
      fetchBoard();
      fetchFeed();
      fetchSquads();
      fetchRecommendations();
    }
  }, [cloudSignedIn, isOnline]);

  const avatarByUid = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of entries) {
      if (entry.uid && entry.avatarUrl) {
        map.set(entry.uid, entry.avatarUrl);
      }
    }
    return map;
  }, [entries]);

  const handleShareMilestone = (candidate: ShareableMilestoneCandidate) => {
    const payload = buildCommunityPostPayload({
      authorName: store.userName,
      titleRarity: activeTitle.rarity,
      kind: candidate.kind,
      title: candidate.title,
      subtitle: candidate.subtitle,
      language: candidate.language,
    });
    pendingShareKeyRef.current = getMilestoneSignature(candidate);
    setSubmittingPost(true);
    const ok = communityCreatePost(JSON.stringify(payload));
    if (!ok) {
      pendingShareKeyRef.current = null;
      setSubmittingPost(false);
    }
  };

  const handleToggleCheer = (postId: string, emoji: CheerEmoji) => {
    setFeedPosts((prev) =>
      prev.map((post) => (post.id === postId ? applyOptimisticCheer(post, emoji) : post)),
    );
    communityToggleCheer(postId, emoji);
  };

  const handleBlockUser = (uid: string) => {
    if (!uid || blockedUids.includes(uid)) return;
    store.updateSettings({ blockedCommunityUids: [...blockedUids, uid].slice(0, 200) });
    showToast(STRINGS.community.modBlockedToast, 'success');
  };

  const handleUnblockAll = () => {
    store.updateSettings({ blockedCommunityUids: [] });
    setPrivacyPopoverOpen(false);
    showToast(STRINGS.community.modUnblockedAllToast, 'success');
  };

  const handleSubmitReport = (
    target: ModerationTarget,
    reason: ReportReason,
    details: string,
  ) => {
    const payload = buildReportPayload({
      targetType: target.targetType,
      targetId: target.targetId,
      reason,
      details,
    });
    setSubmittingReport(true);
    const ok = communitySubmitReport(JSON.stringify(payload));
    if (!ok) {
      setSubmittingReport(false);
    }
  };

  const handleDeleteOwnPost = (postId: string, targetType?: ModerationTarget['targetType']) => {
    if (targetType === 'recommendation') {
      communityDeleteRecommendation(postId);
      return;
    }
    communityDeletePost(postId);
  };

  const unsharedLibraryForRec = useMemo(
    () => filterUnsharedLibraryItems(store.mediaLibrary, recommendations, currentUid),
    [store.mediaLibrary, recommendations, currentUid],
  );

  const visibleRecommendations = useMemo(
    () =>
      filterMediaRecommendations(recommendations, {
        language: languageFilter,
        media: recMediaFilter,
        comprehension: recCompFilter,
        blockedUids,
      }),
    [recommendations, languageFilter, recMediaFilter, recCompFilter, blockedUids],
  );

  const rawShareCandidates = useMemo(
    () =>
      detectShareableMilestones({
        logs: store.logs,
        mediaLibrary: store.mediaLibrary,
        challenges: store.challenges,
        selectedLanguage: store.selectedLanguage,
        todayKey,
        streakProtection: store.streakProtection,
      }),
    [
      store.logs,
      store.mediaLibrary,
      store.challenges,
      store.selectedLanguage,
      todayKey,
      store.streakProtection,
    ],
  );

  const shareCandidates = useMemo(
    () => filterUnsharedMilestones(rawShareCandidates, feedPosts, currentUid, sessionSharedKeys),
    [rawShareCandidates, feedPosts, currentUid, sessionSharedKeys],
  );

  const visibleFeedPosts = useMemo(
    () => filterBlockedPosts(feedPosts, blockedUids),
    [feedPosts, blockedUids],
  );

  const getKindLabel = (kind: CommunityPostKind) => {
    if (kind === 'series_complete') return STRINGS.community.postKindSeries;
    if (kind === 'streak') return STRINGS.community.postKindStreak;
    if (kind === 'challenge') return STRINGS.community.postKindChallenge;
    return STRINGS.community.postKindMilestone;
  };

  const getMediaIconName = (media: string): IconName => {
    const key = media.trim().toLowerCase();
    if (key === 'anime') return 'media-anime';
    if (key === 'drama_movie') return 'media-movie';
    if (key === 'youtube') return 'media-video';
    if (key === 'livestream') return 'media-live';
    if (key === 'podcast') return 'media-podcast';
    if (key === 'audiobook' || key === 'music') return 'media-audio';
    if (key === 'manga') return 'media-manga';
    if (key === 'novel' || key === 'article') return 'media-book';
    if (key === 'game' || key === 'visual_novel') return 'media-game';
    return 'media-cards';
  };

  const syncProfile = (nextPublic: boolean, silent = false) => {
    const payload = buildPublicProfilePayload({
      userName: store.userName,
      avatarUri: store.avatarUri,
      titleId: activeTitle.id,
      titleName: activeTitle.title,
      titleRarity: activeTitle.rarity,
      primaryLanguage: store.selectedLanguage,
      stats: verifiedStats,
      isPublic: nextPublic,
    });
    if (!cloudSignedIn || !isOnline) return;
    const payloadJson = JSON.stringify(payload);
    silentSyncRef.current = silent;
    lastAutoSyncedRef.current = payloadJson;
    setSyncingProfile(true);
    const ok = communitySyncPublicProfile(payloadJson);
    if (!ok) {
      silentSyncRef.current = false;
      setSyncingProfile(false);
    }
  };

  useEffect(() => {
    if (!cloudSignedIn || !isOnline || !isPublic || syncingProfile) return;
    const payload = buildPublicProfilePayload({
      userName: store.userName,
      avatarUri: store.avatarUri,
      titleId: activeTitle.id,
      titleName: activeTitle.title,
      titleRarity: activeTitle.rarity,
      primaryLanguage: store.selectedLanguage,
      stats: verifiedStats,
      isPublic: true,
    });
    const payloadJson = JSON.stringify(payload);
    if (payloadJson !== lastAutoSyncedRef.current) {
      syncProfile(true, true);
    }
  }, [
    cloudSignedIn,
    isOnline,
    isPublic,
    store.userName,
    store.avatarUri,
    activeTitle.id,
    activeTitle.title,
    activeTitle.rarity,
    store.selectedLanguage,
    verifiedStats,
  ]);

  const handleTogglePublic = (next: boolean) => {
    store.updateSettings({ communityPublicProfile: next });
    if (cloudSignedIn && isOnline) {
      syncProfile(next);
    }
  };

  const rankedEntries = useMemo(
    () =>
      filterBlockedProfiles(
        sortLeaderboardEntries(entries, {
          period,
          mode,
          language: languageFilter,
        }),
        blockedUids,
      ),
    [entries, period, mode, languageFilter, blockedUids],
  );

  const showPodium = rankedEntries.length >= 3;
  const podiumEntries = showPodium
    ? [
        { entry: rankedEntries[1], rank: 2 },
        { entry: rankedEntries[0], rank: 1 },
        { entry: rankedEntries[2], rank: 3 },
      ]
    : [];
  const listEntries = showPodium ? rankedEntries.slice(3) : rankedEntries;

  const activeRarityMeta = RARITY_META[activeTitle.rarity];
  const shieldColor = isLight ? '#0284c7' : '#38bdf8';

  const formatPrimaryMetric = (entry: PublicProfileRecord) => {
    const activeDays = period === 'weekly' ? entry.weeklyActiveDays : entry.monthlyActiveDays;
    const verifiedMinutes =
      period === 'weekly' ? entry.weeklyVerifiedMinutes : entry.monthlyVerifiedMinutes;
    return mode === 'consistency'
      ? formatString(STRINGS.community.activeDaysValue, { days: activeDays })
      : formatDuration(verifiedMinutes);
  };

  const formatSecondaryMetric = (entry: PublicProfileRecord) => {
    const activeDays = period === 'weekly' ? entry.weeklyActiveDays : entry.monthlyActiveDays;
    const verifiedMinutes =
      period === 'weekly' ? entry.weeklyVerifiedMinutes : entry.monthlyVerifiedMinutes;
    return mode === 'consistency'
      ? formatDuration(verifiedMinutes)
      : formatString(STRINGS.community.activeDaysValue, { days: activeDays });
  };

  return (
    <view className="CommunityPage">
      {/* Dedicated Sticky Community AppBar */}
      <view className="CommunityAppBar">
        <view className="CommunityAppBar__left">
          <view className="CommunityAppBar__textGroup">
            <text className="CommunityAppBar__title">{STRINGS.community.title}</text>
            <text className="CommunityAppBar__sub">{STRINGS.community.subtitle}</text>
          </view>
        </view>
        <view
          data-testid="community-privacy-pill"
          className={
            isPublic
              ? 'CommunityStatusPill CommunityStatusPill--public'
              : 'CommunityStatusPill'
          }
          bindtap={() => setPrivacyPopoverOpen((prev) => !prev)}
        >
          <view
            className={
              isPublic
                ? 'CommunityStatusPill__dot CommunityStatusPill__dot--public'
                : 'CommunityStatusPill__dot'
            }
          />
          <text
            className={
              isPublic
                ? 'CommunityStatusPill__text CommunityStatusPill__text--public'
                : 'CommunityStatusPill__text'
            }
          >
            {isPublic ? STRINGS.community.statusPublic : STRINGS.community.statusPrivate}
          </text>
          <ExpandChevron
            expanded={privacyPopoverOpen}
            size={10}
            theme={store.settings.theme}
          />
        </view>
      </view>

      {privacyPopoverOpen && (
        <view
          className="CommunityPopoverBackdrop"
          bindtap={() => setPrivacyPopoverOpen(false)}
        >
          <view
            data-testid="community-privacy-dropdown"
            className="CommunityPrivacyDropdown"
            catchtap={() => {}}
          >
            <text className="CommunityPrivacyDropdown__title">
              {STRINGS.community.myProfileTitle}
            </text>
            <view className="CommunityHairline" />
            <ToggleSwitch
              testId="community-tab-privacy-switch"
              checked={isPublic}
              label={STRINGS.community.privacyToggleLabel}
              description={
                isPublic
                  ? STRINGS.community.myProfileHintPublic
                  : STRINGS.community.myProfileHintPrivate
              }
              onChange={handleTogglePublic}
            />
            {blockedUids.length > 0 && (
              <AppButton
                variant="secondary"
                size="sm"
                testId="community-unblock-all-btn"
                label={formatString(STRINGS.community.modUnblockAllBtn, {
                  count: blockedUids.length,
                })}
                onPress={handleUnblockAll}
              />
            )}
          </view>
        </view>
      )}

      <scroll-view
        scroll-y
        className="ScreenScroll"
        bindscroll={(e) => {
          scrollTopRef.current = e.detail?.scrollTop ?? 0;
        }}
        bindtouchstart={(e) => {
          if (scrollTopRef.current <= 2 && !isPullRefreshing && cloudSignedIn && isOnline) {
            pullStartYRef.current = getTouchY(e);
            setIsPulling(true);
          } else {
            pullStartYRef.current = null;
            setIsPulling(false);
          }
        }}
        bindtouchmove={(e) => {
          if (pullStartYRef.current === null || scrollTopRef.current > 2) return;
          const y = getTouchY(e);
          if (y === null) return;
          const delta = y - pullStartYRef.current;
          if (delta > 4) {
            const damped = Math.min(
              PULL_MAX,
              Math.round(PULL_MAX * (1 - Math.exp(-(delta - 4) / 110))),
            );
            setPullDistance(damped);
          } else if (pullDistance > 0) {
            setPullDistance(0);
          }
        }}
        bindtouchend={() => {
          setIsPulling(false);
          if (pullDistance >= PULL_THRESHOLD) {
            handleRefreshAll();
          }
          pullStartYRef.current = null;
          setPullDistance(0);
        }}
        bindtouchcancel={() => {
          setIsPulling(false);
          pullStartYRef.current = null;
          setPullDistance(0);
        }}
      >
        <view className="CommunityScrollInner">
          <view
            className={
              isPulling ? 'CommunityPullWrap CommunityPullWrap--dragging' : 'CommunityPullWrap'
            }
            style={{ height: `${ptrHeight}px` }}
          >
            <view
              data-testid="community-pull-indicator"
              className={[
                'CommunityPullIndicator',
                ptrReady ? 'CommunityPullIndicator--ready' : '',
                isPulling ? 'CommunityPullIndicator--dragging' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{
                opacity: ptrOpacity,
                transform: `scale(${ptrScale.toFixed(3)})`,
              }}
            >
              <view
                className={
                  isPullRefreshing
                    ? 'CommunityPullIconWrap CommunityPullIconWrap--spinning'
                    : 'CommunityPullIconWrap'
                }
                style={isPullRefreshing ? undefined : { transform: `rotate(${ptrRotateDeg}deg)` }}
              >
                <Icon name="reset" size={14} color={ptrReady ? '#38bdf8' : shieldColor} />
              </view>
              <text
                className={
                  ptrReady
                    ? 'CommunityPullIndicator__text CommunityPullIndicator__text--ready'
                    : 'CommunityPullIndicator__text'
                }
              >
                {isPullRefreshing
                  ? STRINGS.community.refreshing
                  : ptrReady
                    ? STRINGS.community.releaseToRefresh
                    : STRINGS.community.pullToRefresh}
              </text>
            </view>
          </view>

          <view className="ScreenContent CommunityScreen">
            <ToastBanner toast={toast} testId="community-toast" />

        {/* Hero Identity & Privacy Card */}
        <view className="Card CommunityHeroCard" data-testid="community-profile-card">
          <view className="CommunityIdentityRow">
            <view
              className="CommunityAvatarRing"
              style={{ borderColor: activeRarityMeta.color }}
            >
              <image
                src={store.avatarUri || avatarDefault}
                mode="aspectFill"
                className="CommunityAvatarImg"
              />
            </view>

            <view className="CommunityIdentityMeta">
              <view className="CommunityNameLine">
                <text className="CommunityIdentityName">{store.userName}</text>
                {activeLangMeta && (
                  <view className="CommunityLangTag">
                    <image
                      src={activeLangMeta.flag}
                      mode="aspectFit"
                      className="CommunityLangTag__flag"
                    />
                    <text className="CommunityLangTag__text">{activeLangMeta.label}</text>
                  </view>
                )}
              </view>

              <view className="CommunityTitleLine">
                <TitleCrestBadge
                  crestImage={activeRarityMeta.crestImage}
                  icon={activeTitle.icon}
                  color={activeRarityMeta.color}
                  size="sm"
                />
                <text
                  className="CommunityIdentityTitle"
                  style={{ color: isLight ? activeRarityMeta.lightColor : activeRarityMeta.color }}
                >
                  {activeTitle.title}
                </text>
              </view>
            </view>
          </view>

          {/* 3-Column Metric Bar */}
          <view className="CommunityMetricBar">
            <view className="CommunityMetricCell">
              <text className="CommunityMetricCell__value">{`${verifiedStats.weeklyActiveDays}/7`}</text>
              <text className="CommunityMetricCell__label">{STRINGS.community.statWeekDays}</text>
            </view>
            <view className="CommunityMetricDivider" />
            <view className="CommunityMetricCell">
              <text className="CommunityMetricCell__value">
                {formatDuration(verifiedStats.weeklyVerifiedMinutes)}
              </text>
              <text className="CommunityMetricCell__label">{STRINGS.community.statWeekMinutes}</text>
            </view>
            <view className="CommunityMetricDivider" />
            <view className="CommunityMetricCell">
              <view className="CommunityMetricStreakRow">
                <Icon name="flame" size={14} color="#f59e0b" />
                <text className="CommunityMetricCell__value CommunityMetricCell__value--amber">
                  {`${verifiedStats.currentStreak}`}
                </text>
              </view>
              <text className="CommunityMetricCell__label">{STRINGS.community.statStreak}</text>
            </view>
          </view>
        </view>

        {/* Offline / Auth Gate / Healthy Leaderboard */}
        {!isOnline ? (
          <view className="Card CommunityGateCard">
            <view className="CommunityGateIconWrap">
              <Icon name="compass" size={26} color={shieldColor} />
            </view>
            <text className="CommunityGateTitle">{STRINGS.community.offlineTitle}</text>
            <text className="CommunityGateDesc">{STRINGS.community.offlineDesc}</text>
          </view>
        ) : authChecked && !cloudSignedIn ? (
          <view className="Card CommunityGateCard" data-testid="community-auth-gate">
            <view className="CommunityGateIconWrap">
              <Icon name="shield" size={26} color={shieldColor} />
            </view>
            <text className="CommunityGateTitle">{STRINGS.community.loginTitle}</text>
            <text className="CommunityGateDesc">{STRINGS.community.loginDesc}</text>
            <AppButton
              variant="primary"
              className="CommunityGateBtn"
              testId="community-open-auth-btn"
              label={STRINGS.community.loginBtn}
              onPress={onOpenAuth}
            />
          </view>
        ) : (
          <>
            {/* Community Sub-Tab Switcher */}
            <view className="CommunitySubTabs">
              <view
                data-testid="community-subtab-leaderboard"
                className={
                  subTab === 'leaderboard'
                    ? 'CommunitySubTabs__item CommunitySubTabs__item--active'
                    : 'CommunitySubTabs__item'
                }
                bindtap={() => setSubTab('leaderboard')}
              >
                <text
                  className={
                    subTab === 'leaderboard'
                      ? 'CommunitySubTabs__text CommunitySubTabs__text--active'
                      : 'CommunitySubTabs__text'
                  }
                >
                  {STRINGS.community.tabLeaderboard}
                </text>
              </view>
              <view
                data-testid="community-subtab-feed"
                className={
                  subTab === 'feed'
                    ? 'CommunitySubTabs__item CommunitySubTabs__item--active'
                    : 'CommunitySubTabs__item'
                }
                bindtap={() => {
                  setSubTab('feed');
                  if (feedPosts.length === 0 && !loadingFeed) fetchFeed();
                }}
              >
                <text
                  className={
                    subTab === 'feed'
                      ? 'CommunitySubTabs__text CommunitySubTabs__text--active'
                      : 'CommunitySubTabs__text'
                  }
                >
                  {STRINGS.community.tabFeed}
                </text>
              </view>
              <view
                data-testid="community-subtab-squads"
                className={
                  subTab === 'squads'
                    ? 'CommunitySubTabs__item CommunitySubTabs__item--active'
                    : 'CommunitySubTabs__item'
                }
                bindtap={() => {
                  setSubTab('squads');
                  if (squads.length === 0 && !loadingSquads) fetchSquads();
                }}
              >
                <text
                  className={
                    subTab === 'squads'
                      ? 'CommunitySubTabs__text CommunitySubTabs__text--active'
                      : 'CommunitySubTabs__text'
                  }
                >
                  {STRINGS.community.tabSquads}
                </text>
              </view>
              <view
                data-testid="community-subtab-recommendations"
                className={
                  subTab === 'recommendations'
                    ? 'CommunitySubTabs__item CommunitySubTabs__item--active'
                    : 'CommunitySubTabs__item'
                }
                bindtap={() => {
                  setSubTab('recommendations');
                  if (recommendations.length === 0 && !loadingRecs) fetchRecommendations();
                }}
              >
                <text
                  className={
                    subTab === 'recommendations'
                      ? 'CommunitySubTabs__text CommunitySubTabs__text--active'
                      : 'CommunitySubTabs__text'
                  }
                >
                  {STRINGS.community.tabRecommendations}
                </text>
              </view>
            </view>

            {subTab === 'recommendations' ? (
              <view className="Card CommunityFeedCard" data-testid="community-recs-card">
                <view className="RowBetween CommunityBoardHeaderRow">
                  <text className="SectionTitle">{STRINGS.community.recTitle}</text>
                  {visibleRecommendations.length > 0 && (
                    <view className="CommunityFeedHeaderActions">
                      <AppButton
                        variant="primary"
                        size="sm"
                        testId="community-open-share-rec-btn"
                        label={STRINGS.community.recShareBtn}
                        onPress={() => setShareRecOpen(true)}
                      />
                    </view>
                  )}
                </view>

                {/* Language Selector + Single Filter Button */}
                <view className="CommunityRecToolbar">
                  <view
                    data-testid="community-rec-lang-selector-btn"
                    className="CommunityLangSelectorBtn CommunityRecToolbar__lang"
                    bindtap={() => setLangDialogOpen(true)}
                  >
                    <view className="CommunityLangSelectorBtn__left">
                      {languageFilter === 'all' ? (
                        <Icon name="globe" size={16} color={shieldColor} />
                      ) : (
                        <image
                          src={LANGUAGE_MAP[languageFilter]?.flag}
                          mode="aspectFit"
                          className="CommunityLangSelectorBtn__flag"
                        />
                      )}
                      <text className="CommunityLangSelectorBtn__text">
                        {languageFilter === 'all'
                          ? STRINGS.common.scope.allLanguages
                          : LANGUAGE_MAP[languageFilter]?.label ?? languageFilter}
                      </text>
                    </view>
                    <ExpandChevron expanded={langDialogOpen} color="#94a3b8" size={14} />
                  </view>

                  <view
                    data-testid="community-rec-filter-btn"
                    className={
                      activeRecFilterCount > 0
                        ? 'CommunityRecFilterBtn CommunityRecFilterBtn--active'
                        : 'CommunityRecFilterBtn'
                    }
                    bindtap={() => setRecFilterOpen(true)}
                  >
                    <text
                      className={
                        activeRecFilterCount > 0
                          ? 'CommunityRecFilterBtn__text CommunityRecFilterBtn__text--active'
                          : 'CommunityRecFilterBtn__text'
                      }
                    >
                      {STRINGS.community.recFilterBtn}
                    </text>
                    {activeRecFilterCount > 0 && (
                      <view className="CommunityRecFilterBadge">
                        <text className="CommunityRecFilterBadge__text">
                          {`${activeRecFilterCount}`}
                        </text>
                      </view>
                    )}
                  </view>
                </view>

                {recsError ? (
                  <view className="CommunityInlineState CommunityInlineState--error">
                    <view className="CommunityErrorIconWrap">
                      <Icon name="shield" size={20} color="#f87171" />
                    </view>
                    <text className="CommunityErrorText">{recsError}</text>
                    <AppButton
                      variant="secondary"
                      size="sm"
                      testId="community-recs-retry-btn"
                      label={STRINGS.community.retryBtn}
                      onPress={fetchRecommendations}
                    />
                  </view>
                ) : loadingRecs ? (
                  <view className="CommunityInlineState">
                    <text className="MutedText">{STRINGS.community.recLoading}</text>
                  </view>
                ) : visibleRecommendations.length === 0 ? (
                  <view className="CommunityInlineState CommunityInlineState--empty CommunityEmptyHero">
                    <view className="CommunityGateIconWrap">
                      <Icon name="media-anime" size={24} color={shieldColor} />
                    </view>
                    <text className="CommunityEmptyTitle">
                      {STRINGS.community.recEmptyTitle}
                    </text>
                    <text className="CommunityEmptyDesc">
                      {STRINGS.community.recEmptyDesc}
                    </text>
                    <view className="CommunityEmptyActions">
                      <AppButton
                        variant="primary"
                        size="sm"
                        label={STRINGS.community.recShareBtn}
                        onPress={() => setShareRecOpen(true)}
                      />
                    </view>
                  </view>
                ) : (
                  <view className="CommunityRecList">
                    {visibleRecommendations.map((rec) => {
                      const langMeta = LANGUAGE_MAP[rec.language];
                      const mediaLabel =
                        store.mediaTypes.find((m) => m.id === rec.media)?.title ?? rec.media;
                      const isOwn = currentUid.length > 0 && rec.authorUid === currentUid;
                      const inLib = isAlreadyInLibrary(rec, store.mediaLibrary);
                      const recAvatarSrc = isOwn
                        ? store.avatarUri || rec.authorAvatarUrl || avatarByUid.get(rec.authorUid)
                        : rec.authorAvatarUrl || avatarByUid.get(rec.authorUid);
                      const initials = rec.authorName.trim().slice(0, 2).toUpperCase() || 'KL';
                      const compTier =
                        rec.avgComprehension >= 4
                          ? 'easy'
                          : rec.avgComprehension >= 2.5
                            ? 'medium'
                            : 'hard';
                      const tierColor =
                        compTier === 'easy'
                          ? '#10b981'
                          : compTier === 'medium'
                            ? '#38bdf8'
                            : '#f59e0b';
                      const roundedStars = Math.max(
                        1,
                        Math.min(5, Math.round(rec.avgComprehension)),
                      );
                      const starGlyphs =
                        '★'.repeat(roundedStars) + '☆'.repeat(5 - roundedStars);
                      const tierLabel =
                        compTier === 'easy'
                          ? STRINGS.community.recFilterCompEasy
                          : compTier === 'medium'
                            ? STRINGS.community.recFilterCompMedium
                            : STRINGS.community.recFilterCompHard;
                      return (
                        <view
                          key={rec.id}
                          className={`CommunityRecCard CommunityRecCard--${compTier}`}
                          data-testid={`community-rec-card-${rec.id}`}
                        >
                          <view className="CommunityRecCard__top">
                            <view
                              className={`CommunityRecMedallion CommunityRecMedallion--${compTier}`}
                            >
                              <Icon
                                name={getMediaIconName(rec.media)}
                                size={23}
                                color={tierColor}
                              />
                            </view>
                            <view className="CommunityRecCard__titleMeta">
                              <view className="CommunityRecTitleRow">
                                <text className="CommunityRecCard__title">{rec.title}</text>
                                <view
                                  data-testid={`community-rec-more-${rec.id}`}
                                  className="CommunityMoreBtn CommunityMoreBtn--sm"
                                  bindtap={() =>
                                    setModTarget({
                                      targetType: 'recommendation',
                                      targetId: rec.id,
                                      userUid: rec.authorUid,
                                      displayName: rec.title,
                                      isOwnPost: isOwn,
                                    })
                                  }
                                >
                                  <text className="CommunityMoreBtn__text">⋯</text>
                                </view>
                              </view>
                              <view className="CommunityRecMetaRow">
                                {langMeta && (
                                  <view className="CommunityRow__langPill CommunityNoWrapPill CommunityRecCompactPill">
                                    <image
                                      src={langMeta.flag}
                                      mode="aspectFit"
                                      className="CommunityRow__langFlag"
                                    />
                                    <text className="CommunityRow__langPillText CommunityNoWrapText">
                                      {langMeta.label}
                                    </text>
                                  </view>
                                )}
                                <view className="CommunityRecBadge CommunityNoWrapPill CommunityRecCompactPill">
                                  <text className="CommunityRecBadge__text CommunityNoWrapText">
                                    {mediaLabel}
                                  </text>
                                </view>
                              </view>
                            </view>
                          </view>

                          <view className="CommunityRecScoreBar">
                            <view className="CommunityRecScoreLeft">
                              <text className="CommunityRecStars">{starGlyphs}</text>
                              <text className="CommunityRecScoreNum">
                                {`${rec.avgComprehension.toFixed(1)}/5`}
                              </text>
                            </view>
                            <view
                              className={`CommunityRecTierPill CommunityRecTierPill--${compTier}`}
                            >
                              <text
                                className={`CommunityRecTierPill__text CommunityRecTierPill__text--${compTier}`}
                              >
                                {tierLabel}
                              </text>
                            </view>
                          </view>

                          {rec.note.length > 0 && (
                            <view
                              className={`CommunityRecNoteBox CommunityRecNoteBox--${compTier}`}
                            >
                              <text className="CommunityRecNoteBox__text">{rec.note}</text>
                            </view>
                          )}

                          <view className="CommunityHairline" />

                          <view className="CommunityRecCard__footer">
                            <view className="CommunityRecCurator">
                              <view className="CommunityRecCurator__avatar">
                                {recAvatarSrc ? (
                                  <image
                                    src={recAvatarSrc}
                                    mode="aspectFill"
                                    className="CommunityAvatarPhoto"
                                  />
                                ) : (
                                  <text className="CommunityRecCurator__initials">
                                    {initials}
                                  </text>
                                )}
                              </view>
                              <text className="CommunityRecCurator__name">{rec.authorName}</text>
                              {isOwn && (
                                <text className="CommunityYouText">
                                  {`(${STRINGS.community.youBadge})`}
                                </text>
                              )}
                            </view>

                            {!isOwn && (
                              <AppButton
                                variant={inLib ? 'secondary' : 'primary'}
                                size="sm"
                                disabled={inLib}
                                testId={`community-rec-add-${rec.id}`}
                                label={
                                  inLib
                                    ? STRINGS.community.recInLibraryBtn
                                    : STRINGS.community.recAddToLibraryBtn
                                }
                                onPress={() => {
                                  if (inLib) return;
                                  store.addLibraryItem({
                                    title: rec.title,
                                    language: rec.language,
                                    media: rec.media,
                                    category: inferDefaultCategoryForMedia(rec.media),
                                    status: 'ongoing',
                                    notes: rec.note || undefined,
                                  });
                                  showToast(STRINGS.community.recAddedToast, 'success');
                                }}
                              />
                            )}
                          </view>
                        </view>
                      );
                    })}
                  </view>
                )}
              </view>
            ) : subTab === 'squads' ? (
              <view className="Card CommunityFeedCard" data-testid="community-squads-card">
                <view className="RowBetween CommunityBoardHeaderRow">
                  <text className="SectionTitle">{STRINGS.community.squadTitle}</text>
                </view>

                {squads.length > 0 && (
                  <view className="CommunitySquadActionBar">
                    <AppButton
                      variant="secondary"
                      size="sm"
                      flex
                      testId="community-open-join-squad-btn"
                      label={STRINGS.community.squadJoinBtn}
                      onPress={() => setJoinSquadOpen(true)}
                    />
                    <AppButton
                      variant="primary"
                      size="sm"
                      flex
                      testId="community-open-create-squad-btn"
                      label={STRINGS.community.squadCreateBtn}
                      onPress={() => setCreateSquadOpen(true)}
                    />
                  </view>
                )}

                {squadError ? (
                  <view className="CommunityInlineState CommunityInlineState--error">
                    <view className="CommunityErrorIconWrap">
                      <Icon name="shield" size={20} color="#f87171" />
                    </view>
                    <text className="CommunityErrorText">{squadError}</text>
                    <AppButton
                      variant="secondary"
                      size="sm"
                      testId="community-squad-retry-btn"
                      label={STRINGS.community.retryBtn}
                      onPress={fetchSquads}
                    />
                  </view>
                ) : loadingSquads ? (
                  <view className="CommunityInlineState">
                    <text className="MutedText">{STRINGS.community.squadLoading}</text>
                  </view>
                ) : squads.length === 0 ? (
                  <view className="CommunityInlineState CommunityInlineState--empty CommunityEmptyHero">
                    <view className="CommunityGateIconWrap">
                      <Icon name="squad" size={24} color={shieldColor} />
                    </view>
                    <text className="CommunityEmptyTitle">
                      {STRINGS.community.squadEmptyTitle}
                    </text>
                    <text className="CommunityEmptyDesc">
                      {STRINGS.community.squadEmptyDesc}
                    </text>
                    <view className="CommunityEmptyActions">
                      <AppButton
                        variant="secondary"
                        size="sm"
                        flex
                        label={STRINGS.community.squadJoinBtn}
                        onPress={() => setJoinSquadOpen(true)}
                      />
                      <AppButton
                        variant="primary"
                        size="sm"
                        flex
                        label={STRINGS.community.squadCreateBtn}
                        onPress={() => setCreateSquadOpen(true)}
                      />
                    </view>
                  </view>
                ) : (
                  <view className="CommunitySquadList">
                    {squads.map((squad) => {
                      const progress = computeSquadCollectiveProgress(squad);
                      const isOwner = currentUid.length > 0 && squad.ownerUid === currentUid;
                      const squadLangMeta =
                        squad.language !== 'all' ? LANGUAGE_MAP[squad.language] : null;
                      return (
                        <view
                          key={squad.id}
                          className="CommunitySquadCard"
                          data-testid={`community-squad-item-${squad.id}`}
                        >
                          <view className="CommunitySquadCard__top">
                            <view className="CommunitySquadHeroLeft">
                              <view className="CommunitySquadCrest">
                                <Icon name="squad" size={21} color="#38bdf8" />
                              </view>
                              <view className="CommunitySquadCard__titleWrap">
                                <text className="CommunitySquadCard__name">{squad.name}</text>
                              </view>
                            </view>

                            <view
                              data-testid={`community-squad-code-${squad.id}`}
                              className="CommunityInvitePill"
                              bindtap={() =>
                                showToast(
                                  formatString(STRINGS.community.squadInviteCopiedToast, {
                                    code: squad.inviteCode,
                                  }),
                                  'success',
                                )
                              }
                            >
                              <text className="CommunityInvitePill__label">
                                {STRINGS.community.squadInviteCodeLabel}
                              </text>
                              <text className="CommunityInvitePill__code">
                                {squad.inviteCode}
                              </text>
                            </view>
                          </view>

                          <view className="CommunitySquadMetaBar">
                            <view className="CommunitySquadMetaPill CommunityNoWrapPill">
                              <text className="CommunitySquadMetaPill__text CommunityNoWrapText">
                                {formatString(STRINGS.community.squadMembersCount, {
                                  count: progress.memberCount,
                                })}
                              </text>
                            </view>
                            {squadLangMeta ? (
                              <view className="CommunityRow__langPill CommunityNoWrapPill">
                                <image
                                  src={squadLangMeta.flag}
                                  mode="aspectFit"
                                  className="CommunityRow__langFlag"
                                />
                                <text className="CommunityRow__langPillText CommunityNoWrapText">
                                  {squadLangMeta.label}
                                </text>
                              </view>
                            ) : (
                              <view className="CommunityRow__langPill CommunityNoWrapPill">
                                <Icon name="globe" size={11} color={shieldColor} />
                                <text className="CommunityRow__langPillText CommunityNoWrapText">
                                  {STRINGS.common.scope.allLanguages}
                                </text>
                              </view>
                            )}
                          </view>

                          <view className="CommunitySquadChallengeBox">
                            <view className="RowBetween">
                              <view className="CommunitySquadChallengeTitleRow">
                                <Icon name="challenge-target" size={16} color="#38bdf8" />
                                <view className="CommunitySquadChallengeTitleStack">
                                  <text className="CommunitySquadChallengeBox__heading">
                                    {STRINGS.community.squadChallengeHeading}
                                  </text>
                                  <text className="CommunitySquadChallengeBox__title">
                                    {formatString(STRINGS.community.squadChallengeSchedule, {
                                      days: squad.challengeDays,
                                      minutes: squad.dailyTargetMinutes,
                                    })}
                                  </text>
                                </view>
                              </view>
                              <view className="CommunitySquadPctPill">
                                <text className="CommunitySquadChallengeBox__pct">
                                  {`${progress.percent}%`}
                                </text>
                              </view>
                            </view>
                            <HorizontalIndicator percentage={progress.percent} height={9} />
                            <view className="RowBetween">
                              <text className="CommunitySquadChallengeBox__stat">
                                {formatString(STRINGS.community.squadProgressSummary, {
                                  achieved: formatDuration(progress.totalAchievedMinutes),
                                  target: formatDuration(progress.totalTargetMinutes),
                                })}
                              </text>
                              <view className="CommunitySquadActiveRow">
                                <view className="CommunitySquadActiveDot" />
                                <text className="MutedText">
                                  {formatString(STRINGS.community.squadActiveMembers, {
                                    active: progress.activeMembersCount,
                                    total: progress.memberCount,
                                  })}
                                </text>
                              </view>
                            </view>
                          </view>

                          <view className="CommunityHairline" />

                          <view className="CommunitySquadMembers">
                            <text className="CommunitySquadMembers__title">
                              {STRINGS.community.squadLeaderboardTitle}
                            </text>
                            {progress.rankedMembers.map((member, idx) => {
                              const rMeta = RARITY_META[member.titleRarity] ?? RARITY_META.common;
                              const isMe = currentUid.length > 0 && member.uid === currentUid;
                              const isSquadOwner = member.uid === squad.ownerUid;
                              const memberAvatar = isMe
                                ? store.avatarUri || member.avatarUrl
                                : member.avatarUrl;
                              const rankTier =
                                idx === 0
                                  ? 'gold'
                                  : idx === 1
                                    ? 'silver'
                                    : idx === 2
                                      ? 'bronze'
                                      : '';
                              return (
                                <view
                                  key={member.uid}
                                  className={
                                    isMe
                                      ? 'CommunitySquadMemberRow CommunitySquadMemberRow--me'
                                      : 'CommunitySquadMemberRow'
                                  }
                                >
                                  <view
                                    className={
                                      rankTier
                                        ? `CommunitySquadRank CommunitySquadRank--${rankTier}`
                                        : 'CommunitySquadRank'
                                    }
                                  >
                                    <text className="CommunitySquadRank__text">
                                      {`#${idx + 1}`}
                                    </text>
                                  </view>
                                  <view
                                    className="CommunitySquadMemberRow__avatar"
                                    style={{ borderColor: rMeta.color }}
                                  >
                                    {memberAvatar ? (
                                      <image
                                        src={memberAvatar}
                                        mode="aspectFill"
                                        className="CommunityAvatarPhoto"
                                      />
                                    ) : (
                                      <text className="CommunitySquadMemberRow__avatarText">
                                        {member.avatarInitials}
                                      </text>
                                    )}
                                  </view>
                                  <view className="CommunitySquadMemberRow__info">
                                    <view className="CommunityRow__nameLine">
                                      <text className="CommunitySquadMemberRow__name">
                                        {member.displayName}
                                      </text>
                                      {isMe && (
                                        <text className="CommunityYouText">
                                          {`(${STRINGS.community.youBadge})`}
                                        </text>
                                      )}
                                    </view>
                                    <view className="CommunitySquadMemberSubRow">
                                      <text className="MutedText">
                                        {formatString(STRINGS.community.activeDaysValue, {
                                          days: member.weeklyActiveDays,
                                        })}
                                      </text>
                                      {isSquadOwner && (
                                        <view className="CommunityOwnerTag">
                                          <text className="CommunityOwnerTag__text">
                                            {STRINGS.community.squadOwnerBadge}
                                          </text>
                                        </view>
                                      )}
                                    </view>
                                  </view>
                                  <view className="CommunitySquadMemberRow__metrics">
                                    <text className="CommunitySquadMemberRow__stat">
                                      {formatDuration(
                                        squad.challengeDays <= 7
                                          ? member.weeklyVerifiedMinutes
                                          : member.monthlyVerifiedMinutes,
                                      )}
                                    </text>
                                    <view className="CommunityStreakInline">
                                      <Icon name="flame" size={11} color="#f59e0b" />
                                      <text className="CommunityStreakInline__text">
                                        {formatString(STRINGS.community.streakValue, {
                                          days: member.currentStreak,
                                        })}
                                      </text>
                                    </view>
                                  </view>
                                </view>
                              );
                            })}
                          </view>

                          <view className="CommunityHairline" />

                          <view className="CommunitySquadFooter">
                            <AppButton
                              variant={isOwner ? 'danger' : 'secondary'}
                              size="sm"
                              testId={`community-squad-action-${squad.id}`}
                              label={
                                isOwner
                                  ? STRINGS.community.squadDeleteBtn
                                  : STRINGS.community.squadLeaveBtn
                              }
                              onPress={() =>
                                setSquadConfirm({
                                  mode: isOwner ? 'delete' : 'leave',
                                  squad,
                                })
                              }
                            />
                          </view>
                        </view>
                      );
                    })}
                  </view>
                )}
              </view>
            ) : subTab === 'feed' ? (
              <view className="Card CommunityFeedCard" data-testid="community-feed-card">
                <view className="RowBetween CommunityBoardHeaderRow">
                  <text className="SectionTitle">{STRINGS.community.feedTitle}</text>
                  <view className="CommunityFeedHeaderActions">
                    <AppButton
                      variant="primary"
                      size="sm"
                      testId="community-open-share-btn"
                      label={STRINGS.community.feedShareBtn}
                      onPress={() => setShareSheetOpen(true)}
                    />
                  </view>
                </view>

                {feedError ? (
                  <view className="CommunityInlineState CommunityInlineState--error">
                    <view className="CommunityErrorIconWrap">
                      <Icon name="shield" size={20} color="#f87171" />
                    </view>
                    <text className="CommunityErrorText">{feedError}</text>
                    <AppButton
                      variant="secondary"
                      size="sm"
                      testId="community-feed-retry-btn"
                      label={STRINGS.community.retryBtn}
                      onPress={fetchFeed}
                    />
                  </view>
                ) : loadingFeed ? (
                  <view className="CommunityInlineState">
                    <text className="MutedText">{STRINGS.community.feedLoading}</text>
                  </view>
                ) : visibleFeedPosts.length === 0 ? (
                  <view className="CommunityInlineState CommunityInlineState--empty">
                    <view className="CommunityGateIconWrap CommunityGateIconWrap--sm">
                      <Icon name="spark" size={20} color={shieldColor} />
                    </view>
                    <text className="CommunityEmptyTitle">
                      {STRINGS.community.feedEmptyTitle}
                    </text>
                    <text className="CommunityEmptyDesc">
                      {STRINGS.community.feedEmptyDesc}
                    </text>
                  </view>
                ) : (
                  <view className="CommunityFeedList">
                    {visibleFeedPosts.map((post) => {
                      const rMeta = RARITY_META[post.titleRarity] ?? RARITY_META.common;
                      const langMeta = LANGUAGE_MAP[post.language];
                      const isOwn = currentUid.length > 0 && post.authorUid === currentUid;
                      const postAvatarSrc = isOwn
                        ? store.avatarUri || post.authorAvatarUrl || avatarByUid.get(post.authorUid)
                        : post.authorAvatarUrl || avatarByUid.get(post.authorUid);
                      return (
                        <view key={post.id} className="CommunityPostCard">
                          <view className="CommunityPostCard__top">
                            <view className="CommunityPostCard__author">
                              <view
                                className="CommunityRow__avatar"
                                style={{ borderColor: rMeta.color }}
                              >
                                {postAvatarSrc ? (
                                  <image
                                    src={postAvatarSrc}
                                    mode="aspectFill"
                                    className="CommunityAvatarPhoto"
                                  />
                                ) : (
                                  <text className="CommunityRow__avatarText">
                                    {post.authorInitials}
                                  </text>
                                )}
                              </view>
                              <view className="CommunityPostCard__authorMeta">
                                <view className="CommunityRow__nameLine">
                                  <text className="CommunityRow__name">{post.authorName}</text>
                                  {isOwn && (
                                  <text className="CommunityYouText">
                                    {`(${STRINGS.community.youBadge})`}
                                  </text>
                                  )}
                                </view>
                                <view className="CommunityPostCard__badges">
                                  <view className={`CommunityKindPill CommunityKindPill--${post.kind}`}>
                                    <text className="CommunityKindPill__text">
                                      {getKindLabel(post.kind)}
                                    </text>
                                  </view>
                                  {langMeta && (
                                    <view className="CommunityRow__langMeta">
                                      <image
                                        src={langMeta.flag}
                                        mode="aspectFit"
                                        className="CommunityRow__langFlag"
                                      />
                                      <text className="MutedText">{langMeta.label}</text>
                                    </view>
                                  )}
                                </view>
                              </view>
                            </view>

                            <view
                              data-testid={`community-post-more-${post.id}`}
                              className="CommunityMoreBtn"
                              bindtap={() =>
                                setModTarget({
                                  targetType: 'post',
                                  targetId: post.id,
                                  userUid: post.authorUid,
                                  displayName: post.authorName,
                                  isOwnPost: isOwn,
                                })
                              }
                            >
                              <text className="CommunityMoreBtn__text">⋯</text>
                            </view>
                          </view>

                          <view className="CommunityPostCard__body">
                            <text className="CommunityPostCard__title">{post.title}</text>
                            {post.subtitle.length > 0 && (
                              <text className="MutedText">{post.subtitle}</text>
                            )}
                          </view>

                          <view className="CommunityCheerRow">
                            {CHEER_EMOJIS.map((ch) => {
                              const active = post.myCheer === ch.id;
                              const count = post.cheerCounts[ch.id] ?? 0;
                              return (
                                <view
                                  key={ch.id}
                                  data-testid={`community-cheer-${post.id}-${ch.id}`}
                                  className={
                                    active
                                      ? 'CommunityCheerPill CommunityCheerPill--active'
                                      : 'CommunityCheerPill'
                                  }
                                  bindtap={() => handleToggleCheer(post.id, ch.id)}
                                >
                                  <text className="CommunityCheerPill__glyph">{ch.glyph}</text>
                                  <text
                                    className={
                                      active
                                        ? 'CommunityCheerPill__count CommunityCheerPill__count--active'
                                        : 'CommunityCheerPill__count'
                                    }
                                  >
                                    {`${count}`}
                                  </text>
                                </view>
                              );
                            })}
                          </view>
                        </view>
                      );
                    })}
                  </view>
                )}
              </view>
            ) : (
          <view className="Card CommunityBoardCard" data-testid="community-leaderboard-card">
            <view className="RowBetween CommunityBoardHeaderRow">
              <view className="CommunityTitleWithInfo">
                <text className="SectionTitle">{STRINGS.community.leaderboardTitle}</text>
                <view className="CommunityInfoAnchor">
                  <view
                    data-testid="community-fairness-info-btn"
                    className={
                      fairnessInfoOpen
                        ? 'CommunityInfoIconBtn CommunityInfoIconBtn--active'
                        : 'CommunityInfoIconBtn'
                    }
                    bindtap={() => setFairnessInfoOpen((prev) => !prev)}
                  >
                    <text className="CommunityInfoIconBtn__text">i</text>
                  </view>
                  {fairnessInfoOpen && <view className="CommunityFairnessTooltip__caret" />}
                </view>
              </view>
            </view>

            {fairnessInfoOpen && (
              <>
                <view
                  className="CommunityLocalBackdrop"
                  bindtap={() => setFairnessInfoOpen(false)}
                />
                <view
                  data-testid="community-fairness-tooltip"
                  className="CommunityFairnessTooltip"
                  catchtap={() => setFairnessInfoOpen(false)}
                >
                  <Icon name="shield" size={14} color={isLight ? '#059669' : '#34d399'} />
                  <text className="CommunityFairnessTooltip__text">
                    {STRINGS.community.leaderboardHint}
                  </text>
                </view>
              </>
            )}

            {/* Sleek Full-Width Language Selector */}
            <view
              data-testid="community-lang-filter-btn"
              className="CommunityLangSelectorBtn"
              bindtap={() => setLangDialogOpen(true)}
            >
              <view className="CommunityLangSelectorBtn__left">
                {languageFilter !== 'all' && LANGUAGE_MAP[languageFilter] ? (
                  <image
                    src={LANGUAGE_MAP[languageFilter].flag}
                    mode="aspectFit"
                    className="CommunityLangSelectorBtn__flag"
                  />
                ) : (
                  <Icon name="globe" size={15} color={shieldColor} />
                )}
                <text className="CommunityLangSelectorBtn__text">
                  {languageFilter === 'all'
                    ? STRINGS.common.scope.allLanguages
                    : LANGUAGE_MAP[languageFilter]?.label ?? languageFilter}
                </text>
              </view>
              <ExpandChevron
                expanded={langDialogOpen}
                size={11}
                theme={store.settings.theme}
              />
            </view>

            {/* Compact 2-Column Filters */}
            <view className="CommunityFilterRow">
              <view className="CommunitySegment">
                {(['weekly', 'monthly'] as const).map((p) => {
                  const active = period === p;
                  return (
                    <view
                      key={p}
                      className={
                        active
                          ? 'CommunitySegment__item CommunitySegment__item--active'
                          : 'CommunitySegment__item'
                      }
                      bindtap={() => setPeriod(p)}
                    >
                      <text
                        className={
                          active
                            ? 'CommunitySegment__text CommunitySegment__text--active'
                            : 'CommunitySegment__text'
                        }
                      >
                        {p === 'weekly'
                          ? STRINGS.community.periodWeekly
                          : STRINGS.community.periodMonthly}
                      </text>
                    </view>
                  );
                })}
              </view>

              <view className="CommunitySegment">
                {(['consistency', 'minutes'] as const).map((m) => {
                  const active = mode === m;
                  return (
                    <view
                      key={m}
                      className={
                        active
                          ? 'CommunitySegment__item CommunitySegment__item--modeActive'
                          : 'CommunitySegment__item'
                      }
                      bindtap={() => setMode(m)}
                    >
                      <text
                        className={
                          active
                            ? 'CommunitySegment__text CommunitySegment__text--modeActive'
                            : 'CommunitySegment__text'
                        }
                      >
                        {m === 'consistency'
                          ? STRINGS.community.modeConsistency
                          : STRINGS.community.modeMinutes}
                      </text>
                    </view>
                  );
                })}
              </view>
            </view>

            {boardError ? (
              <view className="CommunityInlineState CommunityInlineState--error">
                <view className="CommunityErrorIconWrap">
                  <Icon name="shield" size={20} color="#f87171" />
                </view>
                <text className="CommunityErrorText">{boardError}</text>
                <AppButton
                  variant="secondary"
                  size="sm"
                  testId="community-retry-btn"
                  label={STRINGS.community.retryBtn}
                  onPress={fetchBoard}
                />
              </view>
            ) : loadingBoard ? (
              <view className="CommunityInlineState">
                <text className="MutedText">{STRINGS.community.leaderboardLoading}</text>
              </view>
            ) : rankedEntries.length === 0 ? (
              <view className="CommunityInlineState CommunityInlineState--empty">
                <view className="CommunityGateIconWrap CommunityGateIconWrap--sm">
                  <Icon name="compass" size={20} color={shieldColor} />
                </view>
                <text className="CommunityEmptyTitle">
                  {STRINGS.community.leaderboardEmptyTitle}
                </text>
                <text className="CommunityEmptyDesc">
                  {STRINGS.community.leaderboardEmptyDesc}
                </text>
              </view>
            ) : (
              <view className="CommunityBoardContent">
                {/* Top 3 Podium */}
                {showPodium && (
                  <view className="CommunityPodium">
                    {podiumEntries.map(({ entry, rank }) => {
                      const isMe = currentUid.length > 0 && entry.uid === currentUid;
                      const podiumTone =
                        rank === 1 ? 'gold' : rank === 2 ? 'silver' : 'bronze';
                      const rMeta = RARITY_META[entry.titleRarity] ?? RARITY_META.common;
                      const langMeta = LANGUAGE_MAP[entry.primaryLanguage];
                      const avatarSrc = entry.avatarUrl || (isMe && store.avatarUri ? store.avatarUri : '');
                      return (
                        <view
                          key={entry.uid}
                          className={[
                            'CommunityPodiumCard',
                            `CommunityPodiumCard--${podiumTone}`,
                            isMe ? 'CommunityPodiumCard--me' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          {rank === 1 && (
                            <view className="CommunityPodiumCrown">
                              <Icon name="crown" size={16} color="#fbbf24" />
                            </view>
                          )}
                          <view
                            className={`CommunityPodiumAvatar CommunityPodiumAvatar--${podiumTone}`}
                            style={{ borderColor: rank === 1 ? '#fbbf24' : rMeta.color }}
                          >
                            {avatarSrc ? (
                              <image
                                src={avatarSrc}
                                mode="aspectFill"
                                className="CommunityAvatarPhoto"
                              />
                            ) : (
                              <text className="CommunityPodiumAvatar__text">
                                {entry.avatarInitials}
                              </text>
                            )}
                          </view>
                          <view className={`CommunityPodiumRank CommunityPodiumRank--${podiumTone}`}>
                            <text className="CommunityPodiumRank__text">{`#${rank}`}</text>
                          </view>
                          <text className="CommunityPodiumName">{entry.displayName}</text>
                          {langMeta && (
                            <view className="CommunityPodiumLang">
                              <image
                                src={langMeta.flag}
                                mode="aspectFit"
                                className="CommunityPodiumLang__flag"
                              />
                              <text className="CommunityPodiumLang__text">{langMeta.label}</text>
                            </view>
                          )}
                          <view className="CommunityPodiumMetricPill">
                            <text className="CommunityPodiumMetric">
                              {formatPrimaryMetric(entry)}
                            </text>
                          </view>
                          <view className="CommunityStreakInline">
                            <Icon name="flame" size={11} color="#f59e0b" />
                            <text className="CommunityStreakInline__text">
                              {formatString(STRINGS.community.streakValue, {
                                days: entry.currentStreak,
                              })}
                            </text>
                          </view>
                        </view>
                      );
                    })}
                  </view>
                )}

                {/* Ranked Rows */}
                {listEntries.length > 0 && (
                  <view className="CommunityBoardList">
                    {listEntries.map((entry, idx) => {
                      const rank = showPodium ? idx + 4 : idx + 1;
                      const isMe = currentUid.length > 0 && entry.uid === currentUid;
                      const rMeta = RARITY_META[entry.titleRarity] ?? RARITY_META.common;
                      const langMeta = LANGUAGE_MAP[entry.primaryLanguage];
                      const rowClasses = [
                        'CommunityRow',
                        rank === 1 ? 'CommunityRow--gold' : '',
                        rank === 2 ? 'CommunityRow--silver' : '',
                        rank === 3 ? 'CommunityRow--bronze' : '',
                        isMe ? 'CommunityRow--me' : '',
                      ]
                        .filter(Boolean)
                        .join(' ');
                      const rankBadgeClass =
                        rank === 1
                          ? 'CommunityRankBadge CommunityRankBadge--gold'
                          : rank === 2
                            ? 'CommunityRankBadge CommunityRankBadge--silver'
                            : rank === 3
                              ? 'CommunityRankBadge CommunityRankBadge--bronze'
                              : 'CommunityRankBadge';
                      const avatarSrc = entry.avatarUrl || (isMe && store.avatarUri ? store.avatarUri : '');
                      return (
                        <view key={entry.uid} className={rowClasses}>
                          <view className="CommunityRow__top">
                            <view className={rankBadgeClass}>
                              {rank === 1 && (
                                <Icon name="crown" size={11} color="#fbbf24" />
                              )}
                              <text className="CommunityRankBadge__text">{`#${rank}`}</text>
                            </view>

                            <view
                              className="CommunityRow__avatar"
                              style={{ borderColor: rank === 1 ? '#fbbf24' : rMeta.color }}
                            >
                              {avatarSrc ? (
                                <image
                                  src={avatarSrc}
                                  mode="aspectFill"
                                  className="CommunityAvatarPhoto"
                                />
                              ) : (
                                <text className="CommunityRow__avatarText">
                                  {entry.avatarInitials}
                                </text>
                              )}
                            </view>

                            <view className="CommunityRow__info">
                              <view className="CommunityRow__nameLine">
                                <text className="CommunityRow__name">{entry.displayName}</text>
                                {isMe && (
                                  <text className="CommunityYouText">
                                    {`(${STRINGS.community.youBadge})`}
                                  </text>
                                )}
                              </view>
                              <text
                                className="CommunityRow__title"
                                style={{ color: isLight ? rMeta.lightColor : rMeta.color }}
                              >
                                {entry.titleName}
                              </text>
                            </view>

                            <view className="CommunityRow__topRight">
                              {langMeta && (
                                <view className="CommunityRow__langPill">
                                  <image
                                    src={langMeta.flag}
                                    mode="aspectFit"
                                    className="CommunityRow__langFlag"
                                  />
                                  <text className="CommunityRow__langPillText">
                                    {langMeta.label}
                                  </text>
                                </view>
                              )}
                              {!isMe && (
                                <view
                                  data-testid={`community-profile-more-${entry.uid}`}
                                  className="CommunityMoreBtn CommunityMoreBtn--sm"
                                  bindtap={() =>
                                    setModTarget({
                                      targetType: 'profile',
                                      targetId: entry.uid,
                                      userUid: entry.uid,
                                      displayName: entry.displayName,
                                    })
                                  }
                                >
                                  <text className="CommunityMoreBtn__text">⋯</text>
                                </view>
                              )}
                            </view>
                          </view>

                          <view className="CommunityRow__metricsBar">
                            <view className="CommunityRow__metricItem">
                              <text className="CommunityRow__primaryStat">
                                {formatPrimaryMetric(entry)}
                              </text>
                            </view>
                            <view className="CommunityRow__metricDivider" />
                            <view className="CommunityRow__metricItem">
                              <text className="CommunityRow__secondaryStat">
                                {formatSecondaryMetric(entry)}
                              </text>
                            </view>
                            <view className="CommunityRow__metricDivider" />
                            <view className="CommunityRow__metricItem">
                              <view className="CommunityStreakInline">
                                <Icon name="flame" size={12} color="#f59e0b" />
                                <text className="CommunityStreakInline__text">
                                  {formatString(STRINGS.community.streakValue, {
                                    days: entry.currentStreak,
                                  })}
                                </text>
                              </view>
                            </view>
                          </view>
                        </view>
                      );
                    })}
                  </view>
                )}
              </view>
            )}
          </view>
            )}
          </>
        )}
      </view>
        </view>
    </scroll-view>

      <ShareMilestoneSheet
        visible={shareSheetOpen}
        candidates={shareCandidates}
        submitting={submittingPost}
        userName={store.userName}
        avatarUri={store.avatarUri}
        titleName={activeTitle.title}
        titleColor={isLight ? activeRarityMeta.lightColor : activeRarityMeta.color}
        onShare={handleShareMilestone}
        onClose={() => setShareSheetOpen(false)}
      />

      <ModerationActionSheet
        target={modTarget}
        onBlockUser={handleBlockUser}
        onOpenReport={(next) => setReportTarget(next)}
        onDeleteOwnPost={(id) => handleDeleteOwnPost(id, modTarget?.targetType)}
        onClose={() => setModTarget(null)}
      />

      <ShareRecommendationSheet
        visible={shareRecOpen}
        authorName={store.userName}
        defaultLanguage={store.selectedLanguage}
        mediaTypes={store.mediaTypes.map((m) => ({ id: m.id, label: m.title }))}
        libraryItems={unsharedLibraryForRec}
        logs={store.logs}
        submitting={submittingRec}
        onSubmit={(payloadJson) => {
          setSubmittingRec(true);
          if (!communityCreateRecommendation(payloadJson)) {
            setSubmittingRec(false);
          }
        }}
        onClose={() => setShareRecOpen(false)}
      />

      {recFilterOpen && (
        <BottomSheet
          visible
          onClose={() => setRecFilterOpen(false)}
          title={STRINGS.community.recFilterSheetTitle}
          subtitle={STRINGS.community.recFilterSheetSubtitle}
          hideCloseButton
          scrollable
          testId="community-rec-filter-sheet"
          footer={
            <>
              <AppButton
                variant="secondary"
                flex
                label={STRINGS.community.recFilterResetBtn}
                onPress={() => {
                  setRecMediaFilter('all');
                  setRecCompFilter('all');
                }}
              />
              <AppButton
                variant="primary"
                flex
                label={STRINGS.community.recFilterApplyBtn}
                onPress={() => setRecFilterOpen(false)}
              />
            </>
          }
        >
          <view className="CommunitySquadForm">
            <view className="CommunitySquadFieldGroup">
              <text className="MutedText">{STRINGS.community.recMediaLabel}</text>
              <OptionChips
                options={[
                  { id: 'all', label: STRINGS.community.recFilterAllMedia },
                  ...store.mediaTypes.map((mt) => ({ id: mt.id, label: mt.title })),
                ]}
                value={recMediaFilter}
                onChange={setRecMediaFilter}
              />
            </view>

            <view className="CommunitySquadFieldGroup">
              <text className="MutedText">{STRINGS.community.recCompInputLabel}</text>
              <OptionChips
                options={[
                  { id: 'all', label: STRINGS.community.recFilterCompAll },
                  { id: 'easy', label: STRINGS.community.recFilterCompEasy },
                  { id: 'medium', label: STRINGS.community.recFilterCompMedium },
                  { id: 'hard', label: STRINGS.community.recFilterCompHard },
                ]}
                value={recCompFilter}
                onChange={(v) => setRecCompFilter(v as RecommendationComprehensionFilter)}
              />
            </view>
          </view>
        </BottomSheet>
      )}

      <ReportSheet
        target={reportTarget}
        submitting={submittingReport}
        onSubmit={handleSubmitReport}
        onClose={() => setReportTarget(null)}
      />

      <CreateSquadSheet
        visible={createSquadOpen}
        defaultLanguage={languageFilter}
        submitting={submittingSquad}
        onSubmit={(payloadJson) => {
          setSubmittingSquad(true);
          if (!communityCreateSquad(payloadJson)) {
            setSubmittingSquad(false);
          }
        }}
        onClose={() => setCreateSquadOpen(false)}
      />

      <JoinSquadSheet
        visible={joinSquadOpen}
        submitting={submittingSquad}
        onSubmit={(inviteCode) => {
          setSubmittingSquad(true);
          if (!communityJoinSquad(inviteCode)) {
            setSubmittingSquad(false);
          }
        }}
        onClose={() => setJoinSquadOpen(false)}
      />

      <ConfirmDialog
        visible={squadConfirm !== null}
        title={
          squadConfirm?.mode === 'delete'
            ? STRINGS.community.squadDeleteConfirmTitle
            : STRINGS.community.squadLeaveConfirmTitle
        }
        description={
          squadConfirm?.mode === 'delete'
            ? STRINGS.community.squadDeleteConfirmDesc
            : STRINGS.community.squadLeaveConfirmDesc
        }
        confirmLabel={
          squadConfirm?.mode === 'delete'
            ? STRINGS.community.squadDeleteBtn
            : STRINGS.community.squadLeaveBtn
        }
        cancelLabel={STRINGS.common.actions.cancel}
        destructive={squadConfirm?.mode === 'delete'}
        onCancel={() => setSquadConfirm(null)}
        onConfirm={() => {
          if (!squadConfirm) return;
          const target = squadConfirm;
          setSquadConfirm(null);
          setSubmittingSquad(true);
          const ok =
            target.mode === 'delete'
              ? communityDeleteSquad(target.squad.id)
              : communityLeaveSquad(target.squad.id);
          if (!ok) setSubmittingSquad(false);
        }}
      />

      {langDialogOpen && (
        <view
          className="ModalBackdrop ModalBackdrop--center ModalBackdrop--enter"
          {...OVERLAY_TOUCH_GUARD}
        >
          <view className="LanguageDialog ConfirmDialog--enter" {...OVERLAY_SURFACE_GUARD}>
            <view className="LanguageDialog__header">
              <view className="ModalHeader__titleWrap">
                <text className="SectionTitle">{STRINGS.community.filterLanguageTitle}</text>
                <text className="MutedText">{STRINGS.community.filterLanguageSubtitle}</text>
              </view>
              <view
                className="FilterCloseIconBtn"
                data-testid="community-lang-dialog-close-btn"
                bindtap={() => setLangDialogOpen(false)}
              >
                <text className="FilterCloseIconBtn__text">✕</text>
              </view>
            </view>

            <view className="LanguageList">
              <view
                data-testid="community-lang-option-all"
                className={
                  languageFilter === 'all'
                    ? 'LanguageOption LanguageOption--active'
                    : 'LanguageOption'
                }
                bindtap={() => {
                  setLanguageFilter('all');
                  setLangDialogOpen(false);
                }}
              >
                <view className="LanguageOption__left">
                  <view className="CommunityAllLangIcon">
                    <Icon name="globe" size={16} color={shieldColor} />
                  </view>
                  <view className="LanguageOption__names">
                    <text className="LanguageOption__label">
                      {STRINGS.common.scope.allLanguages}
                    </text>
                    <text className="MutedText">{STRINGS.community.allLanguagesDesc}</text>
                  </view>
                </view>
                {languageFilter === 'all' && (
                  <text className="LanguageOption__check" style={{ color: shieldColor }}>
                    ✓
                  </text>
                )}
              </view>

              {LANGUAGES.map((lang) => {
                const selected = languageFilter === lang.id;
                return (
                  <view
                    key={lang.id}
                    data-testid={`community-lang-option-${lang.id}`}
                    className={
                      selected
                        ? 'LanguageOption LanguageOption--active'
                        : 'LanguageOption'
                    }
                    style={
                      selected
                        ? { borderColor: lang.color, backgroundColor: lang.softBg }
                        : undefined
                    }
                    bindtap={() => {
                      setLanguageFilter(lang.id);
                      setLangDialogOpen(false);
                    }}
                  >
                    <view className="LanguageOption__left">
                      <image src={lang.flag} mode="aspectFit" className="LanguageOption__flag" />
                      <view className="LanguageOption__names">
                        <text
                          className="LanguageOption__label"
                          style={selected ? { color: isLight ? '#0f172a' : lang.color } : undefined}
                        >
                          {lang.label}
                        </text>
                        <text className="MutedText">{lang.nativeLabel}</text>
                      </view>
                    </view>
                    {selected && (
                      <text className="LanguageOption__check" style={{ color: lang.color }}>
                        ✓
                      </text>
                    )}
                  </view>
                );
              })}
            </view>
          </view>
        </view>
      )}
    </view>
  );
}
