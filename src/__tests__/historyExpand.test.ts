import { describe, expect, it } from '@rstest/core';

import { collapseExpandedItemsForDate } from '../features/history/logic/useHistoryController';
import type { ImmersionLog } from '../shared/types/immersion';

function makeLog(id: string, dateKey: string): ImmersionLog {
  return {
    id,
    dateKey,
    createdAt: `${dateKey}T12:00:00.000Z`,
    category: 'listening_active',
    media: 'anime',
    durationMinutes: 30,
    language: 'ja',
  };
}

describe('collapseExpandedItemsForDate', () => {
  it('collapses only expanded log items belonging to the target dateKey', () => {
    const logs = [
      makeLog('a1', '2026-12-29'),
      makeLog('a2', '2026-12-29'),
      makeLog('b1', '2026-12-28'),
    ];
    const expanded = { a1: true, a2: false, b1: true };

    const result = collapseExpandedItemsForDate(expanded, logs, '2026-12-29');
    expect(result.a1).toBeUndefined();
    expect(result.a2).toBe(false);
    expect(result.b1).toBe(true);
  });

  it('returns the same reference when no expanded items match the dateKey', () => {
    const logs = [makeLog('a1', '2026-12-29'), makeLog('b1', '2026-12-28')];
    const expanded = { b1: true };

    const result = collapseExpandedItemsForDate(expanded, logs, '2026-12-29');
    expect(result).toBe(expanded);
  });
});
