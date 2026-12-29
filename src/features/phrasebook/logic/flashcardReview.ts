import type {
  LanguageCode,
  PhrasebookEntry,
  PhraseMasteryStatus,
} from '../../../shared/types/immersion';

export type FlashcardRating = 'again' | 'good' | 'easy';

const STATUS_PRIORITY: Record<PhraseMasteryStatus, number> = {
  new: 0,
  review: 1,
  mastered: 2,
};

export function buildReviewQueue(
  entries: PhrasebookEntry[],
  language?: LanguageCode,
  maxCards = 30,
): PhrasebookEntry[] {
  const scoped = language
    ? entries.filter((entry) => entry.language === language)
    : [...entries];

  return scoped
    .slice()
    .sort((a, b) => {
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
