import { beforeEach, describe, expect, it } from '@rstest/core';

import {
  createDailyRoutineItem,
  deleteDailyRoutineItem,
  getRoutineCompletionSummary,
  getRoutinesForLanguage,
  sanitizeDailyRoutines,
  toggleRoutineCompletedInMap,
} from '../features/dashboard/logic/routinePlanner';
import { appStore } from '../state/appStore';
import { resetMemoryStorageForTest } from '../shared/services/storage';
import { createDefaultPersistedState } from '../shared/services/storageMigration';

describe('routinePlanner (KTL-051)', () => {
  beforeEach(() => {
    resetMemoryStorageForTest();
    appStore.getState().hydrateFromPersisted(createDefaultPersistedState());
  });

  it('filters by language and sorts by daily slot order', () => {
    const night = createDailyRoutineItem({
      title: 'Anime Malam',
      slot: 'night',
      durationMinutes: 30,
      language: 'ja',
    });
    const morning = createDailyRoutineItem({
      title: 'Podcast Pagi',
      slot: 'morning',
      durationMinutes: 15,
      language: 'all',
    });
    const english = createDailyRoutineItem({
      title: 'English Reading',
      slot: 'afternoon',
      durationMinutes: 20,
      language: 'en',
    });

    const jaList = getRoutinesForLanguage([night, morning, english], 'ja');
    expect(jaList.map((r) => r.title)).toEqual(['Podcast Pagi', 'Anime Malam']);
  });

  it('toggles completion and computes daily progress summary', () => {
    const r1 = createDailyRoutineItem({
      title: 'Morning Podcast',
      slot: 'morning',
      durationMinutes: 15,
      language: 'ja',
    });
    const r2 = createDailyRoutineItem({
      title: 'Night Anime',
      slot: 'night',
      durationMinutes: 30,
      language: 'ja',
    });
    let map = toggleRoutineCompletedInMap({}, '2026-12-30', r1.id);
    let summary = getRoutineCompletionSummary([r1, r2], map, '2026-12-30');
    expect(summary.completedCount).toBe(1);
    expect(summary.totalCount).toBe(2);
    expect(summary.percentage).toBe(50);

    map = toggleRoutineCompletedInMap(map, '2026-12-30', r1.id);
    summary = getRoutineCompletionSummary([r1, r2], map, '2026-12-30');
    expect(summary.completedCount).toBe(0);
    expect(summary.percentage).toBe(0);

    expect(deleteDailyRoutineItem([r1, r2], r1.id)).toHaveLength(1);
  });

  it('auto-logs when autoLog is true, removes log on uncheck, and locks autoLog while checked', () => {
    appStore.getState().addDailyRoutine({
      title: 'Podcast NHK',
      slot: 'morning',
      durationMinutes: 20,
      language: 'ja',
    });
    const routine = appStore.getState().dailyRoutines[0];
    const dateKey = '2026-12-30';

    // Default autoLog is true -> checking adds 1 deterministic quick_log
    expect(routine.autoLog).toBe(true);
    appStore.getState().toggleDailyRoutineCompleted(dateKey, routine.id);
    expect(appStore.getState().completedRoutinesByDate[dateKey]).toEqual([routine.id]);
    expect(appStore.getState().logs).toHaveLength(1);
    expect(appStore.getState().logs[0].id).toBe(`rtnlog-${dateKey}-${routine.id}`);

    // Locked while checked: toggling autoLog does nothing
    appStore.getState().toggleDailyRoutineAutoLog(dateKey, routine.id);
    expect(appStore.getState().dailyRoutines[0].autoLog).toBe(true);

    // Uncheck -> removes the routine log from History
    appStore.getState().toggleDailyRoutineCompleted(dateKey, routine.id);
    expect(appStore.getState().completedRoutinesByDate[dateKey]).toEqual([]);
    expect(appStore.getState().logs).toHaveLength(0);

    // Now unlocked: turn autoLog off -> checking does NOT add any log
    appStore.getState().toggleDailyRoutineAutoLog(dateKey, routine.id);
    expect(appStore.getState().dailyRoutines[0].autoLog).toBe(false);
    appStore.getState().toggleDailyRoutineCompleted(dateKey, routine.id);
    expect(appStore.getState().completedRoutinesByDate[dateKey]).toEqual([routine.id]);
    expect(appStore.getState().logs).toHaveLength(0);
  });

  it('sanitizes malformed routine entries safely', () => {
    const cleaned = sanitizeDailyRoutines([
      null,
      { id: 'x', title: '', durationMinutes: 15 },
      { id: 'ok-1', title: 'Read VN', slot: 'evening', durationMinutes: 25, language: 'ja' },
    ]);
    expect(cleaned).toHaveLength(1);
    expect(cleaned[0].title).toBe('Read VN');
    expect(cleaned[0].slot).toBe('evening');
  });
});
