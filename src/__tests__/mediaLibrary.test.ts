import { describe, expect, test } from '@rstest/core';

import {
  computeLibraryItemStats,
  createLibraryItem,
  deleteLibraryItemInList,
  filterLibraryItems,
  incrementLibraryItemUnit,
  sanitizeMediaLibrary,
  updateLibraryItemInList,
} from '../features/library/logic/mediaLibrary';
import type { ImmersionLog } from '../shared/types/immersion';

describe('mediaLibrary', () => {
  test('creates, updates, increments, and deletes library items', () => {
    let items = createLibraryItem([], {
      title: 'Frieren',
      language: 'ja',
      media: 'anime',
      category: 'listening_active',
      totalUnits: 2,
      completedUnits: 0,
      unitLabel: 'Ep',
    });
    expect(items.length).toBe(1);
    const id = items[0].id;

    items = incrementLibraryItemUnit(items, id);
    expect(items[0].completedUnits).toBe(1);
    expect(items[0].status).toBe('ongoing');

    items = incrementLibraryItemUnit(items, id);
    expect(items[0].completedUnits).toBe(2);
    expect(items[0].status).toBe('completed');

    items = updateLibraryItemInList(items, id, { status: 'paused', notes: 'Lanjut akhir pekan' });
    expect(items[0].status).toBe('paused');
    expect(items[0].notes).toBe('Lanjut akhir pekan');

    items = deleteLibraryItemInList(items, id);
    expect(items.length).toBe(0);
  });

  test('computeLibraryItemStats accumulates matching logs by title and language', () => {
    const items = createLibraryItem([], {
      title: 'Frieren',
      language: 'ja',
      media: 'anime',
      category: 'listening_active',
    });
    const logs: ImmersionLog[] = [
      {
        id: 'l1',
        title: 'Frieren Episode 1',
        language: 'ja',
        media: 'anime',
        category: 'listening_active',
        durationMinutes: 24,
        dateKey: '2026-12-20',
        createdAt: '2026-12-20T10:00:00.000Z',
      },
      {
        id: 'l2',
        title: 'frieren ep 2',
        language: 'ja',
        media: 'anime',
        category: 'listening_active',
        durationMinutes: 26,
        dateKey: '2026-12-24',
        createdAt: '2026-12-24T10:00:00.000Z',
      },
      {
        id: 'l3',
        title: 'Frieren English Dub',
        language: 'en',
        media: 'anime',
        category: 'listening_active',
        durationMinutes: 30,
        dateKey: '2026-12-24',
        createdAt: '2026-12-24T11:00:00.000Z',
      },
    ];

    const stats = computeLibraryItemStats(items[0], logs);
    expect(stats.totalMinutes).toBe(50);
    expect(stats.sessionCount).toBe(2);
    expect(stats.lastDateKey).toBe('2026-12-24');
  });

  test('filters and sanitizes media library entries safely', () => {
    const cleaned = sanitizeMediaLibrary([
      { id: 'a', title: 'Yotsuba', language: 'ja', media: 'manga', category: 'reading', status: 'ongoing' },
      { id: 'b', title: 'BBC News', language: 'en', media: 'podcast', category: 'listening_active', status: 'completed' },
      { id: '', title: 'Bad' },
    ]);
    expect(cleaned.length).toBe(2);
    expect(filterLibraryItems(cleaned, 'ongoing', '', 'ja').length).toBe(1);
    expect(filterLibraryItems(cleaned, 'all', 'bbc', 'all').length).toBe(1);
  });
});
