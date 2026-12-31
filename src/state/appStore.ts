import { createStore } from 'zustand/vanilla';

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
} from '../features/catalogs/logic/catalogManager';
import {
  createChallengeSprint,
  type CreateChallengeInput,
  deleteChallengeSprint,
  sanitizeChallenges,
} from '../features/dashboard/logic/challenges';
import {
  createShadowingTake,
  type CreateShadowingTakeInput,
  deleteShadowingTakeInList,
  sanitizeShadowingTakes,
} from '../features/dashboard/logic/shadowingProgress';
import {
  createDailyRoutineItem,
  type CreateDailyRoutineInput,
  deleteDailyRoutineItem,
  sanitizeCompletedRoutinesByDate,
  sanitizeDailyRoutines,
  toggleRoutineAutoLogInList,
  toggleRoutineCompletedInMap,
} from '../features/dashboard/logic/routinePlanner';
import type { ImmersionMission } from '../features/dashboard/logic/missionsAndShadowing';
import {
  createLibraryItem,
  type CreateLibraryItemInput,
  deleteLibraryItemInList,
  incrementLibraryItemUnit,
  type LibraryItemPatch,
  sanitizeMediaLibrary,
  updateLibraryItemInList,
} from '../features/library/logic/mediaLibrary';
import {
  createPhraseEntry,
  type CreatePhraseEntryInput,
  cyclePhraseStatusInList,
  deletePhraseEntryInList,
  markPhrasesExportedInList,
  type PhraseEntryPatch,
  sanitizePhrasebook,
  updatePhraseEntryInList,
} from '../features/phrasebook/logic/phrasebook';
import { mergePersistedStates, replacePersistedState } from '../features/profile/logic/backup';
import { captureSnapshot } from '../features/profile/logic/snapshotBackup';
import { DEFAULT_PACE_GOALS, sanitizePaceGoals } from '../features/stats/logic/pacePredictor';
import {
  deleteWeeklyReflectionInList,
  sanitizeWeeklyReflections,
  type SaveWeeklyReflectionInput,
  upsertWeeklyReflection,
} from '../features/stats/logic/reflectionTimeline';
import { LANGUAGE_MAP } from '../shared/constants/immersion';
import { setActiveLocale } from '../shared/locales';
import { trackDatadogAction } from '../shared/services/datadogRum';
import {
  CURRENT_STORAGE_SCHEMA_VERSION,
  savePersistedState,
} from '../shared/services/storage';
import {
  createDefaultPersistedState,
  DEFAULT_STREAK_PROTECTION,
  sanitizeStreakProtection,
} from '../shared/services/storageMigration';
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
  WeeklyReflectionEntry,
} from '../shared/types/immersion';
import { useStoreSelector } from './createLynxStore';
import { timerStore } from './timerStore';
import { applyLogUpdate, createImmersionLogEntry, type UpdateLogInput } from './logHelpers';

export interface AppDataState {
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
}

export interface AppStoreState extends AppDataState {
  hydrateFromPersisted: (initial: PersistedState, languageOverride?: LanguageCode | null) => void;
  addLog: (
    category: ImmersionCategory,
    media: MediaType,
    durationMinutes: number,
    meta?: SessionMetaInput,
  ) => void;
  mergeNativeLogs: (incomingLogs: ImmersionLog[]) => number;
  updateLog: (id: string, patch: UpdateLogInput) => void;
  deleteLog: (id: string) => void;
  setSelectedLanguage: (language: LanguageCode) => void;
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
  deleteCategoryItem: (id: string) => {
    ok: boolean;
    error?: string;
    fallbackId?: ImmersionCategory;
  };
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
  deleteMediaItem: (id: string) => {
    ok: boolean;
    error?: string;
    fallbackId?: MediaType;
  };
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

function toAppDataState(initial: PersistedState, languageOverride?: LanguageCode | null): AppDataState {
  const selectedLanguage: LanguageCode =
    languageOverride && Object.prototype.hasOwnProperty.call(LANGUAGE_MAP, languageOverride)
      ? languageOverride
      : initial.selectedLanguage;
  return {
    logs: initial.logs,
    dailyGoalMinutes: initial.dailyGoalMinutes,
    dailyGoalsByLanguage: initial.dailyGoalsByLanguage ?? {},
    userName: initial.userName,
    avatarUri: initial.avatarUri ?? null,
    equippedTitleId: initial.equippedTitleId,
    selectedLanguage,
    settings: initial.settings,
    onboardingCompleted: initial.onboardingCompleted,
    authMode: initial.authMode ?? (initial.onboardingCompleted ? 'offline' : 'unselected'),
    completedMissionsByDate: initial.completedMissionsByDate ?? {},
    refoldCategories: sanitizeRefoldCategories(initial.refoldCategories),
    mediaTypes: sanitizeMediaTypes(initial.mediaTypes),
    paceGoals: sanitizePaceGoals(initial.paceGoals ?? DEFAULT_PACE_GOALS),
    mediaLibrary: sanitizeMediaLibrary(initial.mediaLibrary),
    phrasebook: sanitizePhrasebook(initial.phrasebook),
    streakProtection: sanitizeStreakProtection(initial.streakProtection ?? DEFAULT_STREAK_PROTECTION),
    challenges: sanitizeChallenges(initial.challenges),
    weeklyReflections: sanitizeWeeklyReflections(initial.weeklyReflections),
    dailyRoutines: sanitizeDailyRoutines(initial.dailyRoutines),
    completedRoutinesByDate: sanitizeCompletedRoutinesByDate(initial.completedRoutinesByDate),
    shadowingTakes: sanitizeShadowingTakes(initial.shadowingTakes),
  };
}

function toPersistedSnapshot(state: AppDataState): PersistedState {
  return {
    schemaVersion: CURRENT_STORAGE_SCHEMA_VERSION,
    logs: state.logs,
    dailyGoalMinutes: state.dailyGoalMinutes,
    dailyGoalsByLanguage: state.dailyGoalsByLanguage,
    userName: state.userName,
    avatarUri: state.avatarUri,
    equippedTitleId: state.equippedTitleId,
    selectedLanguage: state.selectedLanguage,
    settings: state.settings,
    onboardingCompleted: state.onboardingCompleted,
    authMode: state.authMode,
    completedMissionsByDate: state.completedMissionsByDate,
    refoldCategories: state.refoldCategories,
    mediaTypes: state.mediaTypes,
    paceGoals: state.paceGoals,
    mediaLibrary: state.mediaLibrary,
    phrasebook: state.phrasebook,
    streakProtection: state.streakProtection,
    challenges: state.challenges,
    weeklyReflections: state.weeklyReflections,
    dailyRoutines: state.dailyRoutines,
    completedRoutinesByDate: state.completedRoutinesByDate,
    shadowingTakes: state.shadowingTakes,
  };
}

let isHydrating = false;

export const appStore = createStore<AppStoreState>()((set, get) => ({
  ...toAppDataState(createDefaultPersistedState()),

  hydrateFromPersisted: (initial, languageOverride) => {
    isHydrating = true;
    try {
      const next = toAppDataState(initial, languageOverride);
      setActiveLocale(next.settings.uiLocale ?? 'id');
      set(next);
    } finally {
      isHydrating = false;
    }
  },

  addLog: (category, media, durationMinutes, meta) => {
    const s = get();
    const t = timerStore.getState();
    const entry = createImmersionLogEntry({
      id: meta?.id,
      category,
      media,
      durationMinutes,
      endOfDayHour: s.settings.endOfDayHour,
      language: meta?.language ?? s.selectedLanguage,
      title: meta?.title !== undefined ? meta.title : t.sessionTitle,
      activity: meta?.activity !== undefined ? meta.activity : t.sessionActivity,
      notes: meta?.notes !== undefined ? meta.notes : t.sessionNotes,
      source: meta?.source,
      comprehension:
        meta?.comprehension !== undefined ? meta.comprehension : t.sessionComprehension,
      readingAmount:
        meta?.readingAmount !== undefined ? meta.readingAmount : t.sessionReadingAmount,
      readingUnit:
        meta?.readingUnit !== undefined ? meta.readingUnit : t.sessionReadingUnit,
    });
    set({ logs: [entry, ...s.logs] });
    t.clearSessionMeta();
    trackDatadogAction('immersion_save');
  },

  mergeNativeLogs: (incomingLogs) => {
    if (!Array.isArray(incomingLogs) || incomingLogs.length === 0) return 0;
    const currentLogs = get().logs;
    const existingIds = new Set(currentLogs.map((l) => l.id));
    const uniqueNew = incomingLogs.filter((l) => l && l.id && !existingIds.has(l.id));
    if (uniqueNew.length === 0) return 0;
    set({ logs: [...uniqueNew, ...currentLogs] });
    return uniqueNew.length;
  },

  updateLog: (id, patch) => {
    set((s) => ({
      logs: s.logs.map((item) => (item.id === id ? applyLogUpdate(item, patch) : item)),
    }));
  },

  deleteLog: (id) => {
    set((s) => ({ logs: s.logs.filter((item) => item.id !== id) }));
  },

  setSelectedLanguage: (language) => {
    if (get().selectedLanguage === language) return;
    set({ selectedLanguage: language });
    trackDatadogAction('language_change');
  },

  setDailyGoalMinutes: (minutes, language) => {
    const safeMinutes = Math.round(minutes);
    if (safeMinutes <= 0) return;
    set((s) => {
      const targetLang = language ?? s.selectedLanguage;
      return {
        dailyGoalsByLanguage: { ...s.dailyGoalsByLanguage, [targetLang]: safeMinutes },
        dailyGoalMinutes: language ? s.dailyGoalMinutes : safeMinutes,
      };
    });
  },

  setUserName: (name) => {
    const trimmed = name.trim().slice(0, 10);
    if (trimmed.length > 0) set({ userName: trimmed });
  },

  setAvatarUri: (uri) => {
    set({
      avatarUri: uri && uri.startsWith('data:image/') && uri.length <= 250000 ? uri : null,
    });
  },

  setEquippedTitleId: (equippedTitleId) => set({ equippedTitleId }),

  updateSettings: (patch) => {
    if (patch.uiLocale) {
      setActiveLocale(patch.uiLocale);
    }
    set((s) => ({ settings: { ...s.settings, ...patch } }));
  },

  completeOnboarding: () => {
    if (get().onboardingCompleted) return;
    set({ onboardingCompleted: true });
    trackDatadogAction('onboarding_complete');
  },

  setAuthMode: (authMode) => set({ authMode }),

  toggleMissionCompleted: (dateKey, missionId) => {
    set((s) => {
      const list = s.completedMissionsByDate[dateKey] ?? [];
      const nextList = list.includes(missionId)
        ? list.filter((id) => id !== missionId)
        : [...list, missionId];
      return {
        completedMissionsByDate: { ...s.completedMissionsByDate, [dateKey]: nextList },
      };
    });
  },

  completeMissionAndLog: (dateKey, mission) => {
    const s = get();
    const list = s.completedMissionsByDate[dateKey] ?? [];
    if (!list.includes(mission.id)) {
      set({
        completedMissionsByDate: {
          ...s.completedMissionsByDate,
          [dateKey]: [...list, mission.id],
        },
      });
    }
    get().addLog(mission.category, mission.media, mission.durationMinutes, {
      title: mission.title,
      activity: 'Misi Dunia Nyata',
      source: 'quick_log',
    });
  },

  addCategoryItem: (input) => {
    set((s) => ({ refoldCategories: addRefoldCategory(s.refoldCategories, input) }));
  },
  updateCategoryItem: (id, patch) => {
    set((s) => ({ refoldCategories: updateRefoldCategory(s.refoldCategories, id, patch) }));
  },
  deleteCategoryItem: (id) => {
    const result = deleteRefoldCategory(get().refoldCategories, id);
    if (result.ok) {
      set({ refoldCategories: result.items });
      const fallback = result.items.find((item) => item.status === 'active');
      return { ok: true, fallbackId: fallback?.id };
    }
    return { ok: false, error: result.error };
  },
  toggleCategoryStar: (id) => {
    set((s) => ({ refoldCategories: toggleCatalogStar(s.refoldCategories, id) }));
  },
  moveCategoryUp: (id) => {
    set((s) => ({ refoldCategories: moveCatalogItemUp(s.refoldCategories, id) }));
  },
  moveCategoryDown: (id) => {
    set((s) => ({ refoldCategories: moveCatalogItemDown(s.refoldCategories, id) }));
  },

  addMediaItem: (input) => {
    set((s) => ({ mediaTypes: addMediaType(s.mediaTypes, input) }));
  },
  updateMediaItem: (id, patch) => {
    set((s) => ({ mediaTypes: updateMediaType(s.mediaTypes, id, patch) }));
  },
  deleteMediaItem: (id) => {
    const result = deleteMediaType(get().mediaTypes, id);
    if (result.ok) {
      set({ mediaTypes: result.items });
      const fallback = result.items.find((item) => item.status === 'active');
      return { ok: true, fallbackId: fallback?.id };
    }
    return { ok: false, error: result.error };
  },
  toggleMediaStar: (id) => {
    set((s) => ({ mediaTypes: toggleCatalogStar(s.mediaTypes, id) }));
  },
  moveMediaUp: (id) => {
    set((s) => ({ mediaTypes: moveCatalogItemUp(s.mediaTypes, id) }));
  },
  moveMediaDown: (id) => {
    set((s) => ({ mediaTypes: moveCatalogItemDown(s.mediaTypes, id) }));
  },

  updateWeeklyMonthlyGoals: (weeklyMinutes, monthlyMinutes) => {
    set((s) => ({
      paceGoals: {
        ...s.paceGoals,
        weeklyTargetMinutes: Math.max(30, Math.round(weeklyMinutes)),
        monthlyTargetMinutes: Math.max(60, Math.round(monthlyMinutes)),
      },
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
    set((s) => ({
      paceGoals: { ...s.paceGoals, customGoals: [newGoal, ...s.paceGoals.customGoals] },
    }));
  },
  deleteCustomGoal: (id) => {
    set((s) => ({
      paceGoals: { ...s.paceGoals, customGoals: s.paceGoals.customGoals.filter((g) => g.id !== id) },
    }));
  },

  addLibraryItem: (input) => {
    set((s) => ({ mediaLibrary: createLibraryItem(s.mediaLibrary, input) }));
  },
  updateLibraryItem: (id, patch) => {
    set((s) => ({ mediaLibrary: updateLibraryItemInList(s.mediaLibrary, id, patch) }));
  },
  deleteLibraryItem: (id) => {
    set((s) => ({ mediaLibrary: deleteLibraryItemInList(s.mediaLibrary, id) }));
  },
  incrementLibraryUnit: (id) => {
    set((s) => ({ mediaLibrary: incrementLibraryItemUnit(s.mediaLibrary, id) }));
  },

  addPhraseEntry: (input) => {
    set((s) => ({ phrasebook: createPhraseEntry(s.phrasebook, input) }));
  },
  updatePhraseEntry: (id, patch) => {
    set((s) => ({ phrasebook: updatePhraseEntryInList(s.phrasebook, id, patch) }));
  },
  deletePhraseEntry: (id) => {
    set((s) => ({ phrasebook: deletePhraseEntryInList(s.phrasebook, id) }));
  },
  cyclePhraseEntryStatus: (id) => {
    set((s) => ({ phrasebook: cyclePhraseStatusInList(s.phrasebook, id) }));
  },
  markPhraseEntriesExported: (ids) => {
    set((s) => ({ phrasebook: markPhrasesExportedInList(s.phrasebook, ids) }));
  },

  toggleRestWeekday: (weekday) => {
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return;
    set((s) => {
      const exists = s.streakProtection.restWeekdays.includes(weekday);
      const nextDays = exists
        ? s.streakProtection.restWeekdays.filter((d) => d !== weekday)
        : s.streakProtection.restWeekdays.length < 2
          ? [...s.streakProtection.restWeekdays, weekday].sort((a, b) => a - b)
          : s.streakProtection.restWeekdays;
      return { streakProtection: { ...s.streakProtection, restWeekdays: nextDays } };
    });
  },
  activateStreakFreeze: (dateKey) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      return { ok: false, error: 'Format tanggal tidak valid.' };
    }
    const prev = get().streakProtection;
    if (prev.frozenDateKeys.includes(dateKey)) {
      return { ok: false, error: 'Tanggal ini sudah dilindungi Streak Freeze.' };
    }
    const monthPrefix = dateKey.slice(0, 7);
    const usedThisMonth = prev.frozenDateKeys.filter((k) => k.startsWith(monthPrefix)).length;
    if (usedThisMonth >= prev.monthlyFreezeQuota) {
      return { ok: false, error: 'Kuota Streak Freeze bulan ini sudah habis.' };
    }
    set({
      streakProtection: {
        ...prev,
        frozenDateKeys: [...prev.frozenDateKeys, dateKey].sort(),
      },
    });
    return { ok: true };
  },

  addChallenge: (input) => {
    set((s) => ({ challenges: createChallengeSprint(s.challenges, input) }));
  },
  deleteChallenge: (id) => {
    set((s) => ({ challenges: deleteChallengeSprint(s.challenges, id) }));
  },

  saveWeeklyReflection: (input) => {
    set((s) => ({ weeklyReflections: upsertWeeklyReflection(s.weeklyReflections, input) }));
  },
  deleteWeeklyReflection: (id) => {
    set((s) => ({ weeklyReflections: deleteWeeklyReflectionInList(s.weeklyReflections, id) }));
  },
  addDailyRoutine: (input) => {
    if (!input.title.trim()) return;
    set((s) => ({ dailyRoutines: [...s.dailyRoutines, createDailyRoutineItem(input)] }));
  },
  deleteDailyRoutine: (id) => {
    set((s) => ({ dailyRoutines: deleteDailyRoutineItem(s.dailyRoutines, id) }));
  },
  toggleDailyRoutineAutoLog: (dateKey, routineId) => {
    const s = get();
    const isChecked = (s.completedRoutinesByDate[dateKey] ?? []).includes(routineId);
    if (isChecked) return; // Locked while routine is checked
    set({ dailyRoutines: toggleRoutineAutoLogInList(s.dailyRoutines, routineId) });
  },
  toggleDailyRoutineCompleted: (dateKey, routineId) => {
    const s = get();
    const alreadyDone = (s.completedRoutinesByDate[dateKey] ?? []).includes(routineId);
    const nextMap = toggleRoutineCompletedInMap(
      s.completedRoutinesByDate,
      dateKey,
      routineId,
    );
    const deterministicId = `rtnlog-${dateKey}-${routineId}`;

    if (alreadyDone) {
      // Unchecking removes the linked routine log from History
      set({
        completedRoutinesByDate: nextMap,
        logs: s.logs.filter((l) => l.id !== deterministicId),
      });
      return;
    }

    set({ completedRoutinesByDate: nextMap });
    const routine = s.dailyRoutines.find((r) => r.id === routineId);
    if (!routine || routine.autoLog === false) return;
    if (!get().logs.some((l) => l.id === deterministicId)) {
      const targetLang = routine.language === 'all' ? s.selectedLanguage : routine.language;
      get().addLog(routine.category, routine.media, routine.durationMinutes, {
        id: deterministicId,
        title: routine.title,
        language: targetLang,
        source: 'quick_log',
      });
    }
  },
  completeRoutineAndLog: (dateKey, routine) => {
    const s = get();
    const alreadyDone = (s.completedRoutinesByDate[dateKey] ?? []).includes(routine.id);
    if (!alreadyDone) {
      s.toggleDailyRoutineCompleted(dateKey, routine.id);
      return;
    }
    const deterministicId = `rtnlog-${dateKey}-${routine.id}`;
    if (!s.logs.some((l) => l.id === deterministicId)) {
      const targetLang = routine.language === 'all' ? s.selectedLanguage : routine.language;
      s.addLog(routine.category, routine.media, routine.durationMinutes, {
        id: deterministicId,
        title: routine.title,
        language: targetLang,
        source: 'quick_log',
      });
    }
  },
  addShadowingTake: (input) => {
    const created = createShadowingTake(input);
    set((s) => ({ shadowingTakes: [created, ...s.shadowingTakes] }));
    return created;
  },
  deleteShadowingTake: (id) => {
    set((s) => ({ shadowingTakes: deleteShadowingTakeInList(s.shadowingTakes, id) }));
  },

  getPersistedStateSnapshot: () => toPersistedSnapshot(get()),

  importBackupState: (incoming, mode) => {
    const current = toPersistedSnapshot(get());
    if (current.logs.length > 0) {
      captureSnapshot(current, 'pre_import');
    }
    if (mode === 'merge') {
      const merged = mergePersistedStates(current, incoming);
      set({
        logs: merged.state.logs,
        dailyGoalsByLanguage: merged.state.dailyGoalsByLanguage ?? {},
        onboardingCompleted: true,
      });
      savePersistedState(merged.state);
      return {
        addedLogs: merged.addedLogs,
        skippedDuplicates: merged.skippedDuplicates,
        totalLogs: merged.state.logs.length,
      };
    }

    const replaced = replacePersistedState(current, incoming);
    set(toAppDataState({ ...replaced, onboardingCompleted: true }));
    savePersistedState({ ...replaced, onboardingCompleted: true });
    return {
      addedLogs: replaced.logs.length,
      skippedDuplicates: 0,
      totalLogs: replaced.logs.length,
    };
  },
}));

// Auto-persist persisted slices whenever appStore changes outside hydration.
appStore.subscribe(() => {
  if (isHydrating) return;
  savePersistedState(toPersistedSnapshot(appStore.getState()));
});

export function useAppStore<T>(
  selector: (state: AppStoreState) => T,
  isEqual?: (a: T, b: T) => boolean,
): T {
  return useStoreSelector(appStore, selector, isEqual);
}
