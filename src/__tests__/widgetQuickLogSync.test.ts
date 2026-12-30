import { beforeEach, describe, expect, it } from '@rstest/core';

import { appStore } from '../state/appStore';
import { createDefaultPersistedState } from '../shared/services/storageMigration';
import { loadPersistedState, resetMemoryStorageForTest } from '../shared/services/storage';
import type { ImmersionLog } from '../shared/types/immersion';

function makeLog(id: string, durationMinutes = 15): ImmersionLog {
  return {
    id,
    language: 'ja',
    category: 'listening_active',
    media: 'anime',
    durationMinutes,
    dateKey: '2026-12-30',
    createdAt: '2026-12-30T15:00:00.000Z',
    source: 'quick_log',
    verifiedLiveMinutes: 0,
  };
}

describe('appStore.mergeNativeLogs', () => {
  beforeEach(() => {
    resetMemoryStorageForTest();
    appStore.getState().hydrateFromPersisted(createDefaultPersistedState());
  });

  it('prepends new native widget logs and persists them to storage', () => {
    const existing = makeLog('existing-1', 20);
    appStore.getState().hydrateFromPersisted({
      ...createDefaultPersistedState(),
      logs: [existing],
    });

    const added = appStore.getState().mergeNativeLogs([makeLog('wql-11111111', 15)]);
    expect(added).toBe(1);
    expect(appStore.getState().logs.map((l) => l.id)).toEqual(['wql-11111111', 'existing-1']);
    expect(appStore.getState().logs[0].durationMinutes).toBe(15);

    const persisted = loadPersistedState();
    expect(persisted.logs.map((l) => l.id)).toEqual(['wql-11111111', 'existing-1']);
  });

  it('deduplicates logs that already exist by id', () => {
    const existing = makeLog('wql-dup', 15);
    appStore.getState().hydrateFromPersisted({
      ...createDefaultPersistedState(),
      logs: [existing],
    });

    const added = appStore.getState().mergeNativeLogs([
      makeLog('wql-dup', 15),
      makeLog('wql-new', 15),
    ]);
    expect(added).toBe(1);
    expect(appStore.getState().logs.map((l) => l.id)).toEqual(['wql-new', 'wql-dup']);
  });

  it('returns 0 when given empty list or only duplicates', () => {
    const addedEmpty = appStore.getState().mergeNativeLogs([]);
    expect(addedEmpty).toBe(0);
    expect(appStore.getState().logs).toHaveLength(0);
  });
});
