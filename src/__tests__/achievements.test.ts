import { describe, expect, test } from '@rstest/core';

import {
  ACHIEVEMENT_DEFINITIONS,
  evaluateAchievements,
  getActiveTitle,
} from '../features/profile/logic/achievements';
import type { ImmersionCategory, ImmersionLog, MediaType } from '../shared/types/immersion';

function makeLog(
  id: string,
  dateKey: string,
  durationMinutes: number,
  category: ImmersionCategory = 'listening_active',
  media: MediaType = 'anime',
): ImmersionLog {
  return {
    id,
    category,
    media,
    durationMinutes,
    createdAt: `${dateKey}T12:00:00.000Z`,
    dateKey,
  };
}

describe('achievements', () => {
  test('empty logs unlock only Novice Wanderer starter title', () => {
    const achievements = evaluateAchievements([], '2026-11-29', 60);
    const unlocked = achievements.filter((a) => a.unlocked);
    expect(unlocked).toHaveLength(1);
    expect(unlocked[0].id).toBe('starter_wanderer');

    const active = getActiveTitle(achievements, null);
    expect(active.title).toBe('Novice Wanderer');
  });

  test('unlocks streak, marathon, media explorer, refold alchemist, and hour tiers', () => {
    const logs: ImmersionLog[] = [
      makeLog('1', '2026-11-29', 120, 'listening_active', 'anime'),
      makeLog('2', '2026-11-28', 120, 'listening_passive', 'podcast'),
      makeLog('3', '2026-11-27', 120, 'reading', 'manga'),
      makeLog('4', '2026-11-26', 120, 'anki', 'srs'),
      makeLog('5', '2026-11-25', 120, 'output', 'youtube'),
      makeLog('6', '2026-11-24', 60, 'listening_active', 'anime'),
      makeLog('7', '2026-11-23', 60, 'listening_active', 'anime'),
    ];

    const achievements = evaluateAchievements(logs, '2026-11-29', 60);
    const byId = Object.fromEntries(achievements.map((a) => [a.id, a]));

    expect(byId.first_step.unlocked).toBe(true);
    expect(byId.streak_3.unlocked).toBe(true);
    expect(byId.streak_7.unlocked).toBe(true);
    expect(byId.marathon_day.unlocked).toBe(true);
    expect(byId.polymath_media.unlocked).toBe(true);
    expect(byId.balanced_refold.unlocked).toBe(true);
    expect(byId.hours_10.unlocked).toBe(true);
    expect(byId.hours_50.unlocked).toBe(false);
    expect(byId.hours_100.unlocked).toBe(false);

    // Newly unlocked achievements are NOT auto-equipped; defaults to starter title until equipped
    expect(getActiveTitle(achievements, null).id).toBe('starter_wanderer');
    expect(getActiveTitle(achievements, null).title).toBe('Novice Wanderer');

    // Manual equip works if unlocked
    expect(getActiveTitle(achievements, 'streak_7').title).toBe('Iron Habit');

    // Manual equip falls back to starter title if target is still locked
    expect(getActiveTitle(achievements, 'hours_100').id).toBe('starter_wanderer');
  });

  test('unlocks Immersion Sovereign at 100 hours without auto-equipping', () => {
    const logs = [makeLog('1', '2026-11-29', 6000, 'listening_active', 'anime')];
    const achievements = evaluateAchievements(logs, '2026-11-29', 60);
    expect(getActiveTitle(achievements, null).id).toBe('starter_wanderer');

    const equipped = getActiveTitle(achievements, 'hours_100');
    expect(equipped.id).toBe('hours_100');
    expect(equipped.title).toBe('Immersion Sovereign');
    expect(equipped.rarity).toBe('legendary');
  });

  test('assigns a unique icon to every title and reserves crown for Immersion Sovereign', () => {
    const icons = ACHIEVEMENT_DEFINITIONS.map((def) => def.icon);
    expect(new Set(icons).size).toBe(ACHIEVEMENT_DEFINITIONS.length);

    const crownOwners = ACHIEVEMENT_DEFINITIONS.filter((def) => def.icon === 'crown');
    expect(crownOwners).toHaveLength(1);
    expect(crownOwners[0].id).toBe('hours_100');
  });
});
