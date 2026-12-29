import type { PersistedState } from '../types/immersion';
import {
  CURRENT_STORAGE_SCHEMA_VERSION,
  createDefaultPersistedState,
  DEFAULT_SETTINGS,
  isValidLanguageCode,
  migratePersistedState,
} from './storageMigration';

const STORAGE_KEY = 'kotolog:state:v1';

export { CURRENT_STORAGE_SCHEMA_VERSION, DEFAULT_SETTINGS, isValidLanguageCode, migratePersistedState };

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

export function loadPersistedState(): PersistedState {
  try {
    const storage = getWebStorage();
    const globalPersistedState =
      typeof lynx !== 'undefined'
        ? (lynx.__globalProps as { persistedState?: string } | undefined)?.persistedState
        : undefined;
    const raw = (storage ? storage.getItem(STORAGE_KEY) : null) || globalPersistedState || memoryBackup;
    if (!raw) return createDefaultPersistedState();

    const parsed: unknown = JSON.parse(raw);
    return migratePersistedState(parsed);
  } catch {
    return createDefaultPersistedState();
  }
}

function persistToNativeStorage(key: string, value: string): void {
  'background only';
  if (typeof NativeModules !== 'undefined') {
    const nav = NativeModules?.KotoLogNavigation as
      | { setStorageItem?: (k: string, v: string) => void }
      | undefined;
    nav?.setStorageItem?.(key, value);
  }
}

export function savePersistedState(state: PersistedState): void {
  try {
    const normalized: PersistedState = {
      ...state,
      schemaVersion: CURRENT_STORAGE_SCHEMA_VERSION,
    };
    const serialized = JSON.stringify(normalized);
    memoryBackup = serialized;
    const storage = getWebStorage();
    if (storage) {
      storage.setItem(STORAGE_KEY, serialized);
    }
    persistToNativeStorage(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage write errors in restricted runtimes
  }
}

export function resetMemoryStorageForTest(): void {
  memoryBackup = null;
}
