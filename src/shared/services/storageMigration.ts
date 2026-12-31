import {
  DEFAULT_DAILY_GOAL_MINUTES,
  DEFAULT_LANGUAGE,
  LANGUAGE_MAP,
} from '../constants/immersion';
import {
  createDefaultMediaTypes,
  createDefaultRefoldCategories,
  sanitizeMediaTypes,
  sanitizeRefoldCategories,
} from '../../features/catalogs/logic/catalogManager';
import { sanitizeMediaLibrary } from '../../features/library/logic/mediaLibrary';
import { DEFAULT_PACE_GOALS, sanitizePaceGoals } from '../../features/stats/logic/pacePredictor';
import { sanitizePhrasebook } from '../../features/phrasebook/logic/phrasebook';
import { sanitizeShadowingTakes } from '../../features/dashboard/logic/shadowingProgress';
import {
  sanitizeCompletedRoutinesByDate,
  sanitizeDailyRoutines,
} from '../../features/dashboard/logic/routinePlanner';
import { sanitizeChallenges } from '../../features/dashboard/logic/challenges';
import { sanitizeWeeklyReflections } from '../../features/stats/logic/reflectionTimeline';
import {
  createDefaultStatsLayout,
  sanitizeStatsLayout,
} from '../../features/stats/logic/statsLayout';
import type {
  AppLocale,
  AppSettings,
  AppTheme,
  AuthMode,
  DailyGoalByLanguage,
  ImmersionCategory,
  ImmersionLog,
  LanguageCode,
  LogSource,
  MediaType,
  NotificationPermissionState,
  PersistedState,
  StreakProtectionConfig,
} from '../types/immersion';

export const DEFAULT_STREAK_PROTECTION: StreakProtectionConfig = {
  restWeekdays: [],
  frozenDateKeys: [],
  monthlyFreezeQuota: 2,
};

export function sanitizeStreakProtection(raw: unknown): StreakProtectionConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      restWeekdays: [],
      frozenDateKeys: [],
      monthlyFreezeQuota: DEFAULT_STREAK_PROTECTION.monthlyFreezeQuota,
    };
  }
  const obj = raw as Partial<StreakProtectionConfig>;
  const restWeekdays = Array.isArray(obj.restWeekdays)
    ? Array.from(
        new Set(
          obj.restWeekdays
            .filter((d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6),
        ),
      )
        .slice(0, 2)
        .sort((a, b) => a - b)
    : [];
  const frozenDateKeys = Array.isArray(obj.frozenDateKeys)
    ? Array.from(
        new Set(
          obj.frozenDateKeys.filter((k): k is string => typeof k === 'string' && DATE_KEY_PATTERN.test(k)),
        ),
      ).sort()
    : [];
  const monthlyFreezeQuota =
    typeof obj.monthlyFreezeQuota === 'number' &&
    Number.isFinite(obj.monthlyFreezeQuota) &&
    obj.monthlyFreezeQuota >= 1
      ? Math.min(10, Math.round(obj.monthlyFreezeQuota))
      : DEFAULT_STREAK_PROTECTION.monthlyFreezeQuota;
  return { restWeekdays, frozenDateKeys, monthlyFreezeQuota };
}

export const CURRENT_STORAGE_SCHEMA_VERSION = 2;
export const DEFAULT_USER_NAME = 'Naufal';
export const DEFAULT_EQUIPPED_TITLE_ID = 'starter_wanderer';

export const DEFAULT_SETTINGS: AppSettings = {
  notificationPermission: 'denied',
  dailyReminderEnabled: true,
  notificationTime: '20:00',
  theme: 'dark',
  uiLocale: 'id',
  endOfDayHour: 4,
  focusDndEnabled: true,
  timerSoundEnabled: true,
  mediaAutoDetectEnabled: true,
  smartAutoPauseEnabled: false,
  autoBackupEnabled: true,
  communityPublicProfile: false,
  blockedCommunityUids: [],
  statsLayout: createDefaultStatsLayout(),
};

const VALID_THEMES: readonly AppTheme[] = ['dark', 'midnight', 'light'];
const VALID_LOCALES: readonly AppLocale[] = ['id', 'en', 'ja'];
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LANGUAGE_MAP, value);
}

function isValidCategory(value: unknown): value is ImmersionCategory {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidMedia(value: unknown): value is MediaType {
  return typeof value === 'string' && value.trim().length > 0;
}

export function createDefaultPersistedState(): PersistedState {
  return {
    schemaVersion: CURRENT_STORAGE_SCHEMA_VERSION,
    logs: [],
    dailyGoalMinutes: DEFAULT_DAILY_GOAL_MINUTES,
    dailyGoalsByLanguage: {},
    userName: DEFAULT_USER_NAME,
    equippedTitleId: DEFAULT_EQUIPPED_TITLE_ID,
    selectedLanguage: DEFAULT_LANGUAGE,
    settings: { ...DEFAULT_SETTINGS },
    onboardingCompleted: false,
    authMode: 'unselected',
    completedMissionsByDate: {},
    refoldCategories: createDefaultRefoldCategories(),
    mediaTypes: createDefaultMediaTypes(),
    streakProtection: { ...DEFAULT_STREAK_PROTECTION, restWeekdays: [], frozenDateKeys: [] },
    challenges: [],
    weeklyReflections: [],
    dailyRoutines: [],
    completedRoutinesByDate: {},
    shadowingTakes: [],
  };
}

/**
 * Validates and normalizes a single log entry from storage (v1 or v2).
 * Returns `null` if the entry is malformed and cannot be recovered.
 */
export function sanitizeImmersionLog(raw: unknown): ImmersionLog | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;

  const id = typeof item.id === 'string' && item.id.trim().length > 0 ? item.id.trim() : null;
  const durationMinutes =
    typeof item.durationMinutes === 'number' &&
    Number.isFinite(item.durationMinutes) &&
    item.durationMinutes > 0
      ? Math.max(1, Math.round(item.durationMinutes))
      : null;

  if (!id || durationMinutes === null) return null;

  const category: ImmersionCategory = isValidCategory(item.category)
    ? item.category
    : 'listening_active';
  const media: MediaType = isValidMedia(item.media) ? item.media : 'other';
  const language: LanguageCode = isValidLanguageCode(item.language)
    ? item.language
    : DEFAULT_LANGUAGE;

  const createdAt =
    typeof item.createdAt === 'string' && item.createdAt.trim().length > 0
      ? item.createdAt
      : new Date().toISOString();
  const dateKey =
    typeof item.dateKey === 'string' && DATE_KEY_PATTERN.test(item.dateKey)
      ? item.dateKey
      : createdAt.slice(0, 10);

  const title = typeof item.title === 'string' ? item.title.trim() : '';
  const activity = typeof item.activity === 'string' ? item.activity.trim() : '';
  const notes = typeof item.notes === 'string' ? item.notes.trim() : '';
  const source: LogSource | undefined =
    item.source === 'live_timer' || item.source === 'quick_log' ? item.source : undefined;
  const rawVerified = item.verifiedLiveMinutes;
  const verifiedLiveMinutes =
    typeof rawVerified === 'number' && Number.isFinite(rawVerified)
      ? Math.min(durationMinutes, Math.max(0, Math.round(rawVerified)))
      : source === 'quick_log'
        ? 0
        : source === 'live_timer'
          ? durationMinutes
          : undefined;

  const rawComprehension = item.comprehension;
  const comprehension =
    typeof rawComprehension === 'number' && Number.isFinite(rawComprehension)
      ? (() => {
          const rounded = Math.round(rawComprehension);
          return rounded >= 1 && rounded <= 5 ? rounded : undefined;
        })()
      : undefined;

  const rawReadingAmount = item.readingAmount;
  const readingAmount =
    typeof rawReadingAmount === 'number' &&
    Number.isFinite(rawReadingAmount) &&
    rawReadingAmount > 0
      ? Math.max(1, Math.round(rawReadingAmount))
      : undefined;
  const readingUnit: 'chars' | 'words' | 'pages' | undefined =
    readingAmount !== undefined
      ? item.readingUnit === 'chars' ||
        item.readingUnit === 'words' ||
        item.readingUnit === 'pages'
        ? item.readingUnit
        : 'pages'
      : undefined;

  return {
    id,
    category,
    media,
    durationMinutes,
    createdAt,
    dateKey,
    language,
    ...(title.length > 0 ? { title } : {}),
    ...(activity.length > 0 ? { activity } : {}),
    ...(notes.length > 0 ? { notes } : {}),
    ...(source ? { source } : {}),
    ...(verifiedLiveMinutes !== undefined ? { verifiedLiveMinutes } : {}),
    ...(comprehension !== undefined ? { comprehension } : {}),
    ...(readingAmount !== undefined ? { readingAmount, readingUnit } : {}),
  };
}

/**
 * Migrates raw persisted JSON (schema v1 or v2) to the latest `PersistedState` (v2).
 * Safe and idempotent on corrupted, partial, or legacy payloads.
 */
export function migratePersistedState(raw: unknown): PersistedState {
  const fallback = createDefaultPersistedState();
  if (!raw || typeof raw !== 'object') return fallback;

  const parsed = raw as Partial<PersistedState> & {
    settings?: Partial<AppSettings> & { notificationsEnabled?: boolean };
  };

  const rawLogs = Array.isArray(parsed.logs) ? parsed.logs : [];
  const logs: ImmersionLog[] = [];
  for (const entry of rawLogs) {
    const clean = sanitizeImmersionLog(entry);
    if (clean) logs.push(clean);
  }

  const dailyGoalMinutes =
    typeof parsed.dailyGoalMinutes === 'number' &&
    Number.isFinite(parsed.dailyGoalMinutes) &&
    parsed.dailyGoalMinutes > 0
      ? Math.round(parsed.dailyGoalMinutes)
      : DEFAULT_DAILY_GOAL_MINUTES;

  const dailyGoalsByLanguage: DailyGoalByLanguage = {};
  if (parsed.dailyGoalsByLanguage && typeof parsed.dailyGoalsByLanguage === 'object') {
    for (const [key, val] of Object.entries(parsed.dailyGoalsByLanguage)) {
      if (isValidLanguageCode(key) && typeof val === 'number' && Number.isFinite(val) && val > 0) {
        dailyGoalsByLanguage[key] = Math.round(val);
      }
    }
  }

  const userName =
    typeof parsed.userName === 'string' && parsed.userName.trim().length > 0
      ? parsed.userName.trim()
      : DEFAULT_USER_NAME;

  const avatarUri =
    typeof parsed.avatarUri === 'string' &&
    parsed.avatarUri.startsWith('data:image/') &&
    parsed.avatarUri.length <= 250000
      ? parsed.avatarUri
      : null;

  const equippedTitleId =
    typeof parsed.equippedTitleId === 'string' && parsed.equippedTitleId.length > 0
      ? parsed.equippedTitleId
      : DEFAULT_EQUIPPED_TITLE_ID;

  const selectedLanguage: LanguageCode = isValidLanguageCode(parsed.selectedLanguage)
    ? parsed.selectedLanguage
    : DEFAULT_LANGUAGE;

  const onboardingCompleted =
    typeof parsed.onboardingCompleted === 'boolean'
      ? parsed.onboardingCompleted
      : logs.length > 0;

  const authMode: AuthMode =
    parsed.authMode === 'cloud' ||
    parsed.authMode === 'offline' ||
    parsed.authMode === 'unselected'
      ? parsed.authMode
      : onboardingCompleted
        ? 'offline'
        : 'unselected';

  const rawSettings: Partial<AppSettings> & { notificationsEnabled?: boolean } =
    parsed.settings ?? {};
  const permission: NotificationPermissionState =
    rawSettings.notificationPermission === 'granted' ||
    rawSettings.notificationPermission === 'denied'
      ? rawSettings.notificationPermission
      : rawSettings.notificationsEnabled === true
        ? 'granted'
        : DEFAULT_SETTINGS.notificationPermission;

  const settings: AppSettings = {
    notificationPermission: permission,
    dailyReminderEnabled:
      typeof rawSettings.dailyReminderEnabled === 'boolean'
        ? rawSettings.dailyReminderEnabled
        : DEFAULT_SETTINGS.dailyReminderEnabled,
    notificationTime:
      typeof rawSettings.notificationTime === 'string' && rawSettings.notificationTime.length > 0
        ? rawSettings.notificationTime
        : DEFAULT_SETTINGS.notificationTime,
    theme: VALID_THEMES.includes(rawSettings.theme as AppTheme)
      ? (rawSettings.theme as AppTheme)
      : DEFAULT_SETTINGS.theme,
    uiLocale: VALID_LOCALES.includes(rawSettings.uiLocale as AppLocale)
      ? (rawSettings.uiLocale as AppLocale)
      : DEFAULT_SETTINGS.uiLocale,
    endOfDayHour:
      typeof rawSettings.endOfDayHour === 'number' &&
      rawSettings.endOfDayHour >= 0 &&
      rawSettings.endOfDayHour <= 12
        ? rawSettings.endOfDayHour
        : DEFAULT_SETTINGS.endOfDayHour,
    focusDndEnabled:
      typeof rawSettings.focusDndEnabled === 'boolean'
        ? rawSettings.focusDndEnabled
        : DEFAULT_SETTINGS.focusDndEnabled,
    timerSoundEnabled:
      typeof rawSettings.timerSoundEnabled === 'boolean'
        ? rawSettings.timerSoundEnabled
        : DEFAULT_SETTINGS.timerSoundEnabled,
    mediaAutoDetectEnabled:
      typeof rawSettings.mediaAutoDetectEnabled === 'boolean'
        ? rawSettings.mediaAutoDetectEnabled
        : DEFAULT_SETTINGS.mediaAutoDetectEnabled,
    smartAutoPauseEnabled:
      typeof rawSettings.smartAutoPauseEnabled === 'boolean'
        ? rawSettings.smartAutoPauseEnabled
        : DEFAULT_SETTINGS.smartAutoPauseEnabled,
    autoBackupEnabled:
      typeof rawSettings.autoBackupEnabled === 'boolean'
        ? rawSettings.autoBackupEnabled
        : DEFAULT_SETTINGS.autoBackupEnabled,
    communityPublicProfile:
      typeof rawSettings.communityPublicProfile === 'boolean'
        ? rawSettings.communityPublicProfile
        : DEFAULT_SETTINGS.communityPublicProfile,
    blockedCommunityUids: Array.isArray(rawSettings.blockedCommunityUids)
      ? Array.from(
          new Set(
            rawSettings.blockedCommunityUids
              .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
              .map((v) => v.trim()),
          ),
        ).slice(0, 200)
      : [],
    statsLayout: sanitizeStatsLayout(rawSettings.statsLayout),
    ...(typeof rawSettings.lastCloudSyncAt === 'string' && rawSettings.lastCloudSyncAt.trim().length > 0
      ? { lastCloudSyncAt: rawSettings.lastCloudSyncAt.trim() }
      : {}),
  };

  const completedMissionsByDate: Record<string, string[]> = {};
  if (parsed.completedMissionsByDate && typeof parsed.completedMissionsByDate === 'object') {
    for (const [k, val] of Object.entries(parsed.completedMissionsByDate)) {
      if (DATE_KEY_PATTERN.test(k) && Array.isArray(val)) {
        completedMissionsByDate[k] = val.filter((v): v is string => typeof v === 'string');
      }
    }
  }

  const refoldCategories = sanitizeRefoldCategories(parsed.refoldCategories);
  const mediaTypes = sanitizeMediaTypes(parsed.mediaTypes);
  const paceGoals = sanitizePaceGoals(parsed.paceGoals ?? DEFAULT_PACE_GOALS);
  const mediaLibrary = sanitizeMediaLibrary(parsed.mediaLibrary);
  const phrasebook = sanitizePhrasebook(parsed.phrasebook);
  const streakProtection = sanitizeStreakProtection(parsed.streakProtection);
  const challenges = sanitizeChallenges(parsed.challenges);
  const weeklyReflections = sanitizeWeeklyReflections(parsed.weeklyReflections);
  const dailyRoutines = sanitizeDailyRoutines(parsed.dailyRoutines);
  const completedRoutinesByDate = sanitizeCompletedRoutinesByDate(parsed.completedRoutinesByDate);
  const shadowingTakes = sanitizeShadowingTakes(parsed.shadowingTakes);

  return {
    schemaVersion: CURRENT_STORAGE_SCHEMA_VERSION,
    logs,
    dailyGoalMinutes,
    dailyGoalsByLanguage,
    userName,
    avatarUri,
    equippedTitleId,
    selectedLanguage,
    settings,
    onboardingCompleted,
    authMode,
    completedMissionsByDate,
    refoldCategories,
    mediaTypes,
    paceGoals,
    mediaLibrary,
    phrasebook,
    streakProtection,
    challenges,
    weeklyReflections,
    dailyRoutines,
    completedRoutinesByDate,
    shadowingTakes,
  };
}
