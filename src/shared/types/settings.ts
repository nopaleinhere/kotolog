import type { LanguageCode } from './immersion';

export type AppTheme = 'dark' | 'midnight' | 'light';

export type NotificationPermissionState = 'granted' | 'denied';

export interface AppSettings {
  notificationPermission: NotificationPermissionState;
  dailyReminderEnabled: boolean;
  notificationTime: string;
  theme: AppTheme;
  endOfDayHour: number;
  focusDndEnabled: boolean;
  timerSoundEnabled: boolean;
  mediaAutoDetectEnabled?: boolean;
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
