import type { StatsCardId, StatsLayoutConfig } from '../../../shared/types/settings';

export const DEFAULT_STATS_CARD_ORDER: readonly StatsCardId[] = [
  'pace_goals',
  'language_roadmap',
  'reading_speed',
  'smart_insights',
  'monthly_trends',
  'reflection_timeline',
  'language_breakdown',
  'last_7_days',
  'habit_calendar',
  'annual_heatmap',
  'comprehension_pulse',
  'category_breakdown',
  'media_breakdown',
  'refold_milestones',
] as const;

export const DEFAULT_STATS_LAYOUT: StatsLayoutConfig = {
  order: [...DEFAULT_STATS_CARD_ORDER],
  hidden: [],
};

const VALID_STATS_CARD_SET = new Set<string>(DEFAULT_STATS_CARD_ORDER);

export function createDefaultStatsLayout(): StatsLayoutConfig {
  return {
    order: [...DEFAULT_STATS_CARD_ORDER],
    hidden: [],
  };
}

export function sanitizeStatsLayout(raw: unknown): StatsLayoutConfig {
  if (!raw || typeof raw !== 'object') {
    return createDefaultStatsLayout();
  }
  const obj = raw as { order?: unknown; hidden?: unknown };
  const seen = new Set<StatsCardId>();
  const order: StatsCardId[] = [];

  if (Array.isArray(obj.order)) {
    for (const item of obj.order) {
      if (typeof item === 'string' && VALID_STATS_CARD_SET.has(item)) {
        const id = item as StatsCardId;
        if (!seen.has(id)) {
          seen.add(id);
          order.push(id);
        }
      }
    }
  }

  for (const id of DEFAULT_STATS_CARD_ORDER) {
    if (!seen.has(id)) {
      order.push(id);
    }
  }

  const hiddenSet = new Set<StatsCardId>();
  if (Array.isArray(obj.hidden)) {
    for (const item of obj.hidden) {
      if (typeof item === 'string' && VALID_STATS_CARD_SET.has(item)) {
        hiddenSet.add(item as StatsCardId);
      }
    }
  }

  return {
    order,
    hidden: order.filter((id) => hiddenSet.has(id)),
  };
}

export function toggleStatsCardVisibility(
  layout: StatsLayoutConfig,
  cardId: StatsCardId,
): StatsLayoutConfig {
  const safe = sanitizeStatsLayout(layout);
  const isHidden = safe.hidden.includes(cardId);
  const hidden = isHidden
    ? safe.hidden.filter((id) => id !== cardId)
    : [...safe.hidden, cardId];
  return {
    order: [...safe.order],
    hidden,
  };
}

export function moveStatsCard(
  layout: StatsLayoutConfig,
  cardId: StatsCardId,
  direction: 'up' | 'down',
): StatsLayoutConfig {
  const safe = sanitizeStatsLayout(layout);
  const idx = safe.order.indexOf(cardId);
  if (idx === -1) return safe;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= safe.order.length) return safe;

  const order = [...safe.order];
  const [moved] = order.splice(idx, 1);
  order.splice(targetIdx, 0, moved);
  return {
    order,
    hidden: [...safe.hidden],
  };
}

export function getVisibleStatsCardOrder(layout: StatsLayoutConfig): StatsCardId[] {
  const safe = sanitizeStatsLayout(layout);
  const hiddenSet = new Set(safe.hidden);
  return safe.order.filter((id) => !hiddenSet.has(id));
}
