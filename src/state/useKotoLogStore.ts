import { useCallback, useEffect, useState } from '@lynx-js/react';

import type { ImmersionMission } from '../features/dashboard/logic/missionsAndShadowing';
import type { CreateLibraryItemInput, LibraryItemPatch } from '../features/library/logic/mediaLibrary';
import type { CreatePhraseEntryInput, PhraseEntryPatch } from '../features/phrasebook/logic/phrasebook';
import type { CreateChallengeInput } from '../features/dashboard/logic/challenges';
import type { SaveWeeklyReflectionInput } from '../features/stats/logic/reflectionTimeline';
import { getInitialActiveLiveTimer } from '../shared/hooks/useAndroidBackHandler';
import { playSystemTimerSound } from '../shared/hooks/useTimerBridge';
import { loadPersistedState } from '../shared/services/storage';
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
import { appStore, useAppStore } from './appStore';
import { timerStore, useTimerStore } from './timerStore';
import type { UpdateLogInput } from './useLogsSlice';

export type { UpdateLogInput };
export { appStore, timerStore, useAppStore, useTimerStore };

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
    patch: Partial<{ title: string; description: string; color: string; status: CatalogItemStatus }>,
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
    patch: Partial<{ title: string; description: string; status: CatalogItemStatus }>,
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

/**
 * Zustand-backed store facade.
 * Keeps full backward compatibility with screens taking `store: KotoLogStore`
 * while letting high-performance components subscribe directly via
 * `useAppStore(selector)` and `useTimerStore(selector)`.
 */
export function useKotoLogStore(): KotoLogStore {
  // Synchronously hydrate once per hook mount so isolated tests always read clean storage.
  useState(() => {
    const initial = loadPersistedState();
    const liveSnapshot = getInitialActiveLiveTimer();
    appStore.getState().hydrateFromPersisted(initial, liveSnapshot?.language ?? null);
    timerStore.getState().hydrateFromSnapshot(liveSnapshot);
    return true;
  });

  const app = useAppStore((s) => s);
  const timer = useTimerStore((s) => s);

  // Drive the 1-second timer ticker solely inside timerStore.
  useEffect(() => {
    if (!timer.isTimerRunning) return;
    const handle = setInterval(() => {
      timerStore.getState().tickTimer(appStore.getState().settings.timerSoundEnabled);
    }, 1000);
    return () => clearInterval(handle);
  }, [timer.isTimerRunning]);

  const getDailyGoalForLanguage = useCallback((language?: LanguageCode) => {
    const s = appStore.getState();
    const targetLang = language ?? s.selectedLanguage;
    return s.dailyGoalsByLanguage[targetLang] ?? s.dailyGoalMinutes;
  }, []);

  const saveTimerSession = useCallback((overrideSeconds?: number): boolean => {
    const t = timerStore.getState();
    const a = appStore.getState();
    const effectiveSeconds =
      typeof overrideSeconds === 'number' && overrideSeconds > 0
        ? Math.max(t.timerSeconds, overrideSeconds)
        : t.timerSeconds;
    const clampedSeconds =
      t.timerMode === 'countdown'
        ? Math.min(effectiveSeconds, t.countdownTargetSeconds)
        : effectiveSeconds;
    if (clampedSeconds <= 0) return false;
    const durationMinutes = Math.max(1, Math.round(clampedSeconds / 60));

    a.addLog(t.selectedCategory, t.selectedMedia, durationMinutes, {
      title: t.sessionTitle,
      activity: t.sessionActivity,
      notes: t.sessionNotes,
      comprehension: t.sessionComprehension,
      source: 'live_timer',
    });
    t.clearSessionMeta();
    t.resetTimer();
    if (a.settings.timerSoundEnabled) {
      playSystemTimerSound('save');
    }
    return true;
  }, []);

  const deleteCategoryItem = useCallback((id: string) => {
    const res = appStore.getState().deleteCategoryItem(id);
    if (res.ok && res.fallbackId && timerStore.getState().selectedCategory === id) {
      timerStore.getState().setSelectedCategory(res.fallbackId);
    }
    return { ok: res.ok, error: res.error };
  }, []);

  const deleteMediaItem = useCallback((id: string) => {
    const res = appStore.getState().deleteMediaItem(id);
    if (res.ok && res.fallbackId && timerStore.getState().selectedMedia === id) {
      timerStore.getState().setSelectedMedia(res.fallbackId);
    }
    return { ok: res.ok, error: res.error };
  }, []);

  const startTimerFromLibraryItem = useCallback((item: MediaLibraryItem) => {
    appStore.getState().setSelectedLanguage(item.language);
    const t = timerStore.getState();
    t.setSelectedCategory(item.category);
    t.setSelectedMedia(item.media);
    t.setSessionTitle(item.title);
    if (!t.isTimerRunning) {
      t.toggleTimer();
    }
  }, []);

  const dailyGoalMinutes =
    app.dailyGoalsByLanguage[app.selectedLanguage] ?? app.dailyGoalMinutes;

  return {
    logs: app.logs,
    dailyGoalMinutes,
    dailyGoalsByLanguage: app.dailyGoalsByLanguage,
    userName: app.userName,
    avatarUri: app.avatarUri,
    equippedTitleId: app.equippedTitleId,
    selectedLanguage: app.selectedLanguage,
    settings: app.settings,
    onboardingCompleted: app.onboardingCompleted,
    authMode: app.authMode,
    completedMissionsByDate: app.completedMissionsByDate,
    refoldCategories: app.refoldCategories,
    mediaTypes: app.mediaTypes,
    paceGoals: app.paceGoals,
    mediaLibrary: app.mediaLibrary,
    phrasebook: app.phrasebook,
    streakProtection: app.streakProtection,
    challenges: app.challenges,
    weeklyReflections: app.weeklyReflections,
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
    setSelectedLanguage: app.setSelectedLanguage,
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
    saveTimerSession,
    syncTimerFromNotification: timer.syncTimerFromNotification,
    startCountdownFromWidget: timer.startCountdownFromWidget,
    startStopwatchFromWidget: timer.startStopwatchFromWidget,
    addLog: app.addLog,
    updateLog: app.updateLog,
    deleteLog: app.deleteLog,
    getDailyGoalForLanguage,
    setDailyGoalMinutes: app.setDailyGoalMinutes,
    setUserName: app.setUserName,
    setAvatarUri: app.setAvatarUri,
    setEquippedTitleId: app.setEquippedTitleId,
    updateSettings: app.updateSettings,
    completeOnboarding: app.completeOnboarding,
    setAuthMode: app.setAuthMode,
    toggleMissionCompleted: app.toggleMissionCompleted,
    completeMissionAndLog: app.completeMissionAndLog,
    addCategoryItem: app.addCategoryItem,
    updateCategoryItem: app.updateCategoryItem,
    deleteCategoryItem,
    toggleCategoryStar: app.toggleCategoryStar,
    moveCategoryUp: app.moveCategoryUp,
    moveCategoryDown: app.moveCategoryDown,
    addMediaItem: app.addMediaItem,
    updateMediaItem: app.updateMediaItem,
    deleteMediaItem,
    toggleMediaStar: app.toggleMediaStar,
    moveMediaUp: app.moveMediaUp,
    moveMediaDown: app.moveMediaDown,
    updateWeeklyMonthlyGoals: app.updateWeeklyMonthlyGoals,
    addCustomGoal: app.addCustomGoal,
    deleteCustomGoal: app.deleteCustomGoal,
    addLibraryItem: app.addLibraryItem,
    updateLibraryItem: app.updateLibraryItem,
    deleteLibraryItem: app.deleteLibraryItem,
    incrementLibraryUnit: app.incrementLibraryUnit,
    startTimerFromLibraryItem,
    addPhraseEntry: app.addPhraseEntry,
    updatePhraseEntry: app.updatePhraseEntry,
    deletePhraseEntry: app.deletePhraseEntry,
    cyclePhraseEntryStatus: app.cyclePhraseEntryStatus,
    markPhraseEntriesExported: app.markPhraseEntriesExported,
    toggleRestWeekday: app.toggleRestWeekday,
    activateStreakFreeze: app.activateStreakFreeze,
    addChallenge: app.addChallenge,
    deleteChallenge: app.deleteChallenge,
    saveWeeklyReflection: app.saveWeeklyReflection,
    deleteWeeklyReflection: app.deleteWeeklyReflection,
    getPersistedStateSnapshot: app.getPersistedStateSnapshot,
    importBackupState: app.importBackupState,
  };
}
