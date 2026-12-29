import { describe, expect, it, rstest } from '@rstest/core';

import { createDefaultPersistedState } from '../shared/services/storageMigration';
import { appStore } from '../state/appStore';
import { timerStore } from '../state/timerStore';

describe('Zustand stores (appStore & timerStore)', () => {
  it('isolates timer ticks from appStore subscribers', () => {
    appStore.getState().hydrateFromPersisted(createDefaultPersistedState());
    timerStore.getState().hydrateFromSnapshot(null);

    const appListener = rstest.fn();
    const timerListener = rstest.fn();

    const unsubApp = appStore.subscribe(appListener);
    const unsubTimer = timerStore.subscribe(timerListener);

    timerStore.getState().startStopwatchFromWidget();
    timerStore.getState().tickTimer(false);
    timerStore.getState().tickTimer(false);

    expect(timerListener).toHaveBeenCalledTimes(3);
    expect(appListener).not.toHaveBeenCalled();

    unsubApp();
    unsubTimer();
    timerStore.getState().resetTimer();
  });

  it('persists and updates domain state in appStore cleanly', () => {
    const base = createDefaultPersistedState();
    appStore.getState().hydrateFromPersisted(base);

    expect(appStore.getState().logs).toHaveLength(0);
    appStore.getState().addLog('listening_active', 'anime', 25, {
      title: 'Frieren Ep 1',
      source: 'live_timer',
    });

    expect(appStore.getState().logs).toHaveLength(1);
    expect(appStore.getState().logs[0].title).toBe('Frieren Ep 1');

    const snapshot = appStore.getState().getPersistedStateSnapshot();
    expect(snapshot.logs).toHaveLength(1);

    appStore.getState().deleteLog(snapshot.logs[0].id);
    expect(appStore.getState().logs).toHaveLength(0);
  });

  it('triggers boolean hasTimerElapsed transition only once across 10 ticks', () => {
    appStore.getState().hydrateFromPersisted(createDefaultPersistedState());
    timerStore.getState().hydrateFromSnapshot(null);

    const appListener = rstest.fn();
    const unsubApp = appStore.subscribe(appListener);

    let prevHasElapsed = timerStore.getState().timerSeconds > 0;
    let transitions = 0;
    const unsubTimer = timerStore.subscribe((state) => {
      const nextHasElapsed = state.timerSeconds > 0;
      if (nextHasElapsed !== prevHasElapsed) {
        prevHasElapsed = nextHasElapsed;
        transitions += 1;
      }
    });

    const baseNow = 1_700_000_000_000;
    const nowSpy = rstest.spyOn(Date, 'now').mockReturnValue(baseNow);

    timerStore.getState().startStopwatchFromWidget();
    for (let i = 1; i <= 10; i++) {
      nowSpy.mockReturnValue(baseNow + i * 1000);
      timerStore.getState().tickTimer(false);
    }

    nowSpy.mockRestore();

    expect(timerStore.getState().timerSeconds).toBe(10);
    expect(transitions).toBe(1);
    expect(appListener).not.toHaveBeenCalled();

    unsubApp();
    unsubTimer();
    timerStore.getState().resetTimer();
  });
});
