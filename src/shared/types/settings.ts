import type { LanguageCode } from './immersion';

export type AppTheme = 'dark' | 'midnight' | 'light';

export type AppLocale = 'id' | 'en' | 'ja';

export type StatsCardId =
  | 'pace_goals'
  | 'language_roadmap'
  | 'reading_speed'
  | 'smart_insights'
  | 'monthly_trends'
  | 'reflection_timeline'
  | 'language_breakdown'
  | 'last_7_days'
  | 'habit_calendar'
  | 'annual_heatmap'
  | 'comprehension_pulse'
  | 'category_breakdown'
  | 'media_breakdown'
  | 'refold_milestones';

export interface StatsLayoutConfig {
  order: StatsCardId[];
  hidden: StatsCardId[];
}

export type NotificationPermissionState = 'granted' | 'denied';

export interface AppSettings {
  notificationPermission: NotificationPermissionState;
  dailyReminderEnabled: boolean;
  notificationTime: string;
  theme: AppTheme;
  uiLocale?: AppLocale;
  endOfDayHour: number;
  focusDndEnabled: boolean;
  timerSoundEnabled: boolean;
  mediaAutoDetectEnabled?: boolean;
  smartAutoPauseEnabled?: boolean;
  autoBackupEnabled?: boolean;
  communityPublicProfile?: boolean;
  blockedCommunityUids?: string[];
  statsLayout?: StatsLayoutConfig;
  lastCloudSyncAt?: string | null;
}

export type DailyGoalByLanguage = Partial<Record<LanguageCode, number>>;

export type AuthMode = 'unselected' | 'cloud' | 'offline';

export type StreakProtectionKind = 'freeze' | 'rest';

export interface StreakProtectionConfig {
  /** Weekday numbers (0 = Minggu .. 6 = Sab) scheduled as Rest Days (max 2). */
  restWeekdays: number[];
  /** Date keys (YYYY-MM-DD) protected by a Streak Freeze. */
  frozenDateKeys: string[];
  /** Monthly quota of Streak Freezes allowed. */
  monthlyFreezeQuota: number;
}
