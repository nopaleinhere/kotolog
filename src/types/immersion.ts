export type ImmersionCategory =
  | 'listening_active'
  | 'listening_passive'
  | 'reading'
  | 'anki'
  | 'output';

export type MediaType = 'anime' | 'youtube' | 'podcast' | 'manga' | 'novel' | 'srs' | 'other';

export type TabId = 'dashboard' | 'track' | 'history' | 'stats';

export interface ImmersionLog {
  id: string;
  category: ImmersionCategory;
  media: MediaType;
  durationMinutes: number;
  createdAt: string;
  /** Local date key in YYYY-MM-DD format */
  dateKey: string;
}

export interface CategoryMeta {
  id: ImmersionCategory;
  label: string;
  shortLabel: string;
  color: string;
  softBg: string;
}

export interface MediaMeta {
  id: MediaType;
  label: string;
}

export interface Milestone {
  hours: number;
  title: string;
  stage: string;
}

export type AchievementRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type TitleIconName =
  | 'compass'
  | 'spark'
  | 'flame'
  | 'shield'
  | 'trident'
  | 'prism'
  | 'tome'
  | 'flask'
  | 'wings'
  | 'swords'
  | 'crown';

export interface AchievementDefinition {
  id: string;
  name: string;
  title: string;
  description: string;
  rarity: AchievementRarity;
  icon: TitleIconName;
  priority: number;
  target: number;
  unit: string;
}

export interface AchievementProgress extends AchievementDefinition {
  current: number;
  percentage: number;
  unlocked: boolean;
}

export type AppTheme = 'dark' | 'midnight' | 'light';

export type NotificationPermissionState = 'granted' | 'denied';

export interface AppSettings {
  notificationPermission: NotificationPermissionState;
  dailyReminderEnabled: boolean;
  notificationTime: string;
  theme: AppTheme;
  endOfDayHour: number;
}

export interface PersistedState {
  logs: ImmersionLog[];
  dailyGoalMinutes: number;
  userName: string;
  equippedTitleId: string | null;
  settings: AppSettings;
  onboardingCompleted: boolean;
}
