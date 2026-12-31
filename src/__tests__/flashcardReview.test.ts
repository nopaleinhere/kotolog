import { describe, expect, it } from '@rstest/core';

import {
  buildReviewQueue,
  computeSm2Review,
  getDuePhraseCount,
  isPhraseDueToday,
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

describe('flashcardReview (KTL-042 & KTL-052 SM-2)', () => {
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

  it('computes SM-2 intervals and ease factor correctly', () => {
    const today = '2026-12-31';
    const base = makePhrase({ id: 'sm2-1' });

    const firstGood = computeSm2Review(base, 'good', today);
    expect(firstGood.srsRepetitions).toBe(1);
    expect(firstGood.srsIntervalDays).toBe(1);
    expect(firstGood.nextReviewAt).toBe('2027-01-01');
    expect(firstGood.status).toBe('review');

    const secondGood = computeSm2Review({ ...base, ...firstGood }, 'good', '2027-01-01');
    expect(secondGood.srsRepetitions).toBe(2);
    expect(secondGood.srsIntervalDays).toBe(6);

    const easy = computeSm2Review(base, 'easy', today);
    expect(easy.srsIntervalDays).toBe(4);
    expect(easy.srsEaseFactor).toBeGreaterThan(2.5);
    expect(easy.status).toBe('mastered');

    const again = computeSm2Review({ ...base, ...secondGood }, 'again', '2027-01-07');
    expect(again.srsRepetitions).toBe(0);
    expect(again.srsIntervalDays).toBe(1);
    expect(again.nextReviewAt).toBe('2027-01-07');
    expect(again.srsEaseFactor).toBeLessThan(2.5);
  });

  it('filters due-today queue and counts accurately', () => {
    const today = '2026-12-31';
    const dueNew = makePhrase({ id: 'd1' });
    const duePast = makePhrase({ id: 'd2', nextReviewAt: '2026-12-30' });
    const future = makePhrase({ id: 'f1', nextReviewAt: '2027-01-05' });

    expect(isPhraseDueToday(dueNew, today)).toBe(true);
    expect(isPhraseDueToday(duePast, today)).toBe(true);
    expect(isPhraseDueToday(future, today)).toBe(false);
    expect(getDuePhraseCount([dueNew, duePast, future], today, 'ja')).toBe(2);

    const dueQueue = buildReviewQueue([dueNew, duePast, future], 'ja', 30, today, true);
    expect(dueQueue.map((e) => e.id)).toEqual(['d1', 'd2']);
  });
});
