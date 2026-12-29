import { describe, expect, test } from '@rstest/core';

import {
  CURRENT_STORAGE_SCHEMA_VERSION,
  migratePersistedState,
} from '../shared/services/storageMigration';
import { applyLogUpdate } from '../state/useLogsSlice';
import {
  clampCountdownMinutes,
  computeCountdownRemainingSeconds,
  computeIncrementedTargetSeconds,
} from '../state/useTimerSlice';
import type { ImmersionLog } from '../shared/types/immersion';

describe('storageMigration (schema v2)', () => {
  test('migrates legacy v1 payload, backfills language, maps notificationsEnabled, and drops corrupt logs', () => {
    const legacyPayload = {
      logs: [
        {
          id: 'log-1',
          category: 'listening_active',
          media: 'anime',
          durationMinutes: 25.4,
          createdAt: '2026-12-01T10:00:00.000Z',
          dateKey: '2026-12-01',
          title: '  Frieren Ep 1  ',
        },
        { id: '', durationMinutes: 30 },
        { id: 'log-bad-dur', durationMinutes: -5 },
        null,
      ],
      dailyGoalMinutes: 60,
      userName: '  Naufal  ',
      settings: {
        notificationsEnabled: true,
        theme: 'midnight',
      },
    };

    const migrated = migratePersistedState(legacyPayload);
    expect(migrated.schemaVersion).toBe(CURRENT_STORAGE_SCHEMA_VERSION);
    expect(migrated.logs).toHaveLength(1);
    expect(migrated.logs[0].language).toBe('ja');
    expect(migrated.logs[0].durationMinutes).toBe(25);
    expect(migrated.logs[0].title).toBe('Frieren Ep 1');
    expect(migrated.userName).toBe('Naufal');
    expect(migrated.settings.notificationPermission).toBe('granted');
    expect(migrated.settings.theme).toBe('midnight');
    expect(migrated.onboardingCompleted).toBe(true);
  });

  test('preserves valid v2 payload with dailyGoalsByLanguage idempotently', () => {
    const v2Payload = {
      schemaVersion: 2,
      logs: [],
      dailyGoalMinutes: 60,
      dailyGoalsByLanguage: { ja: 90, en: 30, invalid_lang: 45 },
      userName: 'Naufal',
      equippedTitleId: 'starter_wanderer',
      selectedLanguage: 'en',
      settings: {
        notificationPermission: 'denied',
        dailyReminderEnabled: false,
        notificationTime: '21:00',
        theme: 'light',
        endOfDayHour: 3,
      },
      onboardingCompleted: true,
    };

    const migrated = migratePersistedState(v2Payload);
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.selectedLanguage).toBe('en');
    expect(migrated.dailyGoalsByLanguage).toEqual({ ja: 90, en: 30 });
    expect(migrated.settings.theme).toBe('light');
    expect(migrated.settings.endOfDayHour).toBe(3);
  });

  test('returns default v2 state for null or malformed input', () => {
    const result = migratePersistedState(null);
    expect(result.schemaVersion).toBe(2);
    expect(result.logs).toEqual([]);
    expect(result.dailyGoalMinutes).toBe(60);
    expect(result.selectedLanguage).toBe('ja');
    expect(result.onboardingCompleted).toBe(false);
  });
});

describe('timer & log slice pure helpers', () => {
  test('clamps countdown minutes between 1 and 360', () => {
    expect(clampCountdownMinutes(0)).toBe(1);
    expect(clampCountdownMinutes(-10)).toBe(1);
    expect(clampCountdownMinutes(25.4)).toBe(25);
    expect(clampCountdownMinutes(999)).toBe(360);
  });

  test('computes incremented target seconds respecting elapsed floor and 360m cap', () => {
    expect(computeIncrementedTargetSeconds(1500, 300, 5)).toBe(1800);
    expect(computeIncrementedTargetSeconds(600, 540, -10)).toBe(600);
    expect(computeIncrementedTargetSeconds(21540, 0, 15)).toBe(21600);
  });

  test('computes non-negative countdown remaining seconds', () => {
    expect(computeCountdownRemainingSeconds(1500, 600)).toBe(900);
    expect(computeCountdownRemainingSeconds(1500, 1800)).toBe(0);
  });

  test('applyLogUpdate updates fields and clears blank strings to undefined', () => {
    const base: ImmersionLog = {
      id: 'log-1',
      category: 'listening_active',
      media: 'anime',
      durationMinutes: 30,
      createdAt: '2026-12-01T10:00:00.000Z',
      dateKey: '2026-12-01',
      language: 'ja',
      title: 'Old Title',
      notes: 'Old Note',
    };

    const updated = applyLogUpdate(base, {
      durationMinutes: 45,
      category: 'reading',
      media: 'manga',
      title: '  Yotsuba Vol 2  ',
      notes: '   ',
    });

    expect(updated.durationMinutes).toBe(45);
    expect(updated.category).toBe('reading');
    expect(updated.media).toBe('manga');
    expect(updated.title).toBe('Yotsuba Vol 2');
    expect(updated.notes).toBeUndefined();
  });
});
