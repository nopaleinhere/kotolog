import { describe, expect, it } from '@rstest/core';

import { getStreakFlameTier } from '../shared/components/StreakFlame';

describe('getStreakFlameTier', () => {
  it('returns idle tier when streak is 0 or negative', () => {
    expect(getStreakFlameTier(0).tier).toBe('idle');
    expect(getStreakFlameTier(-3).tier).toBe('idle');
    expect(getStreakFlameTier(0).sparkCount).toBe(0);
    expect(getStreakFlameTier(0).hasCore).toBe(false);
  });

  it('returns spark tier for days 1 to 6', () => {
    expect(getStreakFlameTier(1).tier).toBe('spark');
    expect(getStreakFlameTier(6).tier).toBe('spark');
    expect(getStreakFlameTier(1).color).toBe('#fbbf24');
    expect(getStreakFlameTier(1, 'light').color).toBe('#d97706');
  });

  it('returns blaze tier for days 7 to 29 with 2 sparks and core', () => {
    const blaze7 = getStreakFlameTier(7);
    const blaze29 = getStreakFlameTier(29);
    expect(blaze7.tier).toBe('blaze');
    expect(blaze29.tier).toBe('blaze');
    expect(blaze7.color).toBe('#f97316');
    expect(blaze7.sparkCount).toBe(2);
    expect(blaze7.hasCore).toBe(true);
    expect(getStreakFlameTier(7, 'light').color).toBe('#ea580c');
  });

  it('returns inferno tier for 30+ days with 3 sparks and core', () => {
    const inf30 = getStreakFlameTier(30);
    const inf120 = getStreakFlameTier(120);
    expect(inf30.tier).toBe('inferno');
    expect(inf120.tier).toBe('inferno');
    expect(inf30.color).toBe('#38bdf8');
    expect(inf30.sparkCount).toBe(3);
    expect(inf30.hasCore).toBe(true);
    expect(getStreakFlameTier(30, 'light').color).toBe('#0284c7');
  });

  it('uses distinct colors across all tiers', () => {
    const colors = [
      getStreakFlameTier(0).color,
      getStreakFlameTier(1).color,
      getStreakFlameTier(7).color,
      getStreakFlameTier(30).color,
    ];
    expect(new Set(colors).size).toBe(4);
  });

  it('provides distinct innerColor for active flame tiers in dark and light themes', () => {
    for (const streak of [1, 7, 30]) {
      const dark = getStreakFlameTier(streak, 'dark');
      const light = getStreakFlameTier(streak, 'light');
      expect(dark.innerColor).toBeTruthy();
      expect(dark.innerColor).not.toBe(dark.color);
      expect(light.innerColor).toBeTruthy();
      expect(light.innerColor).not.toBe(light.color);
    }
  });
});
