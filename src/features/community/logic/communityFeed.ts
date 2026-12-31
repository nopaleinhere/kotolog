import { getCurrentStreak } from '../../../shared/services/analytics';
import { isValidLanguageCode } from '../../../shared/services/storageMigration';
import type {
  AchievementRarity,
  ChallengeSprintItem,
  ImmersionLog,
  LanguageCode,
  MediaLibraryItem,
  StreakProtectionConfig,
} from '../../../shared/types/immersion';
import { deriveAvatarInitials, getVerifiedLiveMinutes } from './communityStats';

export type CommunityPostKind = 'milestone' | 'series_complete' | 'streak' | 'challenge';
export type CheerEmoji = 'fire' | 'clap' | 'star';
export type ReportTargetType = 'profile' | 'post' | 'recommendation';
export type ReportReason = 'spam' | 'inappropriate' | 'cheating' | 'harassment' | 'other';

export interface CommunityFeedPost {
  id: string;
  authorUid: string;
  authorName: string;
  authorInitials: string;
  authorAvatarUrl?: string;
  titleRarity: AchievementRarity;
  kind: CommunityPostKind;
  title: string;
  subtitle: string;
  language: LanguageCode;
  cheersCount: number;
  cheerCounts: Record<CheerEmoji, number>;
  myCheer: CheerEmoji | null;
  createdAt: string;
}

export interface ShareableMilestoneCandidate {
  id: string;
  kind: CommunityPostKind;
  title: string;
  subtitle: string;
  language: LanguageCode;
}

export const CHEER_EMOJIS: readonly { id: CheerEmoji; glyph: string }[] = [
  { id: 'fire', glyph: '🔥' },
  { id: 'clap', glyph: '👏' },
  { id: 'star', glyph: '⭐' },
] as const;

export const REPORT_REASONS: readonly ReportReason[] = [
  'spam',
  'inappropriate',
  'cheating',
  'harassment',
  'other',
] as const;

const VALID_KINDS: readonly CommunityPostKind[] = [
  'milestone',
  'series_complete',
  'streak',
  'challenge',
];
const VALID_RARITIES: readonly AchievementRarity[] = ['common', 'rare', 'epic', 'legendary'];
const VALID_CHEERS: readonly CheerEmoji[] = ['fire', 'clap', 'star'];

const HOUR_MILESTONES = [5, 10, 25, 50, 100, 200, 300, 500, 1000] as const;

export function sanitizeCommunityFeedPost(raw: unknown): CommunityFeedPost | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const id = typeof obj.id === 'string' && obj.id.trim().length > 0 ? obj.id.trim() : null;
  const authorUid =
    typeof obj.authorUid === 'string' && obj.authorUid.trim().length > 0
      ? obj.authorUid.trim()
      : null;
  const title =
    typeof obj.title === 'string' && obj.title.trim().length > 0
      ? obj.title.trim().slice(0, 100)
      : null;
  if (!id || !authorUid || !title) return null;

  const authorName =
    typeof obj.authorName === 'string' && obj.authorName.trim().length > 0
      ? obj.authorName.trim().slice(0, 40)
      : 'Learner';
  const authorInitials =
    typeof obj.authorInitials === 'string' && obj.authorInitials.trim().length > 0
      ? obj.authorInitials.trim().toUpperCase().slice(0, 4)
      : deriveAvatarInitials(authorName);
  const titleRarity: AchievementRarity = VALID_RARITIES.includes(
    obj.titleRarity as AchievementRarity,
  )
    ? (obj.titleRarity as AchievementRarity)
    : 'common';
  const kind: CommunityPostKind = VALID_KINDS.includes(obj.kind as CommunityPostKind)
    ? (obj.kind as CommunityPostKind)
    : 'milestone';
  const language: LanguageCode = isValidLanguageCode(obj.language) ? obj.language : 'ja';
  const subtitle = typeof obj.subtitle === 'string' ? obj.subtitle.trim().slice(0, 160) : '';

  const rawCounts =
    obj.cheerCounts && typeof obj.cheerCounts === 'object'
      ? (obj.cheerCounts as Record<string, unknown>)
      : {};
  const fire = Math.max(0, Math.round(Number(rawCounts.fire ?? 0) || 0));
  const clap = Math.max(0, Math.round(Number(rawCounts.clap ?? 0) || 0));
  const star = Math.max(0, Math.round(Number(rawCounts.star ?? 0) || 0));
  const sumCounts = fire + clap + star;

  const myCheer: CheerEmoji | null = VALID_CHEERS.includes(obj.myCheer as CheerEmoji)
    ? (obj.myCheer as CheerEmoji)
    : null;

  const rawTotal = Number(obj.cheersCount ?? 0);
  const cheersCount = sumCounts > 0 ? sumCounts : Math.max(0, Math.round(rawTotal || 0));

  const rawAvatarUrl = typeof obj.authorAvatarUrl === 'string' ? obj.authorAvatarUrl.trim() : '';
  const authorAvatarUrl =
    rawAvatarUrl.length > 0 &&
    rawAvatarUrl.length <= 60000 &&
    (rawAvatarUrl.startsWith('data:image/') || rawAvatarUrl.startsWith('https://'))
      ? rawAvatarUrl
      : undefined;

  return {
    id,
    authorUid,
    authorName,
    authorInitials,
    ...(authorAvatarUrl ? { authorAvatarUrl } : {}),
    titleRarity,
    kind,
    title,
    subtitle,
    language,
    cheersCount,
    cheerCounts: { fire, clap, star },
    myCheer,
    createdAt:
      typeof obj.createdAt === 'string' && obj.createdAt.trim().length > 0
        ? obj.createdAt.trim()
        : new Date().toISOString(),
  };
}

export function filterBlockedPosts<T extends { authorUid: string }>(
  posts: readonly T[],
  blockedUids: readonly string[] = [],
): T[] {
  if (blockedUids.length === 0) return posts.slice();
  const blocked = new Set(blockedUids);
  return posts.filter((post) => !blocked.has(post.authorUid));
}

export function filterBlockedProfiles<T extends { uid: string }>(
  profiles: readonly T[],
  blockedUids: readonly string[] = [],
): T[] {
  if (blockedUids.length === 0) return profiles.slice();
  const blocked = new Set(blockedUids);
  return profiles.filter((profile) => !blocked.has(profile.uid));
}

export function buildCommunityPostPayload(input: {
  authorName: string;
  titleRarity: AchievementRarity;
  kind: CommunityPostKind;
  title: string;
  subtitle: string;
  language: LanguageCode;
}) {
  const safeName = (input.authorName.trim() || 'KotoLog Learner').slice(0, 40);
  return {
    authorName: safeName,
    authorInitials: deriveAvatarInitials(safeName),
    titleRarity: VALID_RARITIES.includes(input.titleRarity) ? input.titleRarity : 'common',
    kind: VALID_KINDS.includes(input.kind) ? input.kind : 'milestone',
    title: input.title.trim().slice(0, 100),
    subtitle: input.subtitle.trim().slice(0, 160),
    language: isValidLanguageCode(input.language) ? input.language : 'ja',
    cheersCount: 0,
  };
}

export function buildReportPayload(input: {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details?: string;
}) {
  return {
    targetType: input.targetType,
    targetId: input.targetId.trim().slice(0, 128),
    reason: REPORT_REASONS.includes(input.reason) ? input.reason : 'other',
    details: (input.details ?? '').trim().slice(0, 300),
  };
}

export function applyOptimisticCheer(
  post: CommunityFeedPost,
  emoji: CheerEmoji,
): CommunityFeedPost {
  const nextCounts: Record<CheerEmoji, number> = { ...post.cheerCounts };
  let nextMyCheer: CheerEmoji | null = post.myCheer;

  if (post.myCheer === emoji) {
    nextCounts[emoji] = Math.max(0, nextCounts[emoji] - 1);
    nextMyCheer = null;
  } else {
    if (post.myCheer) {
      nextCounts[post.myCheer] = Math.max(0, nextCounts[post.myCheer] - 1);
    }
    nextCounts[emoji] = nextCounts[emoji] + 1;
    nextMyCheer = emoji;
  }

  return {
    ...post,
    myCheer: nextMyCheer,
    cheerCounts: nextCounts,
    cheersCount: nextCounts.fire + nextCounts.clap + nextCounts.star,
  };
}

export function getMilestoneSignature(item: {
  kind: CommunityPostKind;
  title: string;
  language: LanguageCode;
}): string {
  return `${item.kind}::${item.language}::${item.title.trim().toLowerCase()}`;
}

export function filterUnsharedMilestones(
  candidates: readonly ShareableMilestoneCandidate[],
  posts: readonly CommunityFeedPost[],
  currentUid: string,
  extraSharedKeys: readonly string[] = [],
): ShareableMilestoneCandidate[] {
  const shared = new Set<string>(extraSharedKeys);
  if (currentUid.length > 0) {
    for (const post of posts) {
      if (post.authorUid === currentUid) {
        shared.add(getMilestoneSignature(post));
      }
    }
  }
  return candidates.filter((candidate) => !shared.has(getMilestoneSignature(candidate)));
}

export function detectShareableMilestones(input: {
  logs: readonly ImmersionLog[];
  mediaLibrary?: readonly MediaLibraryItem[];
  challenges?: readonly ChallengeSprintItem[];
  selectedLanguage: LanguageCode;
  todayKey: string;
  streakProtection?: StreakProtectionConfig;
}): ShareableMilestoneCandidate[] {
  const {
    logs,
    mediaLibrary = [],
    challenges = [],
    selectedLanguage,
    todayKey,
    streakProtection,
  } = input;

  const candidates: ShareableMilestoneCandidate[] = [];

  // 1. Streak milestones (30d or 7d)
  const streak = getCurrentStreak(logs, todayKey, streakProtection);
  if (streak >= 30) {
    candidates.push({
      id: `streak_30_${streak}`,
      kind: 'streak',
      title: `Streak ${streak} Hari Berturut-turut`,
      subtitle: 'Konsistensi harian Live Timer terjaga lebih dari 1 bulan.',
      language: selectedLanguage,
    });
  } else if (streak >= 7) {
    candidates.push({
      id: `streak_7_${streak}`,
      kind: 'streak',
      title: `Streak ${streak} Hari`,
      subtitle: 'Menjaga kebiasaan imersi harian tanpa putus.',
      language: selectedLanguage,
    });
  }

  // 2. Verified live immersion hour milestones
  const totalVerifiedMinutes = logs.reduce((sum, log) => sum + getVerifiedLiveMinutes(log), 0);
  const totalVerifiedHours = Math.floor(totalVerifiedMinutes / 60);
  let bestHourMilestone = 0;
  for (const h of HOUR_MILESTONES) {
    if (totalVerifiedHours >= h) bestHourMilestone = h;
  }
  if (bestHourMilestone > 0) {
    candidates.push({
      id: `milestone_${bestHourMilestone}h`,
      kind: 'milestone',
      title: `Tembus ${bestHourMilestone} Jam Live Timer`,
      subtitle: `Total ${totalVerifiedHours} jam imersi terverifikasi tercapai.`,
      language: selectedLanguage,
    });
  }

  // 3. Completed media library series (up to 3 most recent)
  const completedSeries = mediaLibrary
    .filter((item) => item.status === 'completed')
    .slice(0, 3);
  for (const series of completedSeries) {
    candidates.push({
      id: `series_${series.id}`,
      kind: 'series_complete',
      title: `Menyelesaikan: ${series.title}`.slice(0, 100),
      subtitle:
        series.totalUnits && series.totalUnits > 0
          ? `${series.totalUnits} ${series.unitLabel || 'unit'} tuntas ditonton/dibaca.`
          : 'Satu seri pustaka konten berhasil diselesaikan.',
      language: series.language,
    });
  }

  // 4. Completed challenges (computed by verified live minutes or active days in range)
  for (const ch of challenges) {
    const scoped = logs.filter((log) => {
      if (log.dateKey < ch.startDateKey || log.dateKey > ch.endDateKey) return false;
      if (ch.language !== 'all' && (log.language ?? 'ja') !== ch.language) return false;
      return getVerifiedLiveMinutes(log) > 0;
    });
    const value =
      ch.type === 'hours'
        ? scoped.reduce((sum, log) => sum + getVerifiedLiveMinutes(log), 0)
        : new Set(scoped.map((log) => log.dateKey)).size;
    if (value >= ch.targetValue) {
      candidates.push({
        id: `challenge_${ch.id}`,
        kind: 'challenge',
        title: `Tantangan Selesai: ${ch.title}`.slice(0, 100),
        subtitle:
          ch.type === 'hours'
            ? `Target ${Math.round(ch.targetValue / 60)} jam berhasil dipenuhi.`
            : `Target ${ch.targetValue} hari aktif berhasil dipenuhi.`,
        language: ch.language === 'all' ? selectedLanguage : ch.language,
      });
    }
  }

  return candidates.slice(0, 8);
}
