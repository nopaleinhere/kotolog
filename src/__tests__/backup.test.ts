import { describe, expect, test } from '@rstest/core';

import {
  buildBackupFilename,
  buildCsvExport,
  buildJsonBackup,
  mergePersistedStates,
  parseBackupJson,
  replacePersistedState,
} from '../features/profile/logic/backup';
import { createDefaultPersistedState } from '../shared/services/storageMigration';
import type { ImmersionLog, PersistedState } from '../shared/types/immersion';

function makeLog(overrides: Partial<ImmersionLog> = {}): ImmersionLog {
  return {
    id: 'log-1',
    category: 'listening_active',
    media: 'anime',
    durationMinutes: 30,
    createdAt: '2026-12-20T10:00:00.000Z',
    dateKey: '2026-12-20',
    language: 'ja',
    source: 'live_timer',
    verifiedLiveMinutes: 30,
    ...overrides,
  };
}

function makeState(overrides: Partial<PersistedState> = {}): PersistedState {
  return {
    ...createDefaultPersistedState(),
    onboardingCompleted: true,
    ...overrides,
  };
}

describe('backup service', () => {
  test('buildBackupFilename formats date cleanly', () => {
    const fixedDate = new Date(2026, 11, 24);
    expect(buildBackupFilename('json', fixedDate)).toBe('kotolog-backup-2026-12-24.json');
    expect(buildBackupFilename('csv', fixedDate)).toBe('kotolog-sessions-2026-12-24.csv');
  });

  test('round-trips KotoLog JSON envelope backup', () => {
    const state = makeState({
      userName: 'Naufal',
      selectedLanguage: 'en',
      dailyGoalsByLanguage: { ja: 90, en: 45 },
      logs: [makeLog({ id: 'a1', title: 'Podcast Ep 1', notes: 'Lumayan paham' })],
    });
    const raw = buildJsonBackup(state, new Date('2026-12-24T01:00:00.000Z'));
    const parsed = parseBackupJson(raw);

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.format).toBe('envelope');
    expect(parsed.exportedAt).toBe('2026-12-24T01:00:00.000Z');
    expect(parsed.state.userName).toBe('Naufal');
    expect(parsed.state.selectedLanguage).toBe('en');
    expect(parsed.state.dailyGoalsByLanguage).toEqual({ ja: 90, en: 45 });
    expect(parsed.state.logs).toHaveLength(1);
    expect(parsed.state.logs[0].title).toBe('Podcast Ep 1');
  });

  test('accepts raw PersistedState JSON without envelope', () => {
    const raw = JSON.stringify(
      makeState({
        logs: [makeLog({ id: 'raw-1', durationMinutes: 45 })],
      }),
    );
    const parsed = parseBackupJson(raw);

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.format).toBe('raw');
    expect(parsed.exportedAt).toBeNull();
    expect(parsed.state.logs[0].durationMinutes).toBe(45);
  });

  test('rejects invalid JSON and missing logs array', () => {
    expect(parseBackupJson('').ok).toBe(false);
    expect(parseBackupJson('{broken').ok).toBe(false);
    expect(parseBackupJson('[]').ok).toBe(false);
    expect(parseBackupJson(JSON.stringify({ app: 'KotoLog' })).ok).toBe(false);
  });

  test('buildCsvExport escapes commas, quotes, and newlines per RFC 4180', () => {
    const csv = buildCsvExport([
      makeLog({
        id: 'csv-1',
        title: 'Anime, "Ep 1"',
        notes: 'Baris 1\nBaris 2',
      }),
    ]);
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe(
      'id,dateKey,createdAt,language,category,media,durationMinutes,source,verifiedLiveMinutes,title,activity,notes',
    );
    expect(csv).toContain('"Anime, ""Ep 1"""');
    expect(csv).toContain('"Baris 1\nBaris 2"');
  });

  test('mergePersistedStates deduplicates logs by id, sorts newest first, and preserves local goals', () => {
    const current = makeState({
      dailyGoalsByLanguage: { ja: 90 },
      logs: [
        makeLog({ id: 'shared', createdAt: '2026-12-20T10:00:00.000Z' }),
        makeLog({ id: 'local-only', createdAt: '2026-12-21T10:00:00.000Z' }),
      ],
    });
    const incoming = makeState({
      dailyGoalsByLanguage: { ja: 30, ko: 60 },
      logs: [
        makeLog({ id: 'shared', createdAt: '2026-12-20T10:00:00.000Z' }),
        makeLog({ id: 'remote-new', createdAt: '2026-12-23T10:00:00.000Z' }),
      ],
    });

    const result = mergePersistedStates(current, incoming);
    expect(result.addedLogs).toBe(1);
    expect(result.skippedDuplicates).toBe(1);
    expect(result.state.logs.map((l) => l.id)).toEqual(['remote-new', 'local-only', 'shared']);
    expect(result.state.dailyGoalsByLanguage).toEqual({ ja: 90, ko: 60 });
  });

  test('replacePersistedState preserves current OS notificationPermission', () => {
    const current = makeState({
      settings: { ...createDefaultPersistedState().settings, notificationPermission: 'granted' },
    });
    const incoming = makeState({
      userName: 'Restored',
      settings: { ...createDefaultPersistedState().settings, notificationPermission: 'denied', theme: 'light' },
      logs: [makeLog({ id: 'r-1' })],
    });

    const replaced = replacePersistedState(current, incoming);
    expect(replaced.userName).toBe('Restored');
    expect(replaced.settings.theme).toBe('light');
    expect(replaced.settings.notificationPermission).toBe('granted');
    expect(replaced.logs.map((l) => l.id)).toEqual(['r-1']);
  });
});
