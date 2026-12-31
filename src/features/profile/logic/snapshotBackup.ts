import type { PersistedState } from '../../../shared/types/immersion';

export const SNAPSHOT_STORAGE_KEY = 'kotolog:snapshots:v1';
export const MAX_SNAPSHOTS = 5;

export type BackupSnapshotReason = 'auto' | 'manual' | 'pre_import';

export interface BackupSnapshotItem {
  id: string;
  createdAt: string;
  reason: BackupSnapshotReason;
  logCount: number;
  phraseCount: number;
  totalMinutes: number;
  state: PersistedState;
}

interface SimpleStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

let memorySnapshots: string | null = null;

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

function persistSnapshotsNative(value: string): void {
  'background only';
  if (typeof NativeModules !== 'undefined') {
    const nav = NativeModules?.KotoLogNavigation as
      | { setStorageItem?: (k: string, v: string) => void }
      | undefined;
    nav?.setStorageItem?.(SNAPSHOT_STORAGE_KEY, value);
  }
}

export function loadSnapshots(): BackupSnapshotItem[] {
  try {
    const storage = getWebStorage();
    const globalRaw =
      typeof lynx !== 'undefined'
        ? (lynx.__globalProps as { persistedSnapshots?: string } | undefined)?.persistedSnapshots
        : undefined;
    const raw = (storage ? storage.getItem(SNAPSHOT_STORAGE_KEY) : null) || memorySnapshots || globalRaw;
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is BackupSnapshotItem => {
        if (!item || typeof item !== 'object') return false;
        const obj = item as Partial<BackupSnapshotItem>;
        return typeof obj.id === 'string' && typeof obj.createdAt === 'string' && Boolean(obj.state);
      })
      .slice(0, MAX_SNAPSHOTS);
  } catch {
    return [];
  }
}

export function saveSnapshots(list: BackupSnapshotItem[]): void {
  try {
    const capped = list.slice(0, MAX_SNAPSHOTS);
    const serialized = JSON.stringify(capped);
    memorySnapshots = serialized;
    const storage = getWebStorage();
    if (storage) {
      storage.setItem(SNAPSHOT_STORAGE_KEY, serialized);
    }
    persistSnapshotsNative(serialized);
  } catch {
    // Safe no-op in restricted runtimes
  }
}

export function resetSnapshotsForTest(): void {
  memorySnapshots = null;
}

export function createSnapshotRecord(
  state: PersistedState,
  reason: BackupSnapshotReason,
  now = new Date(),
): BackupSnapshotItem {
  const logs = Array.isArray(state.logs) ? state.logs : [];
  const totalMinutes = logs.reduce((acc, log) => acc + Math.max(0, log.durationMinutes || 0), 0);
  const phraseCount = Array.isArray(state.phrasebook) ? state.phrasebook.length : 0;
  return {
    id: `snap_${now.getTime().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: now.toISOString(),
    reason,
    logCount: logs.length,
    phraseCount,
    totalMinutes,
    state,
  };
}

export function pushSnapshot(
  existing: readonly BackupSnapshotItem[],
  state: PersistedState,
  reason: BackupSnapshotReason,
  now = new Date(),
): BackupSnapshotItem[] {
  const record = createSnapshotRecord(state, reason, now);
  return [record, ...existing].slice(0, MAX_SNAPSHOTS);
}

export function captureSnapshot(
  state: PersistedState,
  reason: BackupSnapshotReason,
  now = new Date(),
): BackupSnapshotItem[] {
  const next = pushSnapshot(loadSnapshots(), state, reason, now);
  saveSnapshots(next);
  return next;
}

export function shouldRunAutoSnapshot(
  existing: readonly BackupSnapshotItem[],
  intervalHours = 24,
  now = new Date(),
): boolean {
  if (existing.length === 0) return true;
  const latestMs = Date.parse(existing[0].createdAt);
  if (Number.isNaN(latestMs)) return true;
  return now.getTime() - latestMs >= intervalHours * 3600 * 1000;
}

export function deleteSnapshotById(
  existing: readonly BackupSnapshotItem[],
  id: string,
): BackupSnapshotItem[] {
  return existing.filter((item) => item.id !== id);
}
