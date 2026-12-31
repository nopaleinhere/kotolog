import { describe, expect, it } from '@rstest/core';

import {
  createShadowingTake,
  deleteShadowingTakeInList,
  getShadowingComparisonPair,
  normalizeShadowingTakeLabels,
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

  it('normalizes legacy date-based Take labels chronologically per language without collisions', () => {
    const legacyOld = {
      ...createShadowingTake({
        label: 'Take 12-31',
        language: 'ja',
        durationSeconds: 8,
        dateKey: '2026-12-31',
      }),
      id: 't_old',
      createdAt: '2026-12-31T08:00:00.000Z',
    };
    const existingTwo = {
      ...createShadowingTake({
        label: 'Take 2',
        language: 'ja',
        durationSeconds: 9,
        dateKey: '2026-12-31',
      }),
      id: 't_two',
      createdAt: '2026-12-31T09:00:00.000Z',
    };
    const legacyFullDate = {
      ...createShadowingTake({
        label: 'Take 2026-12-31',
        language: 'ja',
        durationSeconds: 10,
        dateKey: '2026-12-31',
      }),
      id: 't_new',
      createdAt: '2026-12-31T10:00:00.000Z',
    };
    const customTake = {
      ...createShadowingTake({
        label: 'Episode 1',
        language: 'ja',
        durationSeconds: 11,
        dateKey: '2026-12-31',
      }),
      id: 't_custom',
      createdAt: '2026-12-31T11:00:00.000Z',
    };
    const otherLangLegacy = {
      ...createShadowingTake({
        label: 'Take 12-31',
        language: 'en',
        durationSeconds: 7,
        dateKey: '2026-12-31',
      }),
      id: 't_en',
      createdAt: '2026-12-31T12:00:00.000Z',
    };

    const normalized = sanitizeShadowingTakes([
      legacyFullDate,
      customTake,
      existingTwo,
      otherLangLegacy,
      legacyOld,
    ]);
    const byId = new Map(normalized.map((item) => [item.id, item.label]));
    expect(byId.get('t_old')).toBe('Take 1');
    expect(byId.get('t_two')).toBe('Take 2');
    expect(byId.get('t_new')).toBe('Take 3');
    expect(byId.get('t_custom')).toBe('Episode 1');
    expect(byId.get('t_en')).toBe('Take 1');

    const direct = normalizeShadowingTakeLabels([legacyOld, existingTwo, legacyFullDate]);
    expect(direct.map((item) => item.label)).toEqual(['Take 1', 'Take 2', 'Take 3']);
  });
});
