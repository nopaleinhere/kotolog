export * from './catalog';
export * from './settings';
export * from './features';

import type { ImmersionCategory, MediaType, MediaTypeItem, RefoldCategoryItem } from './catalog';
import type {
  ChallengeSprintItem,
  DailyRoutineItem,
  MediaLibraryItem,
  PaceGoalsConfig,
  PhrasebookEntry,
  ShadowingTakeItem,
  WeeklyReflectionEntry,
} from './features';
import type { AppSettings, AuthMode, DailyGoalByLanguage, StreakProtectionConfig } from './settings';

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

export type ReadingUnit = 'chars' | 'words' | 'pages';

export type TabId = 'dashboard' | 'track' | 'history' | 'stats' | 'community';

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
  /** Optional reading volume for reading speed tracking (KTL-049) */
  readingAmount?: number;
  /** Unit of readingAmount */
  readingUnit?: ReadingUnit;
}

export interface SessionMetaInput {
  id?: string;
  title?: string;
  activity?: string;
  notes?: string;
  language?: LanguageCode;
  source?: LogSource;
  comprehension?: number | null;
  readingAmount?: number | null;
  readingUnit?: ReadingUnit | null;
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
  dailyRoutines?: DailyRoutineItem[];
  completedRoutinesByDate?: Record<string, string[]>;
  shadowingTakes?: ShadowingTakeItem[];
}
