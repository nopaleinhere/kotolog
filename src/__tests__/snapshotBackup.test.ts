import { beforeEach, describe, expect, it } from '@rstest/core';

import {
  captureSnapshot,
  deleteSnapshotById,
  loadSnapshots,
  MAX_SNAPSHOTS,
  pushSnapshot,
  resetSnapshotsForTest,
  shouldRunAutoSnapshot,
} from '../features/profile/logic/snapshotBackup';
import { appStore } from '../state/appStore';
import { resetMemoryStorageForTest } from '../shared/services/storage';
import { createDefaultPersistedState } from '../shared/services/storageMigration';

describe('snapshotBackup (KTL-055)', () => {
  beforeEach(() => {
    resetSnapshotsForTest();
    resetMemoryStorageForTest();
    appStore.getState().hydrateFromPersisted(createDefaultPersistedState());
  });

  it('caps stored snapshots at MAX_SNAPSHOTS (5) keeping newest first', () => {
    let list = loadSnapshots();
    for (let i = 0; i < 7; i += 1) {
      const state = {
        ...createDefaultPersistedState(),
        userName: `User ${i}`,
      };
      list = pushSnapshot(list, state, 'manual', new Date(2026, 11, 1 + i));
    }
    expect(list).toHaveLength(MAX_SNAPSHOTS);
    expect(list[0].state.userName).toBe('User 6');
    expect(list[MAX_SNAPSHOTS - 1].state.userName).toBe('User 2');
  });

  it('checks 24h auto-snapshot schedule and deletes snapshots cleanly', () => {
    const t0 = new Date('2026-12-30T10:00:00.000Z');
    const saved = captureSnapshot(createDefaultPersistedState(), 'auto', t0);
    expect(shouldRunAutoSnapshot(saved, 24, new Date('2026-12-30T15:00:00.000Z'))).toBe(false);
    expect(shouldRunAutoSnapshot(saved, 24, new Date('2026-12-31T10:00:01.000Z'))).toBe(true);

    const afterDelete = deleteSnapshotById(saved, saved[0].id);
    expect(afterDelete).toHaveLength(0);
  });

  it('automatically saves a pre_import snapshot before importing backup data', () => {
    appStore.getState().addLog('listening_active', 'anime', 30, { title: 'Original' });
    const incoming = {
      ...createDefaultPersistedState(),
      logs: [
        {
          id: 'imp-1',
          language: 'ja' as const,
          category: 'listening_active',
          media: 'podcast',
          durationMinutes: 45,
          dateKey: '2026-12-31',
          createdAt: '2026-12-31T08:00:00.000Z',
        },
      ],
    };

    appStore.getState().importBackupState(incoming, 'replace');
    const snaps = loadSnapshots();
    expect(snaps.length).toBeGreaterThanOrEqual(1);
    expect(snaps[0].reason).toBe('pre_import');
    expect(snaps[0].logCount).toBe(1);
    expect(snaps[0].state.logs[0].title).toBe('Original');
  });
});
