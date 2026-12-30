import { createStore } from 'zustand/vanilla';

import {
  CATEGORY_MAP,
  DEFAULT_COUNTDOWN_MINUTES,
  MEDIA_MAP,
} from '../shared/constants/immersion';
import {
  type ActiveLiveTimerSnapshot,
  playSystemTimerSound,
} from '../shared/hooks/useAndroidBackHandler';
import { trackDatadogAction } from '../shared/services/datadogRum';
import type { ImmersionCategory, MediaType, ReadingUnit, TimerMode } from '../shared/types/immersion';
import { useStoreSelector } from './createLynxStore';
import {
  clampCountdownMinutes,
  computeCountdownRemainingSeconds,
  computeIncrementedTargetSeconds,
} from './timerHelpers';

export interface TimerStoreState {
  selectedCategory: ImmersionCategory;
  selectedMedia: MediaType;
  sessionTitle: string;
  sessionActivity: string;
  sessionNotes: string;
  sessionComprehension: number | null;
  sessionReadingAmount: number | null;
  sessionReadingUnit: ReadingUnit;
  timerMode: TimerMode;
  timerSeconds: number;
  countdownTargetSeconds: number;
  countdownRemainingSeconds: number;
  countdownCompleted: boolean;
  isTimerRunning: boolean;
  timerStartMs: number | null;
  hydrateFromSnapshot: (liveSnapshot: ActiveLiveTimerSnapshot | null) => void;
  setSelectedCategory: (category: ImmersionCategory) => void;
  setSelectedMedia: (media: MediaType) => void;
  setSessionTitle: (title: string) => void;
  setSessionActivity: (activity: string) => void;
  setSessionNotes: (notes: string) => void;
  setSessionComprehension: (score: number | null) => void;
  setSessionReadingAmount: (amount: number | null) => void;
  setSessionReadingUnit: (unit: ReadingUnit) => void;
  clearSessionMeta: () => void;
  setTimerMode: (mode: TimerMode) => void;
  setCountdownMinutes: (minutes: number) => void;
  incrementCountdownMinutes: (deltaMinutes: number) => void;
  toggleTimer: () => void;
  resetTimer: () => void;
  tickTimer: (timerSoundEnabled: boolean) => void;
  syncTimerFromNotification: (running: boolean, elapsedSeconds: number) => void;
  startCountdownFromWidget: (targetSeconds: number) => void;
  startStopwatchFromWidget: () => void;
}

function deriveInitialTimerFields(liveSnapshot: ActiveLiveTimerSnapshot | null) {
  const initialCat: ImmersionCategory =
    liveSnapshot?.category &&
    Object.prototype.hasOwnProperty.call(CATEGORY_MAP, liveSnapshot.category)
      ? liveSnapshot.category
      : 'listening_active';
  const initialMedia: MediaType =
    liveSnapshot?.media && Object.prototype.hasOwnProperty.call(MEDIA_MAP, liveSnapshot.media)
      ? liveSnapshot.media
      : 'anime';
  const initialMode: TimerMode = liveSnapshot?.timerMode ?? 'stopwatch';
  const initialTargetSec =
    liveSnapshot?.countdownTargetSeconds ?? DEFAULT_COUNTDOWN_MINUTES * 60;
  const initialElapsedSec = liveSnapshot ? liveSnapshot.elapsedSeconds : 0;
  const initialCompleted =
    initialMode === 'countdown' && initialElapsedSec >= initialTargetSec;
  const initialRunning = Boolean(liveSnapshot?.running && !initialCompleted);
  const clampedElapsed = initialCompleted ? initialTargetSec : initialElapsedSec;

  return {
    selectedCategory: initialCat,
    selectedMedia: initialMedia,
    sessionTitle: liveSnapshot?.title ?? '',
    sessionActivity: liveSnapshot?.activity ?? '',
    sessionNotes: liveSnapshot?.notes ?? '',
    sessionComprehension: null as number | null,
    sessionReadingAmount: null as number | null,
    sessionReadingUnit: 'pages' as ReadingUnit,
    timerMode: initialMode,
    timerSeconds: clampedElapsed,
    countdownTargetSeconds: initialTargetSec,
    countdownRemainingSeconds: computeCountdownRemainingSeconds(initialTargetSec, clampedElapsed),
    countdownCompleted: initialCompleted,
    isTimerRunning: initialRunning,
    timerStartMs: initialRunning ? Date.now() - clampedElapsed * 1000 : null,
  };
}

export const timerStore = createStore<TimerStoreState>()((set, get) => ({
  ...deriveInitialTimerFields(null),

  hydrateFromSnapshot: (liveSnapshot) => {
    set(deriveInitialTimerFields(liveSnapshot));
  },

  setSelectedCategory: (selectedCategory) => set({ selectedCategory }),
  setSelectedMedia: (selectedMedia) => set({ selectedMedia }),
  setSessionTitle: (sessionTitle) => set({ sessionTitle }),
  setSessionActivity: (sessionActivity) => set({ sessionActivity }),
  setSessionNotes: (sessionNotes) => set({ sessionNotes }),
  setSessionComprehension: (sessionComprehension) => set({ sessionComprehension }),
  setSessionReadingAmount: (sessionReadingAmount) => set({ sessionReadingAmount }),
  setSessionReadingUnit: (sessionReadingUnit) => set({ sessionReadingUnit }),
  clearSessionMeta: () =>
    set({
      sessionTitle: '',
      sessionActivity: '',
      sessionNotes: '',
      sessionComprehension: null,
      sessionReadingAmount: null,
    }),

  setTimerMode: (mode) => {
    const s = get();
    if (s.isTimerRunning || s.timerMode === mode) return;
    set({
      timerMode: mode,
      timerSeconds: 0,
      countdownRemainingSeconds: s.countdownTargetSeconds,
      countdownCompleted: false,
      timerStartMs: null,
    });
  },

  setCountdownMinutes: (minutes) => {
    const s = get();
    if (s.isTimerRunning) return;
    const targetSec = clampCountdownMinutes(minutes) * 60;
    set({
      countdownTargetSeconds: targetSec,
      timerSeconds: 0,
      countdownRemainingSeconds: targetSec,
      countdownCompleted: false,
      timerStartMs: null,
    });
  },

  incrementCountdownMinutes: (deltaMinutes) => {
    const s = get();
    const nextTarget = computeIncrementedTargetSeconds(
      s.countdownTargetSeconds,
      s.timerSeconds,
      deltaMinutes,
    );
    set({
      countdownTargetSeconds: nextTarget,
      countdownRemainingSeconds: computeCountdownRemainingSeconds(nextTarget, s.timerSeconds),
      countdownCompleted: nextTarget <= s.timerSeconds ? s.countdownCompleted : false,
    });
  },

  toggleTimer: () => {
    const s = get();
    if (s.isTimerRunning) {
      set({ isTimerRunning: false, timerStartMs: null });
      return;
    }
    if (s.timerMode === 'countdown' && s.countdownCompleted) {
      set({
        timerSeconds: 0,
        countdownRemainingSeconds: s.countdownTargetSeconds,
        countdownCompleted: false,
        isTimerRunning: true,
        timerStartMs: Date.now(),
      });
      trackDatadogAction('immersion_start');
      return;
    }
    set({
      isTimerRunning: true,
      timerStartMs: Date.now() - s.timerSeconds * 1000,
    });
    trackDatadogAction('immersion_start');
  },

  resetTimer: () => {
    const target = get().countdownTargetSeconds;
    set({
      isTimerRunning: false,
      timerSeconds: 0,
      countdownRemainingSeconds: target,
      countdownCompleted: false,
      timerStartMs: null,
    });
  },

  tickTimer: (timerSoundEnabled) => {
    const s = get();
    if (!s.isTimerRunning) return;
    const startMs = s.timerStartMs ?? Date.now() - s.timerSeconds * 1000;
    const elapsed = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
    if (s.timerMode === 'countdown' && elapsed >= s.countdownTargetSeconds) {
      set({
        timerSeconds: s.countdownTargetSeconds,
        countdownRemainingSeconds: 0,
        countdownCompleted: true,
        isTimerRunning: false,
        timerStartMs: null,
      });
      if (timerSoundEnabled) {
        playSystemTimerSound('complete');
      }
      return;
    }
    set({
      timerStartMs: startMs,
      timerSeconds: elapsed,
      countdownRemainingSeconds: computeCountdownRemainingSeconds(s.countdownTargetSeconds, elapsed),
    });
  },

  syncTimerFromNotification: (running, elapsedSeconds) => {
    const s = get();
    const clampedElapsed = Math.max(0, Math.floor(elapsedSeconds));
    const finalElapsed =
      s.timerMode === 'countdown'
        ? Math.min(clampedElapsed, s.countdownTargetSeconds)
        : clampedElapsed;
    const completed = s.timerMode === 'countdown' && finalElapsed >= s.countdownTargetSeconds;
    const isRunningNow = running && !completed;
    if (running && !s.isTimerRunning) {
      trackDatadogAction('immersion_start');
    }
    set({
      timerSeconds: finalElapsed,
      countdownRemainingSeconds: computeCountdownRemainingSeconds(
        s.countdownTargetSeconds,
        finalElapsed,
      ),
      countdownCompleted: completed,
      isTimerRunning: isRunningNow,
      timerStartMs: isRunningNow ? Date.now() - finalElapsed * 1000 : null,
    });
  },

  startCountdownFromWidget: (targetSeconds) => {
    const clamped = clampCountdownMinutes(targetSeconds / 60) * 60;
    set({
      timerMode: 'countdown',
      countdownTargetSeconds: clamped,
      timerSeconds: 0,
      countdownRemainingSeconds: clamped,
      countdownCompleted: false,
      isTimerRunning: true,
      timerStartMs: Date.now(),
    });
  },

  startStopwatchFromWidget: () => {
    set({
      timerMode: 'stopwatch',
      timerSeconds: 0,
      countdownRemainingSeconds: get().countdownTargetSeconds,
      countdownCompleted: false,
      isTimerRunning: true,
      timerStartMs: Date.now(),
    });
  },
}));

export function useTimerStore<T>(
  selector: (state: TimerStoreState) => T,
  isEqual?: (a: T, b: T) => boolean,
): T {
  return useStoreSelector(timerStore, selector, isEqual);
}
