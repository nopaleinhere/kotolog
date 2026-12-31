import { describe, expect, it } from '@rstest/core';

import {
  createShadowingTake,
  deleteShadowingTakeInList,
  getShadowingComparisonPair,
  sanitizeShadowingTakes,
} from '../features/dashboard/logic/shadowingProgress';

describe('shadowingProgress (KTL-053)', () => {
  it('creates safe wav filenames and sanitizes malformed entries', () => {
    const created = createShadowingTake({
      label: 'Episode 1',
      language: 'ja',
      durationSeconds: 12,
      dateKey: '2026-12-31',
    });
    expect(created.fileName).toMatch(/^fav_[a-zA-Z0-9_-]+\.wav$/);

    const cleaned = sanitizeShadowingTakes([
      null,
      { id: 'bad', fileName: '' },
      created,
    ]);
    expect(cleaned).toHaveLength(1);
    expect(cleaned[0].label).toBe('Episode 1');
  });

  it('picks oldest and latest takes for comparison per language', () => {
    const oldTake = {
      ...createShadowingTake({
        label: 'Old',
        language: 'ja',
        durationSeconds: 10,
        dateKey: '2026-12-01',
      }),
      createdAt: '2026-12-01T10:00:00.000Z',
    };
    const newTake = {
      ...createShadowingTake({
        label: 'New',
        language: 'ja',
        durationSeconds: 14,
        dateKey: '2026-12-31',
      }),
      createdAt: '2026-12-31T10:00:00.000Z',
    };
    const pair = getShadowingComparisonPair([newTake, oldTake], 'ja');
    expect(pair?.oldest.label).toBe('Old');
    expect(pair?.latest.label).toBe('New');

    expect(deleteShadowingTakeInList([oldTake, newTake], oldTake.id)).toHaveLength(1);
  });
});
