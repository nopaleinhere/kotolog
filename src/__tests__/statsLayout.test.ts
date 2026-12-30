import { describe, expect, it } from '@rstest/core';

import {
  DEFAULT_STATS_CARD_ORDER,
  getVisibleStatsCardOrder,
  moveStatsCard,
  sanitizeStatsLayout,
  toggleStatsCardVisibility,
} from '../features/stats/logic/statsLayout';
import { migratePersistedState } from '../shared/services/storageMigration';

describe('statsLayout (KTL-045)', () => {
  it('returns default order with no hidden cards for missing or invalid input', () => {
    const clean = sanitizeStatsLayout(null);
    expect(clean.order).toEqual([...DEFAULT_STATS_CARD_ORDER]);
    expect(clean.hidden).toEqual([]);
  });

  it('deduplicates, strips unknown ids, and appends missing cards', () => {
    const clean = sanitizeStatsLayout({
      order: ['media_breakdown', 'unknown_card', 'media_breakdown', 'pace_goals'],
      hidden: ['unknown_card', 'smart_insights', 'smart_insights'],
    });
    expect(clean.order[0]).toBe('media_breakdown');
    expect(clean.order[1]).toBe('pace_goals');
    expect(clean.order.length).toBe(DEFAULT_STATS_CARD_ORDER.length);
    expect(clean.hidden).toEqual(['smart_insights']);
  });

  it('toggles visibility and excludes hidden cards from visible order', () => {
    const base = sanitizeStatsLayout(undefined);
    const hidden = toggleStatsCardVisibility(base, 'smart_insights');
    expect(hidden.hidden).toEqual(['smart_insights']);
    expect(getVisibleStatsCardOrder(hidden)).not.toContain('smart_insights');

    const shown = toggleStatsCardVisibility(hidden, 'smart_insights');
    expect(shown.hidden).toEqual([]);
    expect(getVisibleStatsCardOrder(shown)).toContain('smart_insights');
  });

  it('moves cards up/down cleanly and ignores out-of-bounds moves', () => {
    const base = sanitizeStatsLayout(undefined);
    expect(moveStatsCard(base, 'pace_goals', 'up').order).toEqual(base.order);

    const movedDown = moveStatsCard(base, 'pace_goals', 'down');
    expect(movedDown.order[0]).toBe('language_roadmap');
    expect(movedDown.order[1]).toBe('pace_goals');

    const movedUp = moveStatsCard(movedDown, 'pace_goals', 'up');
    expect(movedUp.order).toEqual(base.order);
  });

  it('sanitizes statsLayout inside migratePersistedState', () => {
    const migrated = migratePersistedState({
      settings: {
        statsLayout: {
          order: ['refold_milestones'],
          hidden: ['pace_goals'],
        },
      },
    });
    expect(migrated.settings.statsLayout?.order[0]).toBe('refold_milestones');
    expect(migrated.settings.statsLayout?.hidden).toEqual(['pace_goals']);
  });
});
