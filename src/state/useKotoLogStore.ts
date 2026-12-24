import { useCallback, useEffect, useRef, useState } from '@lynx-js/react';

import { LANGUAGE_MAP } from '../constants/immersion';
import { getInitialActiveLiveTimer } from '../hooks/useAndroidBackHandler';
import {
  CURRENT_STORAGE_SCHEMA_VERSION,
  loadPersistedState,
  savePersistedState,
} from '../services/storage';
import { mergePersistedStates, replacePersistedState } from '../services/backup';
import type { ImmersionMission } from '../services/missionsAndShadowing';
import { trackDatadogAction } from '../services/datadogRum';
import type {
  AppSettings,
  AuthMode,
  DailyGoalByLanguage,
  ImmersionCategory,
  ImmersionLog,
  LanguageCode,
  MediaType,
  PersistedState,
  SessionMetaInput,
  TimerMode,
} from '../types/immersion';
import { type UpdateLogInput, useLogsSlice } from './useLogsSlice';
import { useTimerSlice } from './useTimerSlice';

export type { UpdateLogInput };

export interface KotoLogStore {
  logs: ImmersionLog[];
  dailyGoalMinutes: number;
  dailyGoalsByLanguage: DailyGoalByLanguage;
  userName: string;
  avatarUri: string | null;
  equippedTitleId: string | null;
  selectedLanguage: LanguageCode;
  settings: AppSettings;
  onboardingCompleted: boolean;
  authMode: AuthMode;
  completedMissionsByDate: Record<string, string[]>;
  selectedCategory: ImmersionCategory;
  selectedMedia: MediaType;
  sessionTitle: string;
  sessionActivity: string;
  sessionNotes: string;
  sessionComprehension: number | null;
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
  setSessionComprehension: (score: number | null) => void;
  clearSessionMeta: () => void;
  setTimerMode: (mode: TimerMode) => void;
  setCountdownMinutes: (minutes: number) => void;
  incrementCountdownMinutes: (deltaMinutes: number) => void;
  toggleTimer: () => void;
  resetTimer: () => void;
  saveTimerSession: (overrideSeconds?: number) => boolean;
  syncTimerFromNotification: (running: boolean, elapsedSeconds: number) => void;
  startCountdownFromWidget: (targetSeconds: number) => void;
  startStopwatchFromWidget: () => void;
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
  setAvatarUri: (uri: string | null) => void;
  setEquippedTitleId: (titleId: string | null) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  completeOnboarding: () => void;
  setAuthMode: (mode: AuthMode) => void;
  toggleMissionCompleted: (dateKey: string, missionId: string) => void;
  completeMissionAndLog: (dateKey: string, mission: ImmersionMission) => void;
  getPersistedStateSnapshot: () => PersistedState;
  importBackupState: (
    incoming: PersistedState,
    mode: 'merge' | 'replace',
  ) => { addedLogs: number; skippedDuplicates: number; totalLogs: number };
}

export function useKotoLogStore(): KotoLogStore {
  const [initial] = useState(() => loadPersistedState());
  const [liveSnapshot] = useState(() => getInitialActiveLiveTimer());

  const initialLang: LanguageCode =
    liveSnapshot?.language && Object.prototype.hasOwnProperty.call(LANGUAGE_MAP, liveSnapshot.language)
      ? liveSnapshot.language
      : initial.selectedLanguage;

  const [baseDailyGoalMinutes, setBaseDailyGoalState] = useState<number>(initial.dailyGoalMinutes);
  const [dailyGoalsByLanguage, setDailyGoalsByLanguage] = useState<DailyGoalByLanguage>(
    initial.dailyGoalsByLanguage ?? {},
  );
  const [userName, setUserNameState] = useState<string>(initial.userName);
  const [avatarUri, setAvatarUriState] = useState<string | null>(initial.avatarUri ?? null);
  const [equippedTitleId, setEquippedTitleIdState] = useState<string | null>(
    initial.equippedTitleId,
  );
  const [selectedLanguage, setSelectedLanguageState] = useState<LanguageCode>(initialLang);
  const [settings, setSettingsState] = useState<AppSettings>(initial.settings);
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(
    initial.onboardingCompleted,
  );
  const [authMode, setAuthModeState] = useState<AuthMode>(
    initial.authMode ?? (initial.onboardingCompleted ? 'offline' : 'unselected'),
  );
  const [completedMissionsByDate, setCompletedMissionsByDate] = useState<
    Record<string, string[]>
  >(initial.completedMissionsByDate ?? {});

  const onCommitSessionRef = useRef<
    (category: ImmersionCategory, media: MediaType, durationMinutes: number) => void
  >(() => {});

  const timer = useTimerSlice({
    liveSnapshot,
    timerSoundEnabled: settings.timerSoundEnabled,
    onCommitSessionRef,
  });

  const { logs, addLog, updateLog, deleteLog, replaceLogs } = useLogsSlice({
    initialLogs: initial.logs,
    endOfDayHour: settings.endOfDayHour,
    selectedLanguage,
    sessionTitle: timer.sessionTitle,
    sessionActivity: timer.sessionActivity,
    sessionNotes: timer.sessionNotes,
    sessionComprehension: timer.sessionComprehension,
    clearSessionMeta: timer.clearSessionMeta,
  });

  const addLogWithTelemetry = useCallback(
    (
      category: ImmersionCategory,
      media: MediaType,
      durationMinutes: number,
      meta?: SessionMetaInput,
    ) => {
      'background only';
      addLog(category, media, durationMinutes, meta);
      trackDatadogAction('immersion_save');
    },
    [addLog],
  );
  const commitLiveTimerSession = useCallback(
    (category: ImmersionCategory, media: MediaType, durationMinutes: number) => {
      'background only';
      addLogWithTelemetry(category, media, durationMinutes, { source: 'live_timer' });
    },
    [addLogWithTelemetry],
  );
  onCommitSessionRef.current = commitLiveTimerSession;

  useEffect(() => {
    savePersistedState({
      schemaVersion: CURRENT_STORAGE_SCHEMA_VERSION,
      logs,
      dailyGoalMinutes: baseDailyGoalMinutes,
      dailyGoalsByLanguage,
      userName,
      avatarUri,
      equippedTitleId,
      selectedLanguage,
      settings,
      onboardingCompleted,
      authMode,
      completedMissionsByDate,
    });
  }, [
    logs,
    baseDailyGoalMinutes,
    dailyGoalsByLanguage,
    userName,
    avatarUri,
    equippedTitleId,
    selectedLanguage,
    settings,
    onboardingCompleted,
    authMode,
    completedMissionsByDate,
  ]);

  const setSelectedLanguage = useCallback((language: LanguageCode) => {
    'background only';
    if (language === selectedLanguage) return;
    setSelectedLanguageState(language);
    trackDatadogAction('language_change');
  }, [selectedLanguage]);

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

  const setAvatarUri = useCallback((uri: string | null) => {
    if (uri && uri.startsWith('data:image/') && uri.length <= 250000) {
      setAvatarUriState(uri);
    } else {
      setAvatarUriState(null);
    }
  }, []);

  const setEquippedTitleId = useCallback((titleId: string | null) => {
    setEquippedTitleIdState(titleId);
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettingsState((prev) => ({ ...prev, ...patch }));
  }, []);

  const completeOnboarding = useCallback(() => {
    'background only';
    if (onboardingCompleted) return;
    setOnboardingCompleted(true);
    trackDatadogAction('onboarding_complete');
  }, [onboardingCompleted]);

  const setAuthMode = useCallback((mode: AuthMode) => {
    setAuthModeState(mode);
  }, []);

  const getPersistedStateSnapshot = useCallback((): PersistedState => {
    return {
      schemaVersion: CURRENT_STORAGE_SCHEMA_VERSION,
      logs,
      dailyGoalMinutes: baseDailyGoalMinutes,
      dailyGoalsByLanguage,
      userName,
      avatarUri,
      equippedTitleId,
      selectedLanguage,
      settings,
      onboardingCompleted,
      authMode,
    };
  }, [
    logs,
    baseDailyGoalMinutes,
    dailyGoalsByLanguage,
    userName,
    avatarUri,
    equippedTitleId,
    selectedLanguage,
    settings,
    onboardingCompleted,
    authMode,
  ]);

  const importBackupState = useCallback(
    (incoming: PersistedState, mode: 'merge' | 'replace') => {
      const current = getPersistedStateSnapshot();
      if (mode === 'merge') {
        const merged = mergePersistedStates(current, incoming);
        replaceLogs(merged.state.logs);
        setDailyGoalsByLanguage(merged.state.dailyGoalsByLanguage ?? {});
        setOnboardingCompleted(true);
        savePersistedState(merged.state);
        return {
          addedLogs: merged.addedLogs,
          skippedDuplicates: merged.skippedDuplicates,
          totalLogs: merged.state.logs.length,
        };
      }

      const replaced = replacePersistedState(current, incoming);
      replaceLogs(replaced.logs);
      setBaseDailyGoalState(replaced.dailyGoalMinutes);
      setDailyGoalsByLanguage(replaced.dailyGoalsByLanguage ?? {});
      setUserNameState(replaced.userName);
      setAvatarUriState(replaced.avatarUri ?? null);
      setEquippedTitleIdState(replaced.equippedTitleId);
      setSelectedLanguageState(replaced.selectedLanguage);
      setSettingsState(replaced.settings);
      setOnboardingCompleted(true);
      savePersistedState(replaced);
      return {
        addedLogs: replaced.logs.length,
        skippedDuplicates: 0,
        totalLogs: replaced.logs.length,
      };
    },
    [getPersistedStateSnapshot, replaceLogs],
  );

  return {
    logs,
    dailyGoalMinutes,
    dailyGoalsByLanguage,
    userName,
    avatarUri,
    equippedTitleId,
    selectedLanguage,
    settings,
    onboardingCompleted,
    authMode,
    completedMissionsByDate,
    selectedCategory: timer.selectedCategory,
    selectedMedia: timer.selectedMedia,
    sessionTitle: timer.sessionTitle,
    sessionActivity: timer.sessionActivity,
    sessionNotes: timer.sessionNotes,
    sessionComprehension: timer.sessionComprehension,
    timerMode: timer.timerMode,
    timerSeconds: timer.timerSeconds,
    countdownTargetSeconds: timer.countdownTargetSeconds,
    countdownRemainingSeconds: timer.countdownRemainingSeconds,
    countdownCompleted: timer.countdownCompleted,
    isTimerRunning: timer.isTimerRunning,
    setSelectedLanguage,
    setSelectedCategory: timer.setSelectedCategory,
    setSelectedMedia: timer.setSelectedMedia,
    setSessionTitle: timer.setSessionTitle,
    setSessionActivity: timer.setSessionActivity,
    setSessionNotes: timer.setSessionNotes,
    setSessionComprehension: timer.setSessionComprehension,
    clearSessionMeta: timer.clearSessionMeta,
    setTimerMode: timer.setTimerMode,
    setCountdownMinutes: timer.setCountdownMinutes,
    incrementCountdownMinutes: timer.incrementCountdownMinutes,
    toggleTimer: timer.toggleTimer,
    resetTimer: timer.resetTimer,
    saveTimerSession: timer.saveTimerSession,
    syncTimerFromNotification: timer.syncTimerFromNotification,
    startCountdownFromWidget: timer.startCountdownFromWidget,
    startStopwatchFromWidget: timer.startStopwatchFromWidget,
    addLog: addLogWithTelemetry,
    updateLog,
    deleteLog,
    getDailyGoalForLanguage,
    setDailyGoalMinutes,
    setUserName,
    setAvatarUri,
    setEquippedTitleId,
    updateSettings,
    completeOnboarding,
    setAuthMode,
    toggleMissionCompleted: (dateKey: string, missionId: string) => {
      setCompletedMissionsByDate((prev) => {
        const list = prev[dateKey] ?? [];
        const exists = list.includes(missionId);
        const nextList = exists ? list.filter((id) => id !== missionId) : [...list, missionId];
        return { ...prev, [dateKey]: nextList };
      });
    },
    completeMissionAndLog: (dateKey: string, mission: ImmersionMission) => {
      setCompletedMissionsByDate((prev) => {
        const list = prev[dateKey] ?? [];
        if (list.includes(mission.id)) return prev;
        return { ...prev, [dateKey]: [...list, mission.id] };
      });
      addLogWithTelemetry(mission.category, mission.media, mission.durationMinutes, {
        title: mission.title,
        activity: 'Misi Dunia Nyata',
        source: 'quick_log',
      });
    },
    getPersistedStateSnapshot,
    importBackupState,
  };
}
