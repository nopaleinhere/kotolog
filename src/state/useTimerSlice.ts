import { useCallback, useEffect, useRef, useState } from '@lynx-js/react';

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
import type { ImmersionCategory, MediaType, TimerMode } from '../shared/types/immersion';

export const MIN_COUNTDOWN_MINUTES = 1;
export const MAX_COUNTDOWN_MINUTES = 360;

export function clampCountdownMinutes(minutes: number): number {
  return Math.max(MIN_COUNTDOWN_MINUTES, Math.min(MAX_COUNTDOWN_MINUTES, Math.round(minutes)));
}

export function computeIncrementedTargetSeconds(
  currentTargetSec: number,
  elapsedSec: number,
  deltaMinutes: number,
): number {
  const deltaSeconds = Math.round(deltaMinutes * 60);
  const minAllowed = Math.max(MIN_COUNTDOWN_MINUTES * 60, elapsedSec + (deltaSeconds < 0 ? 60 : 0));
  return Math.min(MAX_COUNTDOWN_MINUTES * 60, Math.max(minAllowed, currentTargetSec + deltaSeconds));
}

export function computeCountdownRemainingSeconds(targetSec: number, elapsedSec: number): number {
  return Math.max(0, targetSec - elapsedSec);
}

interface UseTimerSliceOptions {
  liveSnapshot: ActiveLiveTimerSnapshot | null;
  timerSoundEnabled: boolean;
  onCommitSessionRef: {
    current: (category: ImmersionCategory, media: MediaType, durationMinutes: number) => void;
  };
}

export function useTimerSlice({
  liveSnapshot,
  timerSoundEnabled,
  onCommitSessionRef,
}: UseTimerSliceOptions) {
  const initialCat: ImmersionCategory =
    liveSnapshot?.category && Object.prototype.hasOwnProperty.call(CATEGORY_MAP, liveSnapshot.category)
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

  const [selectedCategory, setSelectedCategory] = useState<ImmersionCategory>(initialCat);
  const [selectedMedia, setSelectedMedia] = useState<MediaType>(initialMedia);
  const [sessionTitle, setSessionTitle] = useState<string>(liveSnapshot?.title ?? '');
  const [sessionActivity, setSessionActivity] = useState<string>(liveSnapshot?.activity ?? '');
  const [sessionNotes, setSessionNotes] = useState<string>(liveSnapshot?.notes ?? '');
  const [sessionComprehension, setSessionComprehension] = useState<number | null>(null);

  const [timerMode, setTimerModeState] = useState<TimerMode>(initialMode);
  const [timerSeconds, setTimerSeconds] = useState<number>(
    initialCompleted ? initialTargetSec : initialElapsedSec,
  );
  const [countdownTargetSeconds, setCountdownTargetSeconds] = useState<number>(initialTargetSec);
  const [countdownCompleted, setCountdownCompleted] = useState<boolean>(initialCompleted);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(initialRunning);

  const timerStartMsRef = useRef<number | null>(
    initialRunning ? Date.now() - initialElapsedSec * 1000 : null,
  );
  const timerModeRef = useRef<TimerMode>(timerMode);
  const countdownTargetRef = useRef<number>(countdownTargetSeconds);
  const timerSoundEnabledRef = useRef<boolean>(timerSoundEnabled);
  timerModeRef.current = timerMode;
  countdownTargetRef.current = countdownTargetSeconds;
  timerSoundEnabledRef.current = timerSoundEnabled;

  useEffect(() => {
    if (!isTimerRunning) {
      timerStartMsRef.current = null;
      return;
    }
    if (timerStartMsRef.current === null) {
      timerStartMsRef.current = Date.now() - timerSeconds * 1000;
    }
    const handle = setInterval(() => {
      if (timerStartMsRef.current === null) return;
      const elapsed = Math.max(0, Math.floor((Date.now() - timerStartMsRef.current) / 1000));
      if (timerModeRef.current === 'countdown' && elapsed >= countdownTargetRef.current) {
        setTimerSeconds(countdownTargetRef.current);
        timerStartMsRef.current = null;
        setIsTimerRunning(false);
        setCountdownCompleted(true);
        if (timerSoundEnabledRef.current) {
          playSystemTimerSound('complete');
        }
        return;
      }
      setTimerSeconds(elapsed);
    }, 1000);
    return () => {
      clearInterval(handle);
    };
  }, [isTimerRunning]);

  const clearSessionMeta = useCallback(() => {
    setSessionTitle('');
    setSessionActivity('');
    setSessionNotes('');
    setSessionComprehension(null);
  }, []);

  const setTimerMode = useCallback(
    (mode: TimerMode) => {
      setTimerModeState(mode);
      setCountdownCompleted(false);
      if (mode === 'countdown') {
        setCountdownTargetSeconds((prev) =>
          Math.max(prev, Math.ceil((timerSeconds + 60) / 60) * 60),
        );
      }
    },
    [timerSeconds],
  );

  const setCountdownMinutes = useCallback((minutes: number) => {
    const clamped = clampCountdownMinutes(minutes);
    timerStartMsRef.current = null;
    setIsTimerRunning(false);
    setTimerSeconds(0);
    setCountdownCompleted(false);
    setCountdownTargetSeconds(clamped * 60);
  }, []);

  const incrementCountdownMinutes = useCallback(
    (deltaMinutes: number) => {
      setCountdownTargetSeconds((prev) => {
        const next = computeIncrementedTargetSeconds(prev, timerSeconds, deltaMinutes);
        if (next > timerSeconds) {
          setCountdownCompleted(false);
        }
        return next;
      });
    },
    [timerSeconds],
  );

  const toggleTimer = useCallback(() => {
    'background only';
    if (!isTimerRunning) {
      trackDatadogAction('immersion_start');
    }
    if (timerMode === 'countdown' && timerSeconds >= countdownTargetSeconds) {
      timerStartMsRef.current = Date.now();
      setTimerSeconds(0);
      setCountdownCompleted(false);
      setIsTimerRunning(true);
      return;
    }
    setCountdownCompleted(false);
    setIsTimerRunning((prev) => !prev);
  }, [timerMode, timerSeconds, countdownTargetSeconds, isTimerRunning]);

  const resetTimer = useCallback(() => {
    timerStartMsRef.current = null;
    setIsTimerRunning(false);
    setTimerSeconds(0);
    setCountdownCompleted(false);
  }, []);

  const saveTimerSession = useCallback(
    (overrideSeconds?: number) => {
      const effectiveSeconds =
        typeof overrideSeconds === 'number' && overrideSeconds > 0
          ? Math.max(timerSeconds, overrideSeconds)
          : timerSeconds;
      if (effectiveSeconds <= 0) return false;
      const minutes = Math.max(1, Math.round(effectiveSeconds / 60));
      onCommitSessionRef.current(selectedCategory, selectedMedia, minutes);
      if (timerSoundEnabledRef.current) {
        playSystemTimerSound('save');
      }
      timerStartMsRef.current = null;
      setIsTimerRunning(false);
      setTimerSeconds(0);
      setCountdownCompleted(false);
      return true;
    },
    [timerSeconds, selectedCategory, selectedMedia, onCommitSessionRef],
  );

  const syncTimerFromNotification = useCallback((running: boolean, elapsedSeconds: number) => {
    'background only';
    const safeElapsed = Math.max(0, elapsedSeconds);
    if (timerModeRef.current === 'countdown' && safeElapsed >= countdownTargetRef.current) {
      timerStartMsRef.current = null;
      setTimerSeconds(countdownTargetRef.current);
      setIsTimerRunning(false);
      setCountdownCompleted(true);
      if (timerSoundEnabledRef.current) {
        playSystemTimerSound('complete');
      }
      return;
    }
    if (running && !isTimerRunning) {
      trackDatadogAction('immersion_start');
    }
    timerStartMsRef.current = running ? Date.now() - safeElapsed * 1000 : null;
    setTimerSeconds(safeElapsed);
    setCountdownCompleted(false);
    setIsTimerRunning(running);
  }, [isTimerRunning]);

  const startCountdownFromWidget = useCallback((targetSeconds: number) => {
    'background only';
    const safeTarget = clampCountdownMinutes(Math.round(targetSeconds / 60)) * 60;
    trackDatadogAction('immersion_start');
    timerModeRef.current = 'countdown';
    countdownTargetRef.current = safeTarget;
    timerStartMsRef.current = Date.now();
    setTimerModeState('countdown');
    setCountdownTargetSeconds(safeTarget);
    setTimerSeconds(0);
    setCountdownCompleted(false);
    setIsTimerRunning(true);
  }, []);

  const startStopwatchFromWidget = useCallback(() => {
    'background only';
    trackDatadogAction('immersion_start');
    timerModeRef.current = 'stopwatch';
    timerStartMsRef.current = Date.now();
    setTimerModeState('stopwatch');
    setTimerSeconds(0);
    setCountdownCompleted(false);
    setIsTimerRunning(true);
  }, []);

  const countdownRemainingSeconds = computeCountdownRemainingSeconds(
    countdownTargetSeconds,
    timerSeconds,
  );

  return {
    selectedCategory,
    selectedMedia,
    sessionTitle,
    sessionActivity,
    sessionNotes,
    sessionComprehension,
    timerMode,
    timerSeconds,
    countdownTargetSeconds,
    countdownRemainingSeconds,
    countdownCompleted,
    isTimerRunning,
    setSelectedCategory,
    setSelectedMedia,
    setSessionTitle,
    setSessionActivity,
    setSessionNotes,
    setSessionComprehension,
    clearSessionMeta,
    setTimerMode,
    setCountdownMinutes,
    incrementCountdownMinutes,
    toggleTimer,
    resetTimer,
    saveTimerSession,
    syncTimerFromNotification,
    startCountdownFromWidget,
    startStopwatchFromWidget,
  };
}
