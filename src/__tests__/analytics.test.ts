import { describe, expect, test } from '@rstest/core';

import {
  filterLogsByLanguage,
  formatDuration,
  formatTimer,
  getCategoryBreakdown,
  getCurrentStreak,
  getHabitStats,
  getLanguageBreakdown,
  getLast7DaysSummary,
  getLocalDateKey,
  getLogLanguage,
  getLongestStreak,
  getMediaBreakdown,
  getNextMilestone,
  getTodayMinutes,
  groupLogsByDate,
} from '../shared/services/analytics';
import type { ImmersionLog } from '../shared/types/immersion';

function makeLog(
  id: string,
  dateKey: string,
  durationMinutes: number,
  category: ImmersionLog['category'] = 'listening_active',
): ImmersionLog {
  return {
    id,
    category,
    media: 'anime',
    durationMinutes,
    createdAt: `${dateKey}T12:00:00.000Z`,
    dateKey,
  };
}

describe('analytics', () => {
  test('formatDuration formats minutes and hours cleanly', () => {
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(45)).toBe('45m');
    expect(formatDuration(60)).toBe('1j');
    expect(formatDuration(95)).toBe('1j 35m');
  });

  test('formatTimer formats seconds into HH:MM:SS', () => {
    expect(formatTimer(0)).toBe('00:00:00');
    expect(formatTimer(3725)).toBe('01:02:05');
  });

  test('getCurrentStreak handles consecutive days, yesterday grace, and gaps', () => {
    expect(getCurrentStreak([], '2026-11-28')).toBe(0);

    const consecutive = [
      makeLog('1', '2026-11-28', 30),
      makeLog('2', '2026-11-27', 45),
      makeLog('3', '2026-11-26', 20),
    ];
    expect(getCurrentStreak(consecutive, '2026-11-28')).toBe(3);

    const yesterdayAlive = [
      makeLog('1', '2026-11-27', 30),
      makeLog('2', '2026-11-26', 30),
    ];
    expect(getCurrentStreak(yesterdayAlive, '2026-11-28')).toBe(2);

    const broken = [
      makeLog('1', '2026-11-28', 30),
      makeLog('2', '2026-11-26', 30),
    ];
    expect(getCurrentStreak(broken, '2026-11-28')).toBe(1);
  });

  test('getTodayMinutes and getCategoryBreakdown compute totals accurately', () => {
    const logs = [
      makeLog('1', '2026-11-28', 60, 'listening_active'),
      makeLog('2', '2026-11-28', 30, 'reading'),
      makeLog('3', '2026-11-27', 30, 'anki'),
    ];
    expect(getTodayMinutes(logs, '2026-11-28')).toBe(90);

    const breakdown = getCategoryBreakdown(logs);
    const active = breakdown.find((b) => b.category === 'listening_active');
    const reading = breakdown.find((b) => b.category === 'reading');
    expect(active?.minutes).toBe(60);
    expect(active?.percentage).toBe(50);
    expect(reading?.minutes).toBe(30);
    expect(reading?.percentage).toBe(25);
  });

  test('getLast7DaysSummary returns 7 ordered days ending today', () => {
    const logs = [makeLog('1', '2026-11-28', 40), makeLog('2', '2026-11-25', 25)];
    const summary = getLast7DaysSummary(logs, '2026-11-28');
    expect(summary).toHaveLength(7);
    expect(summary[0].dateKey).toBe('2026-11-22');
    expect(summary[6].dateKey).toBe('2026-11-28');
    expect(summary[6].shortLabel).toBe('Hari Ini');
    expect(summary[6].minutes).toBe(40);
  });

  test('getNextMilestone and groupLogsByDate', () => {
    const under10 = getNextMilestone(300);
    expect(under10.next.hours).toBe(10);
    expect(under10.percentage).toBe(50);
    expect(under10.completedCount).toBe(0);

    const over10 = getNextMilestone(600);
    expect(over10.next.hours).toBe(50);
    expect(over10.completedCount).toBe(1);

    const grouped = groupLogsByDate([
      makeLog('1', '2026-11-26', 15),
      makeLog('2', '2026-11-28', 20),
      makeLog('3', '2026-11-28', 25),
    ]);
    expect(grouped).toHaveLength(2);
    expect(grouped[0].dateKey).toBe('2026-11-28');
    expect(grouped[0].totalMinutes).toBe(45);
  });

  test('getLongestStreak, getHabitStats, and getMediaBreakdown compute habit metrics accurately', () => {
    const logs: ImmersionLog[] = [
      { ...makeLog('1', '2026-11-28', 60, 'listening_active'), media: 'anime' },
      { ...makeLog('2', '2026-11-27', 30, 'reading'), media: 'manga' },
      { ...makeLog('3', '2026-11-26', 60, 'listening_active'), media: 'anime' },
      // gap on 2026-11-25
      { ...makeLog('4', '2026-11-24', 90, 'listening_passive'), media: 'podcast' },
      { ...makeLog('5', '2026-11-23', 60, 'anki'), media: 'srs' },
      { ...makeLog('6', '2026-11-22', 60, 'reading'), media: 'manga' },
      { ...makeLog('7', '2026-11-21', 45, 'output'), media: 'other' },
    ];

    expect(getLongestStreak(logs)).toBe(4);

    const habit = getHabitStats(logs, '2026-11-28', 60);
    expect(habit.currentStreak).toBe(3);
    expect(habit.longestStreak).toBe(4);
    expect(habit.loggedToday).toBe(true);
    expect(habit.totalActiveDays).toBe(7);
    expect(habit.activeDays7d).toBe(6);
    expect(habit.goalHitDays7d).toBe(5);
    expect(habit.bestDayDateKey).toBe('2026-11-24');
    expect(habit.bestDayMinutes).toBe(90);
    expect(habit.heatmap28d).toHaveLength(28);
    expect(habit.heatmap28d[27].isToday).toBe(true);
    expect(habit.heatmap28d[27].level).toBe(3);

    const media = getMediaBreakdown(logs);
    expect(media[0].media).toBe('anime');
    expect(media[0].minutes).toBe(120);
    expect(media[0].sessions).toBe(2);
  });

  test('getLocalDateKey respects endOfDayHour boundary', () => {
    const lateNight = new Date(2026, 10, 29, 2, 30, 0);
    expect(getLocalDateKey(lateNight, 0)).toBe('2026-11-29');
    expect(getLocalDateKey(lateNight, 4)).toBe('2026-11-28');

    const afterCutoff = new Date(2026, 10, 29, 5, 0, 0);
    expect(getLocalDateKey(afterCutoff, 4)).toBe('2026-11-29');
  });

  test('filters logs by language, defaults legacy logs to ja, and computes language/new category breakdown', () => {
    const logs: ImmersionLog[] = [
      makeLog('1', '2026-11-28', 40, 'sentence_mining'), // legacy without language -> 'ja'
      {
        ...makeLog('2', '2026-11-28', 60, 'shadowing'),
        language: 'en',
        media: 'audiobook',
      },
      {
        ...makeLog('3', '2026-11-27', 20, 'reading_intensive'),
        language: 'ja',
        media: 'visual_novel',
      },
    ];

    expect(getLogLanguage(logs[0])).toBe('ja');
    expect(filterLogsByLanguage(logs, 'ja')).toHaveLength(2);
    expect(filterLogsByLanguage(logs, 'en')).toHaveLength(1);
    expect(filterLogsByLanguage(logs, 'ko')).toHaveLength(0);

    const langBreakdown = getLanguageBreakdown(logs);
    expect(langBreakdown).toHaveLength(2);
    expect(langBreakdown[0].language).toBe('ja');
    expect(langBreakdown[0].minutes).toBe(60);
    expect(langBreakdown[0].percentage).toBe(50);
    expect(langBreakdown[1].language).toBe('en');
    expect(langBreakdown[1].minutes).toBe(60);

    const catBreakdown = getCategoryBreakdown(logs);
    expect(catBreakdown.find((c) => c.category === 'sentence_mining')?.minutes).toBe(40);
    expect(catBreakdown.find((c) => c.category === 'shadowing')?.minutes).toBe(60);
    expect(catBreakdown.find((c) => c.category === 'reading_intensive')?.minutes).toBe(20);
  });
});
