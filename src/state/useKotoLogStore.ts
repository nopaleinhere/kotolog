import { useCallback, useEffect, useRef, useState } from '@lynx-js/react';

import {
  CATEGORY_MAP,
  DEFAULT_COUNTDOWN_MINUTES,
  LANGUAGE_MAP,
  MEDIA_MAP,
} from '../constants/immersion';
import { getInitialActiveLiveTimer } from '../hooks/useAndroidBackHandler';
import { getLocalDateKey } from '../services/analytics';
import { loadPersistedState, savePersistedState } from '../services/storage';
import type {
  AppSettings,
  DailyGoalByLanguage,
  ImmersionCategory,
  ImmersionLog,
  LanguageCode,
  MediaType,
  SessionMetaInput,
  TimerMode,
} from '../types/immersion';

export interface UpdateLogInput {
  durationMinutes?: number;
  category?: ImmersionCategory;
  media?: MediaType;
  title?: string;
  activity?: string;
  notes?: string;
}

const MIN_COUNTDOWN_MINUTES = 1;
const MAX_COUNTDOWN_MINUTES = 360;

export interface KotoLogStore {
  logs: ImmersionLog[];
  dailyGoalMinutes: number;
  dailyGoalsByLanguage: DailyGoalByLanguage;
  userName: string;
  equippedTitleId: string | null;
  selectedLanguage: LanguageCode;
  settings: AppSettings;
  onboardingCompleted: boolean;
  selectedCategory: ImmersionCategory;
  selectedMedia: MediaType;
  sessionTitle: string;
  sessionActivity: string;
  sessionNotes: string;
  timerMode: TimerMode;
  timerSeconds: number;
  countdownTargetSeconds: number;
  countdownRemainingSeconds: number;
  countdownCompleted: boolean;
  isTimerRunning: boolean;
  setSelectedLanguage: (language: LanguageCode) => void;
  setSelectedCategory: (category: ImmersionCategory) => void;
  setSelectedMedia: (media: MediaType) => void;
  setSessionTitle: (title: string) => void;
  setSessionActivity: (activity: string) => void;
  setSessionNotes: (notes: string) => void;
  clearSessionMeta: () => void;
  setTimerMode: (mode: TimerMode) => void;
  setCountdownMinutes: (minutes: number) => void;
  incrementCountdownMinutes: (deltaMinutes: number) => void;
  toggleTimer: () => void;
  resetTimer: () => void;
  saveTimerSession: (overrideSeconds?: number) => boolean;
  syncTimerFromNotification: (running: boolean, elapsedSeconds: number) => void;
  addLog: (
    category: ImmersionCategory,
    media: MediaType,
    durationMinutes: number,
    meta?: SessionMetaInput,
  ) => void;
  updateLog: (id: string, patch: UpdateLogInput) => void;
  deleteLog: (id: string) => void;
  getDailyGoalForLanguage: (language?: LanguageCode) => number;
  setDailyGoalMinutes: (minutes: number, language?: LanguageCode) => void;
  setUserName: (name: string) => void;
  setEquippedTitleId: (titleId: string | null) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  completeOnboarding: () => void;
}

function createId(): string {
  return `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useKotoLogStore(): KotoLogStore {
  const [initial] = useState(() => loadPersistedState());
  const [liveSnapshot] = useState(() => getInitialActiveLiveTimer());

  const initialLang: LanguageCode =
    liveSnapshot?.language && Object.prototype.hasOwnProperty.call(LANGUAGE_MAP, liveSnapshot.language)
      ? liveSnapshot.language
      : initial.selectedLanguage;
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

  const [logs, setLogs] = useState<ImmersionLog[]>(initial.logs);
  const [baseDailyGoalMinutes, setBaseDailyGoalState] = useState<number>(initial.dailyGoalMinutes);
  const [dailyGoalsByLanguage, setDailyGoalsByLanguage] = useState<DailyGoalByLanguage>(
    initial.dailyGoalsByLanguage ?? {},
  );
  const [userName, setUserNameState] = useState<string>(initial.userName);
  const [equippedTitleId, setEquippedTitleIdState] = useState<string | null>(initial.equippedTitleId);
  const [selectedLanguage, setSelectedLanguageState] = useState<LanguageCode>(initialLang);
  const [settings, setSettingsState] = useState<AppSettings>(initial.settings);
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(
    initial.onboardingCompleted,
  );

  const [selectedCategory, setSelectedCategory] = useState<ImmersionCategory>(initialCat);
  const [selectedMedia, setSelectedMedia] = useState<MediaType>(initialMedia);
  const [sessionTitle, setSessionTitle] = useState<string>(liveSnapshot?.title ?? '');
  const [sessionActivity, setSessionActivity] = useState<string>(liveSnapshot?.activity ?? '');
  const [sessionNotes, setSessionNotes] = useState<string>(liveSnapshot?.notes ?? '');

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
  timerModeRef.current = timerMode;
  countdownTargetRef.current = countdownTargetSeconds;

  useEffect(() => {
    savePersistedState({
      logs,
      dailyGoalMinutes: baseDailyGoalMinutes,
      dailyGoalsByLanguage,
      userName,
      equippedTitleId,
      selectedLanguage,
      settings,
      onboardingCompleted,
    });
  }, [
    logs,
    baseDailyGoalMinutes,
    dailyGoalsByLanguage,
    userName,
    equippedTitleId,
    selectedLanguage,
    settings,
    onboardingCompleted,
  ]);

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
  }, []);

  const addLog = useCallback(
    (
      category: ImmersionCategory,
      media: MediaType,
      durationMinutes: number,
      meta?: SessionMetaInput,
    ) => {
      const safeDuration = Math.max(1, Math.round(durationMinutes));
      const now = new Date();
      const rawTitle = (meta?.title ?? sessionTitle).trim();
      const rawActivity = (meta?.activity ?? sessionActivity).trim();
      const rawNotes = (meta?.notes ?? sessionNotes).trim();
      const language = meta?.language ?? selectedLanguage;

      const entry: ImmersionLog = {
        id: createId(),
        category,
        media,
        durationMinutes: safeDuration,
        createdAt: now.toISOString(),
        dateKey: getLocalDateKey(now, settings.endOfDayHour),
        language,
        ...(rawTitle.length > 0 ? { title: rawTitle } : {}),
        ...(rawActivity.length > 0 ? { activity: rawActivity } : {}),
        ...(rawNotes.length > 0 ? { notes: rawNotes } : {}),
      };
      setLogs((prev) => [entry, ...prev]);
      clearSessionMeta();
    },
    [
      settings.endOfDayHour,
      selectedLanguage,
      sessionTitle,
      sessionActivity,
      sessionNotes,
      clearSessionMeta,
    ],
  );

  const updateLog = useCallback((id: string, patch: UpdateLogInput) => {
    setLogs((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextDuration =
          typeof patch.durationMinutes === 'number' && Number.isFinite(patch.durationMinutes)
            ? Math.max(1, Math.round(patch.durationMinutes))
            : item.durationMinutes;
        const nextTitle =
          patch.title !== undefined ? patch.title.trim() || undefined : item.title;
        const nextActivity =
          patch.activity !== undefined ? patch.activity.trim() || undefined : item.activity;
        const nextNotes =
          patch.notes !== undefined ? patch.notes.trim() || undefined : item.notes;
        return {
          ...item,
          durationMinutes: nextDuration,
          category: patch.category ?? item.category,
          media: patch.media ?? item.media,
          title: nextTitle,
          activity: nextActivity,
          notes: nextNotes,
        };
      }),
    );
  }, []);

  const deleteLog = useCallback((id: string) => {
    setLogs((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const setSelectedLanguage = useCallback((language: LanguageCode) => {
    setSelectedLanguageState(language);
  }, []);

  const getDailyGoalForLanguage = useCallback(
    (language?: LanguageCode) => {
      const targetLang = language ?? selectedLanguage;
      return dailyGoalsByLanguage[targetLang] ?? baseDailyGoalMinutes;
    },
    [dailyGoalsByLanguage, baseDailyGoalMinutes, selectedLanguage],
  );

  const dailyGoalMinutes = dailyGoalsByLanguage[selectedLanguage] ?? baseDailyGoalMinutes;

  const setDailyGoalMinutes = useCallback(
    (minutes: number, language?: LanguageCode) => {
      const safeMinutes = Math.round(minutes);
      if (safeMinutes <= 0) return;
      const targetLang = language ?? selectedLanguage;
      setDailyGoalsByLanguage((prev) => ({
        ...prev,
        [targetLang]: safeMinutes,
      }));
      if (!language) {
        setBaseDailyGoalState(safeMinutes);
      }
    },
    [selectedLanguage],
  );

  const setUserName = useCallback((name: string) => {
    const trimmed = name.trim();
    if (trimmed.length > 0) {
      setUserNameState(trimmed);
    }
  }, []);

  const setEquippedTitleId = useCallback((titleId: string | null) => {
    setEquippedTitleIdState(titleId);
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettingsState((prev) => ({ ...prev, ...patch }));
  }, []);

  const completeOnboarding = useCallback(() => {
    setOnboardingCompleted(true);
  }, []);

  const setTimerMode = useCallback((mode: TimerMode) => {
    setTimerModeState(mode);
    setCountdownCompleted(false);
    if (mode === 'countdown') {
      setCountdownTargetSeconds((prev) =>
        Math.max(prev, Math.ceil((timerSeconds + 60) / 60) * 60),
      );
    }
  }, [timerSeconds]);

  const setCountdownMinutes = useCallback((minutes: number) => {
    const clamped = Math.max(
      MIN_COUNTDOWN_MINUTES,
      Math.min(MAX_COUNTDOWN_MINUTES, Math.round(minutes)),
    );
    timerStartMsRef.current = null;
    setIsTimerRunning(false);
    setTimerSeconds(0);
    setCountdownCompleted(false);
    setCountdownTargetSeconds(clamped * 60);
  }, []);

  const incrementCountdownMinutes = useCallback(
    (deltaMinutes: number) => {
      const deltaSeconds = Math.round(deltaMinutes * 60);
      setCountdownTargetSeconds((prev) => {
        const minAllowed = Math.max(MIN_COUNTDOWN_MINUTES * 60, timerSeconds + (deltaSeconds < 0 ? 60 : 0));
        const next = Math.min(
          MAX_COUNTDOWN_MINUTES * 60,
          Math.max(minAllowed, prev + deltaSeconds),
        );
        if (next > timerSeconds) {
          setCountdownCompleted(false);
        }
        return next;
      });
    },
    [timerSeconds],
  );

  const toggleTimer = useCallback(() => {
    if (timerMode === 'countdown' && timerSeconds >= countdownTargetSeconds) {
      timerStartMsRef.current = Date.now();
      setTimerSeconds(0);
      setCountdownCompleted(false);
      setIsTimerRunning(true);
      return;
    }
    setCountdownCompleted(false);
    setIsTimerRunning((prev) => !prev);
  }, [timerMode, timerSeconds, countdownTargetSeconds]);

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
      addLog(selectedCategory, selectedMedia, minutes);
      timerStartMsRef.current = null;
      setIsTimerRunning(false);
      setTimerSeconds(0);
      setCountdownCompleted(false);
      return true;
    },
    [timerSeconds, selectedCategory, selectedMedia, addLog],
  );

  const syncTimerFromNotification = useCallback((running: boolean, elapsedSeconds: number) => {
    const safeElapsed = Math.max(0, elapsedSeconds);
    if (timerModeRef.current === 'countdown' && safeElapsed >= countdownTargetRef.current) {
      timerStartMsRef.current = null;
      setTimerSeconds(countdownTargetRef.current);
      setIsTimerRunning(false);
      setCountdownCompleted(true);
      return;
    }
    timerStartMsRef.current = running ? Date.now() - safeElapsed * 1000 : null;
    setTimerSeconds(safeElapsed);
    setCountdownCompleted(false);
    setIsTimerRunning(running);
  }, []);

  const countdownRemainingSeconds = Math.max(0, countdownTargetSeconds - timerSeconds);

  return {
    logs,
    dailyGoalMinutes,
    dailyGoalsByLanguage,
    userName,
    equippedTitleId,
    selectedLanguage,
    settings,
    onboardingCompleted,
    selectedCategory,
    selectedMedia,
    sessionTitle,
    sessionActivity,
    sessionNotes,
    timerMode,
    timerSeconds,
    countdownTargetSeconds,
    countdownRemainingSeconds,
    countdownCompleted,
    isTimerRunning,
    setSelectedLanguage,
    setSelectedCategory,
    setSelectedMedia,
    setSessionTitle,
    setSessionActivity,
    setSessionNotes,
    clearSessionMeta,
    setTimerMode,
    setCountdownMinutes,
    incrementCountdownMinutes,
    toggleTimer,
    resetTimer,
    saveTimerSession,
    syncTimerFromNotification,
    addLog,
    updateLog,
    deleteLog,
    getDailyGoalForLanguage,
    setDailyGoalMinutes,
    setUserName,
    setEquippedTitleId,
    updateSettings,
    completeOnboarding,
  };
}
