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
});
