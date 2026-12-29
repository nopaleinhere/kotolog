export type BuiltInImmersionCategory =
  | 'listening_active'
  | 'listening_passive'
  | 'reading'
  | 'reading_intensive'
  | 'sentence_mining'
  | 'anki'
  | 'grammar_vocab'
  | 'shadowing'
  | 'output';

export type ImmersionCategory = BuiltInImmersionCategory | (string & {});

export type BuiltInMediaType =
  | 'anime'
  | 'drama_movie'
  | 'youtube'
  | 'livestream'
  | 'podcast'
  | 'audiobook'
  | 'music'
  | 'manga'
  | 'novel'
  | 'article'
  | 'visual_novel'
  | 'game'
  | 'srs'
  | 'conversation'
  | 'other';

export type MediaType = BuiltInMediaType | (string & {});

export type CatalogItemStatus = 'active' | 'maintenance';

export interface RefoldCategoryItem {
  id: ImmersionCategory;
  title: string;
  shortLabel: string;
  description: string;
  color: string;
  softBg: string;
  status: CatalogItemStatus;
  starred: boolean;
  order: number;
  isBuiltIn?: boolean;
}

export interface MediaTypeItem {
  id: MediaType;
  title: string;
  description: string;
  status: CatalogItemStatus;
  starred: boolean;
  order: number;
  isBuiltIn?: boolean;
}

export type LanguageCode = 'ja' | 'en' | 'ko' | 'zh' | 'es' | 'de' | 'fr' | 'ar';

export interface LanguageMeta {
  id: LanguageCode;
  label: string;
  flag: string;
  nativeLabel: string;
  color: string;
  softBg: string;
}

export type TimerMode = 'stopwatch' | 'countdown';

export type LogSource = 'live_timer' | 'quick_log';

export type TabId = 'dashboard' | 'track' | 'history' | 'stats';

export interface ImmersionLog {
  id: string;
  category: ImmersionCategory;
  media: MediaType;
  durationMinutes: number;
  createdAt: string;
  /** Local date key in YYYY-MM-DD format */
  dateKey: string;
  /** Target language code (defaults to 'ja' for legacy logs) */
  language?: LanguageCode;
  /** Content / material title (e.g. episode, book, channel) */
  title?: string;
  /** Specific learning activity (e.g. No Subtitle, Sentence Mining) */
  activity?: string;
  /** Session notes / reflections */
  notes?: string;
  /** Logging origin: only 'live_timer' advances achievements and daily streaks */
  source?: LogSource;
  /** Verified duration in minutes earned via Live Timer (capped on manual edit) */
  verifiedLiveMinutes?: number;
  /** Optional comprehension pulse score (1-5 -> 20%-100%) */
  comprehension?: number;
}

export interface SessionMetaInput {
  title?: string;
  activity?: string;
  notes?: string;
  language?: LanguageCode;
  source?: LogSource;
  comprehension?: number | null;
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
  focusDndEnabled: boolean;
  timerSoundEnabled: boolean;
  lastCloudSyncAt?: string | null;
}

export type DailyGoalByLanguage = Partial<Record<LanguageCode, number>>;

export type AuthMode = 'unselected' | 'cloud' | 'offline';

export interface CustomGoalItem {
  id: string;
  title: string;
  targetMinutes: number;
  language: LanguageCode | 'all';
  deadlineDateKey?: string;
  createdAt: string;
}

export interface PaceGoalsConfig {
  weeklyTargetMinutes: number;
  monthlyTargetMinutes: number;
  customGoals: CustomGoalItem[];
}

export type LibraryItemStatus = 'ongoing' | 'completed' | 'paused';

export interface MediaLibraryItem {
  id: string;
  title: string;
  language: LanguageCode;
  media: MediaType;
  category: ImmersionCategory;
  status: LibraryItemStatus;
  totalUnits?: number;
  completedUnits?: number;
  unitLabel?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type PhraseMasteryStatus = 'new' | 'review' | 'mastered';

export type ChallengeSprintType = 'hours' | 'active_days';

export interface ChallengeSprintItem {
  id: string;
  title: string;
  type: ChallengeSprintType;
  /** Target value: minutes when type === 'hours', days when type === 'active_days'. */
  targetValue: number;
  language: LanguageCode | 'all';
  category?: ImmersionCategory | 'all';
  startDateKey: string;
  endDateKey: string;
  createdAt: string;
}

export interface WeeklyReflectionEntry {
  id: string;
  /** ISO week key in YYYY-Www format (e.g. 2026-W53). */
  weekKey: string;
  language: LanguageCode;
  easierNow: string;
  nextWeekGoal: string;
  createdAt: string;
  updatedAt: string;
}

export type StreakProtectionKind = 'freeze' | 'rest';

export interface StreakProtectionConfig {
  /** Weekday numbers (0 = Minggu .. 6 = Sab) scheduled as Rest Days (max 2). */
  restWeekdays: number[];
  /** Date keys (YYYY-MM-DD) protected by a Streak Freeze. */
  frozenDateKeys: string[];
  /** Monthly quota of Streak Freezes allowed. */
  monthlyFreezeQuota: number;
}

export interface PhrasebookEntry {
  id: string;
  sentence: string;
  meaning: string;
  language: LanguageCode;
  media: MediaType;
  sourceTitle?: string;
  status: PhraseMasteryStatus;
  autoAudio?: boolean;
  exportedToAnki?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PersistedState {
  schemaVersion: number;
  logs: ImmersionLog[];
  dailyGoalMinutes: number;
  dailyGoalsByLanguage?: DailyGoalByLanguage;
  userName: string;
  avatarUri?: string | null;
  equippedTitleId: string | null;
  selectedLanguage: LanguageCode;
  settings: AppSettings;
  onboardingCompleted: boolean;
  authMode?: AuthMode;
  completedMissionsByDate?: Record<string, string[]>;
  refoldCategories?: RefoldCategoryItem[];
  mediaTypes?: MediaTypeItem[];
  paceGoals?: PaceGoalsConfig;
  mediaLibrary?: MediaLibraryItem[];
  phrasebook?: PhrasebookEntry[];
  streakProtection?: StreakProtectionConfig;
  challenges?: ChallengeSprintItem[];
  weeklyReflections?: WeeklyReflectionEntry[];
}
