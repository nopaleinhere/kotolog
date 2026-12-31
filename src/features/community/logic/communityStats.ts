import { getCurrentStreak } from '../../../shared/services/analytics';
import { shiftDateKey } from '../../../shared/services/dateUtils';
import { isValidLanguageCode } from '../../../shared/services/storageMigration';
import type {
  AchievementRarity,
  ImmersionLog,
  LanguageCode,
  StreakProtectionConfig,
} from '../../../shared/types/immersion';

export type LeaderboardPeriod = 'weekly' | 'monthly';
export type LeaderboardMode = 'consistency' | 'minutes';

export interface PublicProfileRecord {
  uid: string;
  displayName: string;
  avatarInitials: string;
  avatarUrl?: string;
  titleId: string;
  titleName: string;
  titleRarity: AchievementRarity;
  primaryLanguage: LanguageCode;
  languages: LanguageCode[];
  currentStreak: number;
  weeklyVerifiedMinutes: number;
  monthlyVerifiedMinutes: number;
  weeklyActiveDays: number;
  monthlyActiveDays: number;
  isPublic: boolean;
  updatedAt: string;
}

export interface VerifiedCommunityStats {
  currentStreak: number;
  weeklyVerifiedMinutes: number;
  monthlyVerifiedMinutes: number;
  weeklyActiveDays: number;
  monthlyActiveDays: number;
  languages: LanguageCode[];
}

const VALID_RARITIES: readonly AchievementRarity[] = ['common', 'rare', 'epic', 'legendary'];

const MAX_WEEKLY_MINUTES = 10080;
const MAX_MONTHLY_MINUTES = 44640;
const MAX_STREAK = 3650;
const MAX_AVATAR_URL_LENGTH = 60000;
const VALID_AVATAR_DATA_URL_PATTERN = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function sanitizePublicAvatarUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_AVATAR_URL_LENGTH) return undefined;
  if (VALID_AVATAR_DATA_URL_PATTERN.test(trimmed)) return trimmed;
  if (trimmed.startsWith('https://')) return trimmed;
  return undefined;
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

/**
 * Returns only verified Live Timer minutes for fair community leaderboards.
 * Quick-log entries are strictly excluded (0 minutes).
 */
export function getVerifiedLiveMinutes(log: ImmersionLog): number {
  if (log.source !== 'live_timer') return 0;
  const raw =
    typeof log.verifiedLiveMinutes === 'number' && Number.isFinite(log.verifiedLiveMinutes)
      ? log.verifiedLiveMinutes
      : log.durationMinutes;
  return Math.max(0, Math.round(raw));
}

export function deriveAvatarInitials(displayName: string): string {
  const cleaned = displayName.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'KL';
  const parts = cleaned.split(' ').filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase().slice(0, 2);
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function computeVerifiedCommunityStats(
  logs: readonly ImmersionLog[],
  options: {
    todayKey: string;
    streakProtection?: StreakProtectionConfig;
  },
): VerifiedCommunityStats {
  const { todayKey, streakProtection } = options;
  const weekStartKey = shiftDateKey(todayKey, -6);
  const monthStartKey = shiftDateKey(todayKey, -29);

  let weeklyMinutes = 0;
  let monthlyMinutes = 0;
  const weeklyDays = new Set<string>();
  const monthlyDays = new Set<string>();
  const languageSet = new Set<LanguageCode>();

  for (const log of logs) {
    const lang: LanguageCode = log.language ?? 'ja';
    languageSet.add(lang);

    const verified = getVerifiedLiveMinutes(log);
    if (verified <= 0) continue;

    if (log.dateKey >= monthStartKey && log.dateKey <= todayKey) {
      monthlyMinutes += verified;
      monthlyDays.add(log.dateKey);
    }
    if (log.dateKey >= weekStartKey && log.dateKey <= todayKey) {
      weeklyMinutes += verified;
      weeklyDays.add(log.dateKey);
    }
  }

  const streak = getCurrentStreak(logs, todayKey, streakProtection);

  return {
    currentStreak: clampInt(streak, 0, MAX_STREAK),
    weeklyVerifiedMinutes: clampInt(weeklyMinutes, 0, MAX_WEEKLY_MINUTES),
    monthlyVerifiedMinutes: clampInt(monthlyMinutes, 0, MAX_MONTHLY_MINUTES),
    weeklyActiveDays: clampInt(weeklyDays.size, 0, 7),
    monthlyActiveDays: clampInt(monthlyDays.size, 0, 31),
    languages: Array.from(languageSet).slice(0, 8),
  };
}

export interface BuildPublicProfileInput {
  userName: string;
  avatarUri?: string | null;
  titleId: string;
  titleName: string;
  titleRarity: AchievementRarity;
  primaryLanguage: LanguageCode;
  stats: VerifiedCommunityStats;
  isPublic: boolean;
}

/**
 * Builds a privacy-safe payload for `publicProfiles/{uid}`.
 * Strictly omits email, local avatar URI, and session notes.
 */
export function buildPublicProfilePayload(
  input: BuildPublicProfileInput,
): Omit<PublicProfileRecord, 'uid' | 'updatedAt'> {
  const safeName = (input.userName.trim() || 'KotoLog Learner').slice(0, 40);
  const safeLanguages = input.stats.languages.includes(input.primaryLanguage)
    ? input.stats.languages
    : [input.primaryLanguage, ...input.stats.languages].slice(0, 8);

  const safeAvatarUrl = sanitizePublicAvatarUrl(input.avatarUri);

  return {
    displayName: safeName,
    avatarInitials: deriveAvatarInitials(safeName),
    ...(safeAvatarUrl ? { avatarUrl: safeAvatarUrl } : {}),
    titleId: (input.titleId.trim() || 'starter_wanderer').slice(0, 60),
    titleName: (input.titleName.trim() || 'Novice Wanderer').slice(0, 60),
    titleRarity: VALID_RARITIES.includes(input.titleRarity) ? input.titleRarity : 'common',
    primaryLanguage: isValidLanguageCode(input.primaryLanguage) ? input.primaryLanguage : 'ja',
    languages: safeLanguages.slice(0, 8),
    currentStreak: clampInt(input.stats.currentStreak, 0, MAX_STREAK),
    weeklyVerifiedMinutes: clampInt(input.stats.weeklyVerifiedMinutes, 0, MAX_WEEKLY_MINUTES),
    monthlyVerifiedMinutes: clampInt(input.stats.monthlyVerifiedMinutes, 0, MAX_MONTHLY_MINUTES),
    weeklyActiveDays: clampInt(input.stats.weeklyActiveDays, 0, 7),
    monthlyActiveDays: clampInt(input.stats.monthlyActiveDays, 0, 31),
    isPublic: input.isPublic === true,
  };
}

export function sanitizePublicProfile(raw: unknown): PublicProfileRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const uid = typeof obj.uid === 'string' && obj.uid.trim().length > 0 ? obj.uid.trim() : null;
  const displayName =
    typeof obj.displayName === 'string' && obj.displayName.trim().length > 0
      ? obj.displayName.trim().slice(0, 40)
      : null;
  if (!uid || !displayName) return null;

  const primaryLanguage: LanguageCode = isValidLanguageCode(obj.primaryLanguage)
    ? obj.primaryLanguage
    : 'ja';
  const rawLangs = Array.isArray(obj.languages) ? obj.languages : [];
  const languages: LanguageCode[] = [];
  for (const item of rawLangs) {
    if (isValidLanguageCode(item) && !languages.includes(item)) {
      languages.push(item);
    }
    if (languages.length >= 8) break;
  }
  if (!languages.includes(primaryLanguage) && languages.length < 8) {
    languages.unshift(primaryLanguage);
  }

  const titleRarity: AchievementRarity = VALID_RARITIES.includes(
    obj.titleRarity as AchievementRarity,
  )
    ? (obj.titleRarity as AchievementRarity)
    : 'common';

  const safeAvatarUrl = sanitizePublicAvatarUrl(obj.avatarUrl);

  return {
    uid,
    displayName,
    avatarInitials:
      typeof obj.avatarInitials === 'string' && obj.avatarInitials.trim().length > 0
        ? obj.avatarInitials.trim().toUpperCase().slice(0, 4)
        : deriveAvatarInitials(displayName),
    ...(safeAvatarUrl ? { avatarUrl: safeAvatarUrl } : {}),
    titleId:
      typeof obj.titleId === 'string' && obj.titleId.trim().length > 0
        ? obj.titleId.trim().slice(0, 60)
        : 'starter_wanderer',
    titleName:
      typeof obj.titleName === 'string' && obj.titleName.trim().length > 0
        ? obj.titleName.trim().slice(0, 60)
        : 'Novice Wanderer',
    titleRarity,
    primaryLanguage,
    languages,
    currentStreak: clampInt(Number(obj.currentStreak ?? 0), 0, MAX_STREAK),
    weeklyVerifiedMinutes: clampInt(
      Number(obj.weeklyVerifiedMinutes ?? 0),
      0,
      MAX_WEEKLY_MINUTES,
    ),
    monthlyVerifiedMinutes: clampInt(
      Number(obj.monthlyVerifiedMinutes ?? 0),
      0,
      MAX_MONTHLY_MINUTES,
    ),
    weeklyActiveDays: clampInt(Number(obj.weeklyActiveDays ?? 0), 0, 7),
    monthlyActiveDays: clampInt(Number(obj.monthlyActiveDays ?? 0), 0, 31),
    isPublic: obj.isPublic !== false,
    updatedAt:
      typeof obj.updatedAt === 'string' && obj.updatedAt.trim().length > 0
        ? obj.updatedAt.trim()
        : new Date().toISOString(),
  };
}

export function sortLeaderboardEntries(
  entries: readonly PublicProfileRecord[],
  options: {
    period: LeaderboardPeriod;
    mode: LeaderboardMode;
    language: 'all' | LanguageCode;
  },
): PublicProfileRecord[] {
  const { period, mode, language } = options;
  const filtered = entries.filter((entry) => {
    if (!entry.isPublic) return false;
    if (language === 'all') return true;
    return entry.primaryLanguage === language || entry.languages.includes(language);
  });

  return filtered.slice().sort((a, b) => {
    const aDays = period === 'weekly' ? a.weeklyActiveDays : a.monthlyActiveDays;
    const bDays = period === 'weekly' ? b.weeklyActiveDays : b.monthlyActiveDays;
    const aMin = period === 'weekly' ? a.weeklyVerifiedMinutes : a.monthlyVerifiedMinutes;
    const bMin = period === 'weekly' ? b.weeklyVerifiedMinutes : b.monthlyVerifiedMinutes;

    if (mode === 'consistency') {
      if (bDays !== aDays) return bDays - aDays;
      if (bMin !== aMin) return bMin - aMin;
    } else {
      if (bMin !== aMin) return bMin - aMin;
      if (bDays !== aDays) return bDays - aDays;
    }
    if (b.currentStreak !== a.currentStreak) return b.currentStreak - a.currentStreak;
    return a.displayName.localeCompare(b.displayName);
  });
}
