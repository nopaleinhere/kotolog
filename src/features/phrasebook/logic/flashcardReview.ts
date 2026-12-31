import { shiftDateKey } from '../../../shared/services/analytics';
import type {
  LanguageCode,
  PhrasebookEntry,
  PhraseMasteryStatus,
} from '../../../shared/types/immersion';

export type FlashcardRating = 'again' | 'good' | 'easy';

export interface Sm2ReviewUpdate {
  status: PhraseMasteryStatus;
  srsEaseFactor: number;
  srsIntervalDays: number;
  srsRepetitions: number;
  nextReviewAt: string;
}

const DEFAULT_EASE_FACTOR = 2.5;
const MIN_EASE_FACTOR = 1.3;
const MAX_EASE_FACTOR = 3.0;

const STATUS_PRIORITY: Record<PhraseMasteryStatus, number> = {
  new: 0,
  review: 1,
  mastered: 2,
};

export function isPhraseDueToday(entry: PhrasebookEntry, todayKey: string): boolean {
  if (!entry.nextReviewAt) {
    return true;
  }
  return entry.nextReviewAt <= todayKey;
}

export function getDuePhraseCount(
  entries: readonly PhrasebookEntry[],
  todayKey: string,
  language?: LanguageCode,
): number {
  return entries.filter(
    (entry) =>
      (!language || entry.language === language) && isPhraseDueToday(entry, todayKey),
  ).length;
}

export function computeSm2Review(
  entry: PhrasebookEntry,
  rating: FlashcardRating,
  todayKey: string,
): Sm2ReviewUpdate {
  const prevEf =
    typeof entry.srsEaseFactor === 'number' && Number.isFinite(entry.srsEaseFactor)
      ? Math.min(MAX_EASE_FACTOR, Math.max(MIN_EASE_FACTOR, entry.srsEaseFactor))
      : DEFAULT_EASE_FACTOR;
  const prevInterval =
    typeof entry.srsIntervalDays === 'number' &&
    Number.isFinite(entry.srsIntervalDays) &&
    entry.srsIntervalDays > 0
      ? Math.round(entry.srsIntervalDays)
      : 0;
  const prevReps =
    typeof entry.srsRepetitions === 'number' &&
    Number.isFinite(entry.srsRepetitions) &&
    entry.srsRepetitions > 0
      ? Math.round(entry.srsRepetitions)
      : 0;

  if (rating === 'again') {
    return {
      status: 'new',
      srsEaseFactor: Math.round(Math.max(MIN_EASE_FACTOR, prevEf - 0.2) * 100) / 100,
      srsIntervalDays: 1,
      srsRepetitions: 0,
      nextReviewAt: todayKey,
    };
  }

  if (rating === 'good') {
    const nextReps = prevReps + 1;
    const nextInterval =
      prevReps === 0
        ? 1
        : prevReps === 1
          ? 6
          : Math.max(1, Math.round(prevInterval * prevEf));
    return {
      status: nextReps >= 3 ? 'mastered' : 'review',
      srsEaseFactor: Math.round(prevEf * 100) / 100,
      srsIntervalDays: nextInterval,
      srsRepetitions: nextReps,
      nextReviewAt: shiftDateKey(todayKey, nextInterval),
    };
  }

  // easy
  const nextReps = prevReps + 1;
  const nextEf = Math.min(MAX_EASE_FACTOR, prevEf + 0.15);
  const nextInterval =
    prevReps === 0
      ? 4
      : Math.max(7, Math.round(prevInterval * nextEf * 1.3));
  return {
    status: 'mastered',
    srsEaseFactor: Math.round(nextEf * 100) / 100,
    srsIntervalDays: nextInterval,
    srsRepetitions: nextReps,
    nextReviewAt: shiftDateKey(todayKey, nextInterval),
  };
}

export function buildReviewQueue(
  entries: PhrasebookEntry[],
  language?: LanguageCode,
  maxCards = 30,
  todayKey?: string,
  dueOnly = false,
): PhrasebookEntry[] {
  let scoped = language
    ? entries.filter((entry) => entry.language === language)
    : [...entries];

  if (dueOnly && todayKey) {
    scoped = scoped.filter((entry) => isPhraseDueToday(entry, todayKey));
  }

  return scoped
    .slice()
    .sort((a, b) => {
      if (todayKey) {
        const aDue = isPhraseDueToday(a, todayKey) ? 0 : 1;
        const bDue = isPhraseDueToday(b, todayKey) ? 0 : 1;
        if (aDue !== bDue) return aDue - bDue;
      }
      const pDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
      if (pDiff !== 0) return pDiff;
      return a.updatedAt.localeCompare(b.updatedAt);
    })
    .slice(0, Math.max(1, maxCards));
}

export function nextStatusForRating(rating: FlashcardRating): PhraseMasteryStatus {
  if (rating === 'again') return 'new';
  if (rating === 'good') return 'review';
  return 'mastered';
}
