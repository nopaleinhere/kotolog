import { describe, expect, test } from '@rstest/core';

import {
  evaluateCustomGoal,
  getMonthlyProgress,
  getRollingAverageDailyMinutes,
  getWeeklyProgress,
  getWeekStartDateKey,
  predictGoalCompletion,
  sanitizePaceGoals,
} from '../features/stats/logic/pacePredictor';
import type { ImmersionLog } from '../shared/types/immersion';

const makeLog = (
  id: string,
  dateKey: string,
  durationMinutes: number,
  language: 'ja' | 'en' = 'ja',
): ImmersionLog => ({
  id,
  dateKey,
  createdAt: `${dateKey}T10:00:00.000Z`,
  durationMinutes,
  language,
  category: 'listening_active',
  media: 'anime',
});

describe('pacePredictor', () => {
  test('getWeekStartDateKey returns Monday for mid-week and Sunday dates', () => {
    expect(getWeekStartDateKey('2026-12-24')).toBe('2026-12-21'); // Thu -> Mon
    expect(getWeekStartDateKey('2026-12-27')).toBe('2026-12-21'); // Sun -> Mon
    expect(getWeekStartDateKey('2026-12-21')).toBe('2026-12-21'); // Mon -> Mon
  });

  test('computes weekly and monthly progress filtered by language', () => {
    const logs = [
      makeLog('1', '2026-12-21', 60, 'ja'),
      makeLog('2', '2026-12-24', 90, 'ja'),
      makeLog('3', '2026-12-23', 45, 'en'),
      makeLog('4', '2026-12-05', 120, 'ja'),
      makeLog('5', '2026-11-30', 300, 'ja'),
    ];

    const weeklyJa = getWeeklyProgress(logs, '2026-12-24', 300, 'ja');
    expect(weeklyJa.currentMinutes).toBe(150);
    expect(weeklyJa.remainingMinutes).toBe(150);
    expect(weeklyJa.percent).toBe(50);

    const monthlyAll = getMonthlyProgress(logs, '2026-12-24', 600, 'all');
    expect(monthlyAll.currentMinutes).toBe(315);
    expect(monthlyAll.remainingMinutes).toBe(285);
    expect(monthlyAll.percent).toBe(53);
  });

  test('predictGoalCompletion handles completed, on_track, behind, and no_pace', () => {
    expect(predictGoalCompletion(600, 600, 30, '2026-12-24').status).toBe('completed');
    expect(predictGoalCompletion(100, 600, 0, '2026-12-24').status).toBe('no_pace');

    const onTrack = predictGoalCompletion(300, 600, 60, '2026-12-24', '2026-12-31');
    expect(onTrack.estimatedDays).toBe(5);
    expect(onTrack.estimatedDateKey).toBe('2026-12-29');
    expect(onTrack.status).toBe('on_track');

    const behind = predictGoalCompletion(100, 600, 25, '2026-12-24', '2026-12-31');
    expect(behind.estimatedDays).toBe(20);
    expect(behind.status).toBe('behind');
    expect(behind.requiredDailyMinutesForDeadline).toBe(72);
  });

  test('evaluates rolling average and custom goal', () => {
    const logs = [
      makeLog('1', '2026-12-24', 140, 'ja'),
      makeLog('2', '2026-12-20', 140, 'ja'),
    ];
    expect(getRollingAverageDailyMinutes(logs, '2026-12-24', 14, 'ja')).toBe(20);

    const evaluated = evaluateCustomGoal(
      {
        id: 'g1',
        title: '10 jam sebelum JLPT',
        targetMinutes: 600,
        language: 'ja',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
      logs,
      '2026-12-24',
    );
    expect(evaluated.currentMinutes).toBe(280);
    expect(evaluated.percent).toBe(47);
    expect(evaluated.prediction.estimatedDays).toBe(16);
  });

  test('sanitizePaceGoals falls back safely on invalid payloads', () => {
    const clean = sanitizePaceGoals({
      weeklyTargetMinutes: -10,
      monthlyTargetMinutes: 2400,
      customGoals: [
        { id: 'ok', title: 'Test', targetMinutes: 120, language: 'ja' },
        { id: '', title: 'Invalid', targetMinutes: 120 },
      ],
    });
    expect(clean.weeklyTargetMinutes).toBe(420);
    expect(clean.monthlyTargetMinutes).toBe(2400);
    expect(clean.customGoals.length).toBe(1);
  });
});
