import { useCallback, useEffect, useRef, useState } from '@lynx-js/react';

import { LANGUAGE_MAP } from '../shared/constants/immersion';
import { getInitialActiveLiveTimer } from '../shared/hooks/useAndroidBackHandler';
import {
  CURRENT_STORAGE_SCHEMA_VERSION,
  loadPersistedState,
  savePersistedState,
} from '../shared/services/storage';
import {
  DEFAULT_STREAK_PROTECTION,
  sanitizeStreakProtection,
} from '../shared/services/storageMigration';
import { mergePersistedStates, replacePersistedState } from '../features/profile/backup';
import type { ImmersionMission } from '../features/dashboard/missionsAndShadowing';
import {
  createChallengeSprint,
  type CreateChallengeInput,
  deleteChallengeSprint,
  sanitizeChallenges,
} from '../features/dashboard/challenges';
import {
  deleteWeeklyReflectionInList,
  sanitizeWeeklyReflections,
  type SaveWeeklyReflectionInput,
  upsertWeeklyReflection,
} from '../features/stats/reflectionTimeline';
import { trackDatadogAction } from '../shared/services/datadogRum';
import {
  addMediaType,
  addRefoldCategory,
  deleteMediaType,
  deleteRefoldCategory,
  moveCatalogItemDown,
  moveCatalogItemUp,
  sanitizeMediaTypes,
  sanitizeRefoldCategories,
  toggleCatalogStar,
  updateMediaType,
  updateRefoldCategory,
} from '../features/catalogs/catalogManager';
import {
  createLibraryItem,
  type CreateLibraryItemInput,
  deleteLibraryItemInList,
  incrementLibraryItemUnit,
  type LibraryItemPatch,
  sanitizeMediaLibrary,
  updateLibraryItemInList,
} from '../features/library/mediaLibrary';
import {
  DEFAULT_PACE_GOALS,
  sanitizePaceGoals,
} from '../features/stats/pacePredictor';
import {
  createPhraseEntry,
  type CreatePhraseEntryInput,
  cyclePhraseStatusInList,
  deletePhraseEntryInList,
  markPhrasesExportedInList,
  type PhraseEntryPatch,
  sanitizePhrasebook,
  updatePhraseEntryInList,
} from '../features/phrasebook/phrasebook';
import type {
  AppSettings,
  AuthMode,
  CatalogItemStatus,
  ChallengeSprintItem,
  CustomGoalItem,
  DailyGoalByLanguage,
  ImmersionCategory,
  ImmersionLog,
  LanguageCode,
  MediaLibraryItem,
  MediaType,
  MediaTypeItem,
  PaceGoalsConfig,
  PersistedState,
  PhrasebookEntry,
  RefoldCategoryItem,
  SessionMetaInput,
  StreakProtectionConfig,
  TimerMode,
  WeeklyReflectionEntry,
} from '../shared/types/immersion';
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
  refoldCategories: RefoldCategoryItem[];
  mediaTypes: MediaTypeItem[];
  paceGoals: PaceGoalsConfig;
  mediaLibrary: MediaLibraryItem[];
  phrasebook: PhrasebookEntry[];
  streakProtection: StreakProtectionConfig;
  challenges: ChallengeSprintItem[];
  weeklyReflections: WeeklyReflectionEntry[];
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
  addCategoryItem: (input: {
    title: string;
    description: string;
    color: string;
    status: CatalogItemStatus;
  }) => void;
  updateCategoryItem: (
    id: string,
    patch: Partial<{
      title: string;
      description: string;
      color: string;
      status: CatalogItemStatus;
    }>,
  ) => void;
  deleteCategoryItem: (id: string) => { ok: boolean; error?: string };
  toggleCategoryStar: (id: string) => void;
  moveCategoryUp: (id: string) => void;
  moveCategoryDown: (id: string) => void;
  addMediaItem: (input: {
    title: string;
    description: string;
    status: CatalogItemStatus;
  }) => void;
  updateMediaItem: (
    id: string,
    patch: Partial<{
      title: string;
      description: string;
      status: CatalogItemStatus;
    }>,
  ) => void;
  deleteMediaItem: (id: string) => { ok: boolean; error?: string };
  toggleMediaStar: (id: string) => void;
  moveMediaUp: (id: string) => void;
  moveMediaDown: (id: string) => void;
  updateWeeklyMonthlyGoals: (weeklyMinutes: number, monthlyMinutes: number) => void;
  addCustomGoal: (input: Omit<CustomGoalItem, 'id' | 'createdAt'>) => void;
  deleteCustomGoal: (id: string) => void;
  addLibraryItem: (input: CreateLibraryItemInput) => void;
  updateLibraryItem: (id: string, patch: LibraryItemPatch) => void;
  deleteLibraryItem: (id: string) => void;
  incrementLibraryUnit: (id: string) => void;
  startTimerFromLibraryItem: (item: MediaLibraryItem) => void;
  addPhraseEntry: (input: CreatePhraseEntryInput) => void;
  updatePhraseEntry: (id: string, patch: PhraseEntryPatch) => void;
  deletePhraseEntry: (id: string) => void;
  cyclePhraseEntryStatus: (id: string) => void;
  markPhraseEntriesExported: (ids: string[]) => void;
  toggleRestWeekday: (weekday: number) => void;
  activateStreakFreeze: (dateKey: string) => { ok: boolean; error?: string };
  addChallenge: (input: CreateChallengeInput) => void;
  deleteChallenge: (id: string) => void;
  saveWeeklyReflection: (input: SaveWeeklyReflectionInput) => void;
  deleteWeeklyReflection: (id: string) => void;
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
  const [refoldCategories, setRefoldCategories] = useState<RefoldCategoryItem[]>(() =>
    sanitizeRefoldCategories(initial.refoldCategories),
  );
  const [mediaTypes, setMediaTypes] = useState<MediaTypeItem[]>(() =>
    sanitizeMediaTypes(initial.mediaTypes),
  );
  const [paceGoals, setPaceGoals] = useState<PaceGoalsConfig>(() =>
    sanitizePaceGoals(initial.paceGoals ?? DEFAULT_PACE_GOALS),
  );
  const [mediaLibrary, setMediaLibrary] = useState<MediaLibraryItem[]>(() =>
    sanitizeMediaLibrary(initial.mediaLibrary),
  );
  const [phrasebook, setPhrasebook] = useState<PhrasebookEntry[]>(() =>
    sanitizePhrasebook(initial.phrasebook),
  );
  const [streakProtection, setStreakProtection] = useState<StreakProtectionConfig>(() =>
    sanitizeStreakProtection(initial.streakProtection ?? DEFAULT_STREAK_PROTECTION),
  );
  const [challenges, setChallenges] = useState<ChallengeSprintItem[]>(() =>
    sanitizeChallenges(initial.challenges),
  );
  const [weeklyReflections, setWeeklyReflections] = useState<WeeklyReflectionEntry[]>(() =>
    sanitizeWeeklyReflections(initial.weeklyReflections),
  );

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
      refoldCategories,
      mediaTypes,
      paceGoals,
      mediaLibrary,
      phrasebook,
      streakProtection,
      challenges,
      weeklyReflections,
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
    refoldCategories,
    mediaTypes,
    paceGoals,
    mediaLibrary,
    phrasebook,
    streakProtection,
    challenges,
    weeklyReflections,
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
      completedMissionsByDate,
      refoldCategories,
      mediaTypes,
      paceGoals,
      mediaLibrary,
      phrasebook,
      streakProtection,
      challenges,
      weeklyReflections,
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
    completedMissionsByDate,
    refoldCategories,
    mediaTypes,
    paceGoals,
    mediaLibrary,
    phrasebook,
    streakProtection,
    challenges,
    weeklyReflections,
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
      setRefoldCategories(sanitizeRefoldCategories(replaced.refoldCategories));
      setMediaTypes(sanitizeMediaTypes(replaced.mediaTypes));
      setPaceGoals(sanitizePaceGoals(replaced.paceGoals));
      setMediaLibrary(sanitizeMediaLibrary(replaced.mediaLibrary));
      setPhrasebook(sanitizePhrasebook(replaced.phrasebook));
      setStreakProtection(sanitizeStreakProtection(replaced.streakProtection));
      setChallenges(sanitizeChallenges(replaced.challenges));
      setWeeklyReflections(sanitizeWeeklyReflections(replaced.weeklyReflections));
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
    refoldCategories,
    mediaTypes,
    paceGoals,
    mediaLibrary,
    phrasebook,
    streakProtection,
    challenges,
    weeklyReflections,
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
    addCategoryItem: (input) => {
      setRefoldCategories((prev) => addRefoldCategory(prev, input));
    },
    updateCategoryItem: (id, patch) => {
      setRefoldCategories((prev) => updateRefoldCategory(prev, id, patch));
    },
    deleteCategoryItem: (id) => {
      const result = deleteRefoldCategory(refoldCategories, id);
      if (result.ok) {
        setRefoldCategories(result.items);
        if (timer.selectedCategory === id) {
          const fallback = result.items.find((item) => item.status === 'active');
          if (fallback) timer.setSelectedCategory(fallback.id);
        }
      }
      return { ok: result.ok, error: result.error };
    },
    toggleCategoryStar: (id) => {
      setRefoldCategories((prev) => toggleCatalogStar(prev, id));
    },
    moveCategoryUp: (id) => {
      setRefoldCategories((prev) => moveCatalogItemUp(prev, id));
    },
    moveCategoryDown: (id) => {
      setRefoldCategories((prev) => moveCatalogItemDown(prev, id));
    },
    addMediaItem: (input) => {
      setMediaTypes((prev) => addMediaType(prev, input));
    },
    updateMediaItem: (id, patch) => {
      setMediaTypes((prev) => updateMediaType(prev, id, patch));
    },
    deleteMediaItem: (id) => {
      const result = deleteMediaType(mediaTypes, id);
      if (result.ok) {
        setMediaTypes(result.items);
        if (timer.selectedMedia === id) {
          const fallback = result.items.find((item) => item.status === 'active');
          if (fallback) timer.setSelectedMedia(fallback.id);
        }
      }
      return { ok: result.ok, error: result.error };
    },
    toggleMediaStar: (id) => {
      setMediaTypes((prev) => toggleCatalogStar(prev, id));
    },
    moveMediaUp: (id) => {
      setMediaTypes((prev) => moveCatalogItemUp(prev, id));
    },
    moveMediaDown: (id) => {
      setMediaTypes((prev) => moveCatalogItemDown(prev, id));
    },
    updateWeeklyMonthlyGoals: (weeklyMinutes, monthlyMinutes) => {
      const safeWeekly = Math.max(30, Math.round(weeklyMinutes));
      const safeMonthly = Math.max(60, Math.round(monthlyMinutes));
      setPaceGoals((prev) => ({
        ...prev,
        weeklyTargetMinutes: safeWeekly,
        monthlyTargetMinutes: safeMonthly,
      }));
    },
    addCustomGoal: (input) => {
      const cleanTitle = input.title.trim();
      if (!cleanTitle || input.targetMinutes <= 0) return;
      const newGoal: CustomGoalItem = {
        id: `goal_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        title: cleanTitle,
        targetMinutes: Math.max(1, Math.round(input.targetMinutes)),
        language: input.language,
        ...(input.deadlineDateKey ? { deadlineDateKey: input.deadlineDateKey } : {}),
        createdAt: new Date().toISOString(),
      };
      setPaceGoals((prev) => ({
        ...prev,
        customGoals: [newGoal, ...prev.customGoals],
      }));
    },
    deleteCustomGoal: (id) => {
      setPaceGoals((prev) => ({
        ...prev,
        customGoals: prev.customGoals.filter((g) => g.id !== id),
      }));
    },
    addLibraryItem: (input) => {
      setMediaLibrary((prev) => createLibraryItem(prev, input));
    },
    updateLibraryItem: (id, patch) => {
      setMediaLibrary((prev) => updateLibraryItemInList(prev, id, patch));
    },
    deleteLibraryItem: (id) => {
      setMediaLibrary((prev) => deleteLibraryItemInList(prev, id));
    },
    incrementLibraryUnit: (id) => {
      setMediaLibrary((prev) => incrementLibraryItemUnit(prev, id));
    },
    startTimerFromLibraryItem: (item) => {
      setSelectedLanguageState(item.language);
      timer.setSelectedCategory(item.category);
      timer.setSelectedMedia(item.media);
      timer.setSessionTitle(item.title);
      if (!timer.isTimerRunning) {
        timer.toggleTimer();
      }
    },
    addPhraseEntry: (input) => {
      setPhrasebook((prev) => createPhraseEntry(prev, input));
    },
    updatePhraseEntry: (id, patch) => {
      setPhrasebook((prev) => updatePhraseEntryInList(prev, id, patch));
    },
    deletePhraseEntry: (id) => {
      setPhrasebook((prev) => deletePhraseEntryInList(prev, id));
    },
    cyclePhraseEntryStatus: (id) => {
      setPhrasebook((prev) => cyclePhraseStatusInList(prev, id));
    },
    markPhraseEntriesExported: (ids) => {
      setPhrasebook((prev) => markPhrasesExportedInList(prev, ids));
    },
    toggleRestWeekday: (weekday) => {
      if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return;
      setStreakProtection((prev) => {
        const exists = prev.restWeekdays.includes(weekday);
        const nextDays = exists
          ? prev.restWeekdays.filter((d) => d !== weekday)
          : prev.restWeekdays.length < 2
            ? [...prev.restWeekdays, weekday].sort((a, b) => a - b)
            : prev.restWeekdays;
        return { ...prev, restWeekdays: nextDays };
      });
    },
    activateStreakFreeze: (dateKey) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
        return { ok: false, error: 'Format tanggal tidak valid.' };
      }
      if (streakProtection.frozenDateKeys.includes(dateKey)) {
        return { ok: false, error: 'Tanggal ini sudah dilindungi Streak Freeze.' };
      }
      const monthPrefix = dateKey.slice(0, 7);
      const usedThisMonth = streakProtection.frozenDateKeys.filter((k) =>
        k.startsWith(monthPrefix),
      ).length;
      if (usedThisMonth >= streakProtection.monthlyFreezeQuota) {
        return { ok: false, error: 'Kuota Streak Freeze bulan ini sudah habis.' };
      }
      setStreakProtection((prev) => ({
        ...prev,
        frozenDateKeys: [...prev.frozenDateKeys, dateKey].sort(),
      }));
      return { ok: true };
    },
    addChallenge: (input) => {
      setChallenges((prev) => createChallengeSprint(prev, input));
    },
    deleteChallenge: (id) => {
      setChallenges((prev) => deleteChallengeSprint(prev, id));
    },
    saveWeeklyReflection: (input) => {
      setWeeklyReflections((prev) => upsertWeeklyReflection(prev, input));
    },
    deleteWeeklyReflection: (id) => {
      setWeeklyReflections((prev) => deleteWeeklyReflectionInList(prev, id));
    },
    getPersistedStateSnapshot,
    importBackupState,
  };
}
