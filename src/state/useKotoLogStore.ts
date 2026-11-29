import { useCallback, useEffect, useRef, useState } from '@lynx-js/react';

import { getLocalDateKey } from '../services/analytics';
import { loadPersistedState, savePersistedState } from '../services/storage';
import type { AppSettings, ImmersionCategory, ImmersionLog, MediaType } from '../types/immersion';

export interface KotoLogStore {
  logs: ImmersionLog[];
  dailyGoalMinutes: number;
  userName: string;
  equippedTitleId: string | null;
  settings: AppSettings;
  onboardingCompleted: boolean;
  selectedCategory: ImmersionCategory;
  selectedMedia: MediaType;
  timerSeconds: number;
  isTimerRunning: boolean;
  setSelectedCategory: (category: ImmersionCategory) => void;
  setSelectedMedia: (media: MediaType) => void;
  toggleTimer: () => void;
  resetTimer: () => void;
  saveTimerSession: (overrideSeconds?: number) => boolean;
  syncTimerFromNotification: (running: boolean, elapsedSeconds: number) => void;
  addLog: (category: ImmersionCategory, media: MediaType, durationMinutes: number) => void;
  deleteLog: (id: string) => void;
  setDailyGoalMinutes: (minutes: number) => void;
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
  const [logs, setLogs] = useState<ImmersionLog[]>(initial.logs);
  const [dailyGoalMinutes, setDailyGoalState] = useState<number>(initial.dailyGoalMinutes);
  const [userName, setUserNameState] = useState<string>(initial.userName);
  const [equippedTitleId, setEquippedTitleIdState] = useState<string | null>(initial.equippedTitleId);
  const [settings, setSettingsState] = useState<AppSettings>(initial.settings);
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(
    initial.onboardingCompleted,
  );

  const [selectedCategory, setSelectedCategory] = useState<ImmersionCategory>('listening_active');
  const [selectedMedia, setSelectedMedia] = useState<MediaType>('anime');
  const [timerSeconds, setTimerSeconds] = useState<number>(0);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const timerStartMsRef = useRef<number | null>(null);

  useEffect(() => {
    savePersistedState({
      logs,
      dailyGoalMinutes,
      userName,
      equippedTitleId,
      settings,
      onboardingCompleted,
    });
  }, [logs, dailyGoalMinutes, userName, equippedTitleId, settings, onboardingCompleted]);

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
      setTimerSeconds(elapsed);
    }, 1000);
    return () => {
      clearInterval(handle);
    };
  }, [isTimerRunning]);

  const addLog = useCallback(
    (category: ImmersionCategory, media: MediaType, durationMinutes: number) => {
      const safeDuration = Math.max(1, Math.round(durationMinutes));
      const now = new Date();
      const entry: ImmersionLog = {
        id: createId(),
        category,
        media,
        durationMinutes: safeDuration,
        createdAt: now.toISOString(),
        dateKey: getLocalDateKey(now, settings.endOfDayHour),
      };
      setLogs((prev) => [entry, ...prev]);
    },
    [settings.endOfDayHour],
  );

  const deleteLog = useCallback((id: string) => {
    setLogs((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const setDailyGoalMinutes = useCallback((minutes: number) => {
    if (minutes > 0) {
      setDailyGoalState(minutes);
    }
  }, []);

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

  const toggleTimer = useCallback(() => {
    setIsTimerRunning((prev) => !prev);
  }, []);

  const resetTimer = useCallback(() => {
    timerStartMsRef.current = null;
    setIsTimerRunning(false);
    setTimerSeconds(0);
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
      return true;
    },
    [timerSeconds, selectedCategory, selectedMedia, addLog],
  );

  const syncTimerFromNotification = useCallback((running: boolean, elapsedSeconds: number) => {
    const safeElapsed = Math.max(0, elapsedSeconds);
    timerStartMsRef.current = running ? Date.now() - safeElapsed * 1000 : null;
    setTimerSeconds(safeElapsed);
    setIsTimerRunning(running);
  }, []);

  return {
    logs,
    dailyGoalMinutes,
    userName,
    equippedTitleId,
    settings,
    onboardingCompleted,
    selectedCategory,
    selectedMedia,
    timerSeconds,
    isTimerRunning,
    setSelectedCategory,
    setSelectedMedia,
    toggleTimer,
    resetTimer,
    saveTimerSession,
    syncTimerFromNotification,
    addLog,
    deleteLog,
    setDailyGoalMinutes,
    setUserName,
    setEquippedTitleId,
    updateSettings,
    completeOnboarding,
  };
}
