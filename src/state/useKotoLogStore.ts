import { useCallback, useEffect, useMemo, useState } from '@lynx-js/react';

import type { ImmersionMission } from '../features/dashboard/logic/missionsAndShadowing';
import type { CreateLibraryItemInput, LibraryItemPatch } from '../features/library/logic/mediaLibrary';
import type { CreatePhraseEntryInput, PhraseEntryPatch } from '../features/phrasebook/logic/phrasebook';
import type { CreateChallengeInput } from '../features/dashboard/logic/challenges';
import type { CreateDailyRoutineInput } from '../features/dashboard/logic/routinePlanner';
import type { CreateShadowingTakeInput } from '../features/dashboard/logic/shadowingProgress';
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
  DailyRoutineItem,
  ImmersionCategory,
  ImmersionLog,
  LanguageCode,
  MediaLibraryItem,
  MediaType,
  MediaTypeItem,
  PaceGoalsConfig,
  PersistedState,
  PhrasebookEntry,
  ReadingUnit,
  RefoldCategoryItem,
  SessionMetaInput,
  ShadowingTakeItem,
  StreakProtectionConfig,
  TimerMode,
  WeeklyReflectionEntry,
} from '../shared/types/immersion';
import { appStore, useAppStore } from './appStore';
import { timerStore, useTimerStore } from './timerStore';
import type { UpdateLogInput } from './logHelpers';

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
  dailyRoutines: DailyRoutineItem[];
  completedRoutinesByDate: Record<string, string[]>;
  shadowingTakes: ShadowingTakeItem[];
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
  setSelectedLanguage: (language: LanguageCode) => void;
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
  addDailyRoutine: (input: CreateDailyRoutineInput) => void;
  deleteDailyRoutine: (id: string) => void;
  toggleDailyRoutineAutoLog: (dateKey: string, routineId: string) => void;
  toggleDailyRoutineCompleted: (dateKey: string, routineId: string) => void;
  completeRoutineAndLog: (dateKey: string, routine: DailyRoutineItem) => void;
  addShadowingTake: (input: CreateShadowingTakeInput) => ShadowingTakeItem;
  deleteShadowingTake: (id: string) => void;
  getPersistedStateSnapshot: () => PersistedState;
  importBackupState: (
    incoming: PersistedState,
    mode: 'merge' | 'replace',
  ) => { addedLogs: number; skippedDuplicates: number; totalLogs: number };
}

/**
 * Internal builder for the Zustand-backed store facade.
 * When `subscribeToTimerTicks` is false (used by `useAppFacade` in `App.tsx`),
 * 1-second timer ticks do NOT re-render the root App or non-timer screens.
 * Timer-displaying views (`TrackScreen`, `FocusModeOverlay`) subscribe directly
 * to `useTimerStore` for live 1Hz digit updates.
 */
function useStoreFacadeInternal(subscribeToTimerTicks: boolean): KotoLogStore {
  // Synchronously hydrate once per hook mount so isolated tests always read clean storage.
  useState(() => {
    const initial = loadPersistedState();
    const liveSnapshot = getInitialActiveLiveTimer();
    appStore.getState().hydrateFromPersisted(initial, liveSnapshot?.language ?? null);
    timerStore.getState().hydrateFromSnapshot(liveSnapshot);
    return true;
  });

  const app = useAppStore((s) => s);

  const isTimerRunning = useTimerStore((s) => s.isTimerRunning);
  const hasTimerElapsed = useTimerStore((s) => s.timerSeconds > 0);
  const selectedCategory = useTimerStore((s) => s.selectedCategory);
  const selectedMedia = useTimerStore((s) => s.selectedMedia);
  const sessionTitle = useTimerStore((s) => s.sessionTitle);
  const sessionActivity = useTimerStore((s) => s.sessionActivity);
  const sessionNotes = useTimerStore((s) => s.sessionNotes);
  const sessionComprehension = useTimerStore((s) => s.sessionComprehension);
  const sessionReadingAmount = useTimerStore((s) => s.sessionReadingAmount);
  const sessionReadingUnit = useTimerStore((s) => s.sessionReadingUnit);
  const timerMode = useTimerStore((s) => s.timerMode);
  const countdownTargetSeconds = useTimerStore((s) => s.countdownTargetSeconds);
  const countdownCompleted = useTimerStore((s) => s.countdownCompleted);
  const reactiveTimerSeconds = useTimerStore((s) => (subscribeToTimerTicks ? s.timerSeconds : 0));
  const reactiveCountdownRemaining = useTimerStore((s) =>
    subscribeToTimerTicks ? s.countdownRemainingSeconds : 0,
  );

  // Drive the 1-second timer ticker solely inside timerStore.
  useEffect(() => {
    if (!isTimerRunning) return;
    const handle = setInterval(() => {
      timerStore.getState().tickTimer(appStore.getState().settings.timerSoundEnabled);
    }, 1000);
    return () => clearInterval(handle);
  }, [isTimerRunning]);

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
      readingAmount: t.sessionReadingAmount,
      readingUnit: t.sessionReadingUnit,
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

  const timerActions = timerStore.getState();
  const timerSeconds = subscribeToTimerTicks
    ? reactiveTimerSeconds
    : hasTimerElapsed
      ? timerActions.timerSeconds
      : 0;
  const countdownRemainingSeconds = subscribeToTimerTicks
    ? reactiveCountdownRemaining
    : timerActions.countdownRemainingSeconds;

  return useMemo(
    () => ({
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
      dailyRoutines: app.dailyRoutines,
      completedRoutinesByDate: app.completedRoutinesByDate,
      shadowingTakes: app.shadowingTakes,
      selectedCategory,
      selectedMedia,
      sessionTitle,
      sessionActivity,
      sessionNotes,
      sessionComprehension,
      sessionReadingAmount,
      sessionReadingUnit,
      timerMode,
      timerSeconds,
      countdownTargetSeconds,
      countdownRemainingSeconds,
      countdownCompleted,
      isTimerRunning,
      setSelectedLanguage: app.setSelectedLanguage,
      setSelectedCategory: timerActions.setSelectedCategory,
      setSelectedMedia: timerActions.setSelectedMedia,
      setSessionTitle: timerActions.setSessionTitle,
      setSessionActivity: timerActions.setSessionActivity,
      setSessionNotes: timerActions.setSessionNotes,
      setSessionComprehension: timerActions.setSessionComprehension,
      setSessionReadingAmount: timerActions.setSessionReadingAmount,
      setSessionReadingUnit: timerActions.setSessionReadingUnit,
      clearSessionMeta: timerActions.clearSessionMeta,
      setTimerMode: timerActions.setTimerMode,
      setCountdownMinutes: timerActions.setCountdownMinutes,
      incrementCountdownMinutes: timerActions.incrementCountdownMinutes,
      toggleTimer: timerActions.toggleTimer,
      resetTimer: timerActions.resetTimer,
      saveTimerSession,
      syncTimerFromNotification: timerActions.syncTimerFromNotification,
      startCountdownFromWidget: timerActions.startCountdownFromWidget,
      startStopwatchFromWidget: timerActions.startStopwatchFromWidget,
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
      addDailyRoutine: app.addDailyRoutine,
      deleteDailyRoutine: app.deleteDailyRoutine,
      toggleDailyRoutineAutoLog: app.toggleDailyRoutineAutoLog,
      toggleDailyRoutineCompleted: app.toggleDailyRoutineCompleted,
      completeRoutineAndLog: app.completeRoutineAndLog,
      addShadowingTake: app.addShadowingTake,
      deleteShadowingTake: app.deleteShadowingTake,
      getPersistedStateSnapshot: app.getPersistedStateSnapshot,
      importBackupState: app.importBackupState,
    }),
    [
      app,
      dailyGoalMinutes,
      selectedCategory,
      selectedMedia,
      sessionTitle,
      sessionActivity,
      sessionNotes,
      sessionComprehension,
      sessionReadingAmount,
      sessionReadingUnit,
      timerMode,
      timerSeconds,
      countdownTargetSeconds,
      countdownRemainingSeconds,
      countdownCompleted,
      isTimerRunning,
      timerActions,
      saveTimerSession,
      getDailyGoalForLanguage,
      deleteCategoryItem,
      deleteMediaItem,
      startTimerFromLibraryItem,
    ],
  );
}

/**
 * Full Zustand-backed store facade (subscribes to timer ticks).
 */
export function useKotoLogStore(): KotoLogStore {
  return useStoreFacadeInternal(true);
}

/**
 * Performance-optimized facade for `App.tsx`:
 * Isolates 1-second timer ticks from the root component tree so only
 * `TrackScreen` and `FocusModeOverlay` re-render on each tick.
 */
export function useAppFacade(): KotoLogStore {
  return useStoreFacadeInternal(false);
}
