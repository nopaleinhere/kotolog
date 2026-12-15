import {
  DEFAULT_DAILY_GOAL_MINUTES,
  DEFAULT_LANGUAGE,
  LANGUAGE_MAP,
} from '../constants/immersion';
import type {
  AppSettings,
  AppTheme,
  DailyGoalByLanguage,
  LanguageCode,
  NotificationPermissionState,
  PersistedState,
} from '../types/immersion';

const STORAGE_KEY = 'kotolog:state:v1';
const DEFAULT_USER_NAME = 'Naufal';
const DEFAULT_EQUIPPED_TITLE_ID = 'starter_wanderer';

export const DEFAULT_SETTINGS: AppSettings = {
  notificationPermission: 'denied',
  dailyReminderEnabled: true,
  notificationTime: '20:00',
  theme: 'dark',
  endOfDayHour: 4,
};

const VALID_THEMES: readonly AppTheme[] = ['dark', 'midnight', 'light'];

interface SimpleStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

let memoryBackup: string | null = null;

function getWebStorage(): SimpleStorage | null {
  try {
    const candidate = (globalThis as unknown as { localStorage?: SimpleStorage }).localStorage;
    if (candidate && typeof candidate.getItem === 'function' && typeof candidate.setItem === 'function') {
      return candidate;
    }
  } catch {
    // Ignore restricted environments
  }
  return null;
}

export function isValidLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LANGUAGE_MAP, value);
}

export function loadPersistedState(): PersistedState {
  const fallback: PersistedState = {
    logs: [],
    dailyGoalMinutes: DEFAULT_DAILY_GOAL_MINUTES,
    dailyGoalsByLanguage: {},
    userName: DEFAULT_USER_NAME,
    equippedTitleId: DEFAULT_EQUIPPED_TITLE_ID,
    selectedLanguage: DEFAULT_LANGUAGE,
    settings: { ...DEFAULT_SETTINGS },
    onboardingCompleted: false,
  };

  try {
    const storage = getWebStorage();
    const globalPersistedState =
      typeof lynx !== 'undefined'
        ? (lynx.__globalProps as { persistedState?: string } | undefined)?.persistedState
        : undefined;
    const raw = (storage ? storage.getItem(STORAGE_KEY) : null) || globalPersistedState || memoryBackup;
    if (!raw) return fallback;

    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const logs = Array.isArray(parsed.logs) ? parsed.logs : [];
    const dailyGoalMinutes =
      typeof parsed.dailyGoalMinutes === 'number' && parsed.dailyGoalMinutes > 0
        ? parsed.dailyGoalMinutes
        : DEFAULT_DAILY_GOAL_MINUTES;
    const dailyGoalsByLanguage: DailyGoalByLanguage = {};
    if (parsed.dailyGoalsByLanguage && typeof parsed.dailyGoalsByLanguage === 'object') {
      for (const [key, val] of Object.entries(parsed.dailyGoalsByLanguage)) {
        if (isValidLanguageCode(key) && typeof val === 'number' && val > 0) {
          dailyGoalsByLanguage[key] = Math.round(val);
        }
      }
    }
    const userName =
      typeof parsed.userName === 'string' && parsed.userName.trim().length > 0
        ? parsed.userName.trim()
        : DEFAULT_USER_NAME;
    const equippedTitleId =
      typeof parsed.equippedTitleId === 'string' && parsed.equippedTitleId.length > 0
        ? parsed.equippedTitleId
        : DEFAULT_EQUIPPED_TITLE_ID;
    const selectedLanguage: LanguageCode = isValidLanguageCode(parsed.selectedLanguage)
      ? parsed.selectedLanguage
      : DEFAULT_LANGUAGE;
    const onboardingCompleted =
      typeof parsed.onboardingCompleted === 'boolean'
        ? parsed.onboardingCompleted
        : logs.length > 0;

    const rawSettings = (parsed.settings ?? {}) as Partial<AppSettings> & {
      notificationsEnabled?: boolean;
    };
    const permission: NotificationPermissionState =
      rawSettings.notificationPermission === 'granted' ||
      rawSettings.notificationPermission === 'denied'
        ? rawSettings.notificationPermission
        : rawSettings.notificationsEnabled === true
          ? 'granted'
          : DEFAULT_SETTINGS.notificationPermission;

    const settings: AppSettings = {
      notificationPermission: permission,
      dailyReminderEnabled:
        typeof rawSettings.dailyReminderEnabled === 'boolean'
          ? rawSettings.dailyReminderEnabled
          : DEFAULT_SETTINGS.dailyReminderEnabled,
      notificationTime:
        typeof rawSettings.notificationTime === 'string' && rawSettings.notificationTime.length > 0
          ? rawSettings.notificationTime
          : DEFAULT_SETTINGS.notificationTime,
      theme: VALID_THEMES.includes(rawSettings.theme as AppTheme)
        ? (rawSettings.theme as AppTheme)
        : DEFAULT_SETTINGS.theme,
      endOfDayHour:
        typeof rawSettings.endOfDayHour === 'number' &&
        rawSettings.endOfDayHour >= 0 &&
        rawSettings.endOfDayHour <= 12
          ? rawSettings.endOfDayHour
          : DEFAULT_SETTINGS.endOfDayHour,
    };

    return {
      logs,
      dailyGoalMinutes,
      dailyGoalsByLanguage,
      userName,
      equippedTitleId,
      selectedLanguage,
      settings,
      onboardingCompleted,
    };
  } catch {
    return fallback;
  }
}

export function savePersistedState(state: PersistedState): void {
  try {
    const serialized = JSON.stringify(state);
    memoryBackup = serialized;
    const storage = getWebStorage();
    if (storage) {
      storage.setItem(STORAGE_KEY, serialized);
    }
    if (typeof NativeModules !== 'undefined') {
      (
        NativeModules as {
          KotoLogNavigation?: { setStorageItem?: (key: string, value: string) => void };
        }
      ).KotoLogNavigation?.setStorageItem?.(STORAGE_KEY, serialized);
    }
  } catch {
    // Keep app running even if persistence is unavailable
  }
}

export function resetMemoryStorageForTest(): void {
  memoryBackup = null;
}
