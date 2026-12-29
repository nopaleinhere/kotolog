import { describe, expect, it } from '@rstest/core';

import {
  buildReviewQueue,
  nextStatusForRating,
} from '../features/phrasebook/logic/flashcardReview';
import type { PhrasebookEntry } from '../shared/types/immersion';

const makePhrase = (overrides: Partial<PhrasebookEntry>): PhrasebookEntry => ({
  id: 'p1',
  sentence: '一石二鳥',
  meaning: 'Sambil menyelam minum air',
  language: 'ja',
  media: 'anime',
  status: 'new',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  ...overrides,
});

describe('flashcardReview (KTL-042)', () => {
  it('orders queue by status priority: new -> review -> mastered', () => {
    const entries: PhrasebookEntry[] = [
      makePhrase({ id: 'm1', status: 'mastered' }),
      makePhrase({ id: 'r1', status: 'review' }),
      makePhrase({ id: 'n1', status: 'new' }),
      makePhrase({ id: 'en1', language: 'en', status: 'new' }),
    ];

    const jaQueue = buildReviewQueue(entries, 'ja');
    expect(jaQueue.map((e) => e.id)).toEqual(['n1', 'r1', 'm1']);

    const allQueue = buildReviewQueue(entries);
    expect(allQueue).toHaveLength(4);
  });

  it('maps ratings to phrase mastery statuses', () => {
    expect(nextStatusForRating('again')).toBe('new');
    expect(nextStatusForRating('good')).toBe('review');
    expect(nextStatusForRating('easy')).toBe('mastered');
  });
});
