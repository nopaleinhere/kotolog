import { describe, expect, it } from '@rstest/core';

import {
  buildMediaRecommendationPayload,
  computeLibraryItemAvgComprehension,
  filterMediaRecommendations,
  filterUnsharedLibraryItems,
  inferDefaultCategoryForMedia,
  isAlreadyInLibrary,
  sanitizeMediaRecommendation,
} from '../features/community/logic/communityRecommendations';
import type { ImmersionLog, MediaLibraryItem } from '../shared/types/immersion';

describe('communityRecommendations (KTL-059)', () => {
  it('sanitizes recommendations and rejects invalid records', () => {
    expect(sanitizeMediaRecommendation({ id: 'r1' })).toBeNull();
    const rec = sanitizeMediaRecommendation({
      id: 'rec_1',
      authorUid: 'u1',
      authorName: 'Aiko',
      authorAvatarUrl: 'https://example.com/aiko.png',
      title: 'Yotsuba&!',
      language: 'ja',
      media: 'manga',
      avgComprehension: 4.66,
      note: 'Santai dan cocok untuk pemula.',
    });
    expect(rec).not.toBeNull();
    expect(rec?.avgComprehension).toBe(4.7);
    expect(rec?.authorAvatarUrl).toBe('https://example.com/aiko.png');

    const badAvatar = sanitizeMediaRecommendation({
      id: 'rec_2',
      authorUid: 'u2',
      title: 'Anime',
      authorAvatarUrl: 'javascript:evil()',
      avgComprehension: 99,
    });
    expect(badAvatar?.authorAvatarUrl).toBeUndefined();
    expect(badAvatar?.avgComprehension).toBe(5);
  });

  it('builds Firestore-compliant recommendation payloads', () => {
    const payload = buildMediaRecommendationPayload({
      authorName: '  Naufal ',
      title: '  Shirobako  ',
      language: 'ja',
      media: 'anime',
      avgComprehension: 0.2,
      note: 'Bagus untuk listening.',
    });
    expect(payload.authorName).toBe('Naufal');
    expect(payload.title).toBe('Shirobako');
    expect(payload.avgComprehension).toBe(1);
  });

  it('filters by language, media, comprehension tier, and blocked UIDs', () => {
    const items = [
      sanitizeMediaRecommendation({
        id: '1',
        authorUid: 'u1',
        title: 'Yotsuba',
        language: 'ja',
        media: 'manga',
        avgComprehension: 4.5,
      })!,
      sanitizeMediaRecommendation({
        id: '2',
        authorUid: 'u2',
        title: 'Dark',
        language: 'de',
        media: 'drama_movie',
        avgComprehension: 2.1,
      })!,
      sanitizeMediaRecommendation({
        id: '3',
        authorUid: 'u3',
        title: 'Shirobako',
        language: 'ja',
        media: 'anime',
        avgComprehension: 3.4,
      })!,
    ];

    expect(
      filterMediaRecommendations(items, {
        language: 'ja',
        media: 'all',
        comprehension: 'all',
      }).map((i) => i.id),
    ).toEqual(['1', '3']);

    expect(
      filterMediaRecommendations(items, {
        language: 'all',
        media: 'manga',
        comprehension: 'easy',
      }).map((i) => i.id),
    ).toEqual(['1']);

    expect(
      filterMediaRecommendations(items, {
        language: 'all',
        media: 'all',
        comprehension: 'medium',
      }).map((i) => i.id),
    ).toEqual(['3']);

    expect(
      filterMediaRecommendations(items, {
        language: 'all',
        media: 'all',
        comprehension: 'hard',
        blockedUids: ['u2'],
      }),
    ).toEqual([]);
  });

  it('infers default category, detects duplicates, and computes avg comprehension', () => {
    expect(inferDefaultCategoryForMedia('manga')).toBe('reading');
    expect(inferDefaultCategoryForMedia('anime')).toBe('listening_active');

    const libItem: MediaLibraryItem = {
      id: 'lib_1',
      title: 'Yotsuba&!',
      language: 'ja',
      media: 'manga',
      category: 'reading',
      status: 'ongoing',
      completedUnits: 2,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    expect(isAlreadyInLibrary({ title: 'yotsuba&!', language: 'ja' }, [libItem])).toBe(true);
    expect(isAlreadyInLibrary({ title: 'yotsuba&!', language: 'en' }, [libItem])).toBe(false);

    const logs: ImmersionLog[] = [
      {
        id: 'l1',
        title: 'Yotsuba&!',
        language: 'ja',
        media: 'manga',
        category: 'reading',
        durationMinutes: 20,
        comprehension: 4,
        dateKey: '2026-12-30',
        createdAt: '2026-12-30T10:00:00.000Z',
      },
      {
        id: 'l2',
        title: 'yotsuba&!',
        language: 'ja',
        media: 'manga',
        category: 'reading',
        durationMinutes: 25,
        comprehension: 5,
        dateKey: '2026-12-31',
        createdAt: '2026-12-31T10:00:00.000Z',
      },
    ];
    expect(computeLibraryItemAvgComprehension(libItem, logs)).toBe(4.5);
  });

  it('hides library items already recommended by currentUid from Quick Pick', () => {
    const library: MediaLibraryItem[] = [
      {
        id: 'lib_1',
        title: 'Yotsuba&!',
        language: 'ja',
        media: 'manga',
        category: 'reading',
        status: 'ongoing',
        completedUnits: 2,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
      {
        id: 'lib_2',
        title: 'Shirobako',
        language: 'ja',
        media: 'anime',
        category: 'listening_active',
        status: 'ongoing',
        completedUnits: 5,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ];
    const recs = [
      sanitizeMediaRecommendation({
        id: 'r1',
        authorUid: 'me',
        title: 'yotsuba&!',
        language: 'ja',
        media: 'manga',
        avgComprehension: 4.5,
      })!,
      sanitizeMediaRecommendation({
        id: 'r2',
        authorUid: 'other',
        title: 'Shirobako',
        language: 'ja',
        media: 'anime',
        avgComprehension: 4,
      })!,
    ];

    expect(filterUnsharedLibraryItems(library, recs, 'me').map((i) => i.id)).toEqual(['lib_2']);
    expect(
      filterUnsharedLibraryItems(
        library,
        [
          ...recs,
          sanitizeMediaRecommendation({
            id: 'r3',
            authorUid: 'me',
            title: 'Shirobako',
            language: 'ja',
            media: 'anime',
            avgComprehension: 4,
          })!,
        ],
        'me',
      ),
    ).toEqual([]);
  });
});
