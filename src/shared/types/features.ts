import type { ImmersionCategory, MediaType } from './catalog';
import type { LanguageCode } from './immersion';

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
  /** SM-2 SRS fields (KTL-052) */
  srsEaseFactor?: number;
  srsIntervalDays?: number;
  srsRepetitions?: number;
  /** Local date key YYYY-MM-DD when the card is next due for review */
  nextReviewAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShadowingTakeItem {
  id: string;
  fileName: string;
  label: string;
  language: LanguageCode;
  durationSeconds: number;
  transcript?: string;
  dateKey: string;
  createdAt: string;
}

export type RoutineSlot = 'morning' | 'afternoon' | 'evening' | 'night';

export interface DailyRoutineItem {
  id: string;
  title: string;
  slot: RoutineSlot;
  durationMinutes: number;
  language: LanguageCode | 'all';
  category: ImmersionCategory;
  media: MediaType;
  autoLog?: boolean;
  createdAt: string;
}
