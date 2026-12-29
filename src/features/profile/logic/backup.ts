import type { ImmersionLog, PersistedState } from '../../../shared/types/immersion';
import { CURRENT_STORAGE_SCHEMA_VERSION, migratePersistedState } from '../../../shared/services/storageMigration';

export const BACKUP_FORMAT_VERSION = 1;

export interface KotoLogBackupEnvelope {
  app: 'KotoLog';
  formatVersion: number;
  exportedAt: string;
  state: PersistedState;
}

export type BackupParseResult =
  | {
      ok: true;
      state: PersistedState;
      exportedAt: string | null;
      format: 'envelope' | 'raw';
    }
  | {
      ok: false;
      error: string;
    };

export interface BackupMergeResult {
  state: PersistedState;
  addedLogs: number;
  skippedDuplicates: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function buildBackupFilename(ext: 'json' | 'csv', now: Date = new Date()): string {
  const datePart = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  return ext === 'json' ? `kotolog-backup-${datePart}.json` : `kotolog-sessions-${datePart}.csv`;
}

export function buildJsonBackup(state: PersistedState, now: Date = new Date()): string {
  const normalized: PersistedState = migratePersistedState({
    ...state,
    schemaVersion: CURRENT_STORAGE_SCHEMA_VERSION,
  });
  const envelope: KotoLogBackupEnvelope = {
    app: 'KotoLog',
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: now.toISOString(),
    state: normalized,
  };
  return JSON.stringify(envelope, null, 2);
}

function escapeCsvCell(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '';
  const text = String(value);
  if (text.includes('"') || text.includes(',') || text.includes('\n') || text.includes('\r')) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

const CSV_HEADERS = [
  'id',
  'dateKey',
  'createdAt',
  'language',
  'category',
  'media',
  'durationMinutes',
  'source',
  'verifiedLiveMinutes',
  'title',
  'activity',
  'notes',
] as const;

export function buildCsvExport(logs: ImmersionLog[]): string {
  const lines: string[] = [CSV_HEADERS.join(',')];
  for (const log of logs) {
    lines.push(
      [
        escapeCsvCell(log.id),
        escapeCsvCell(log.dateKey),
        escapeCsvCell(log.createdAt),
        escapeCsvCell(log.language ?? 'ja'),
        escapeCsvCell(log.category),
        escapeCsvCell(log.media),
        escapeCsvCell(log.durationMinutes),
        escapeCsvCell(log.source ?? ''),
        escapeCsvCell(log.verifiedLiveMinutes ?? ''),
        escapeCsvCell(log.title ?? ''),
        escapeCsvCell(log.activity ?? ''),
        escapeCsvCell(log.notes ?? ''),
      ].join(','),
    );
  }
  return lines.join('\r\n');
}

export function parseBackupJson(raw: string): BackupParseResult {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return { ok: false, error: 'File backup kosong.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Format JSON tidak valid atau file rusak.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Isi file backup bukan objek KotoLog yang valid.' };
  }

  const record = parsed as Record<string, unknown>;
  const isEnvelope =
    record.app === 'KotoLog' &&
    record.state !== null &&
    typeof record.state === 'object' &&
    !Array.isArray(record.state);

  const candidate = isEnvelope ? (record.state as Record<string, unknown>) : record;
  if (!Array.isArray(candidate.logs)) {
    return {
      ok: false,
      error: 'Struktur backup tidak dikenali (daftar sesi "logs" tidak ditemukan).',
    };
  }

  const exportedAt =
    isEnvelope && typeof record.exportedAt === 'string' && record.exportedAt.trim().length > 0
      ? record.exportedAt.trim()
      : null;

  return {
    ok: true,
    state: migratePersistedState(candidate),
    exportedAt,
    format: isEnvelope ? 'envelope' : 'raw',
  };
}

export function mergePersistedStates(
  current: PersistedState,
  incoming: PersistedState,
): BackupMergeResult {
  const existingIds = new Set(current.logs.map((item) => item.id));
  const mergedLogs: ImmersionLog[] = [...current.logs];
  let addedLogs = 0;
  let skippedDuplicates = 0;

  for (const log of incoming.logs) {
    if (existingIds.has(log.id)) {
      skippedDuplicates += 1;
      continue;
    }
    existingIds.add(log.id);
    mergedLogs.push(log);
    addedLogs += 1;
  }

  mergedLogs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const mergedGoals = {
    ...(incoming.dailyGoalsByLanguage ?? {}),
    ...(current.dailyGoalsByLanguage ?? {}),
  };

  return {
    state: {
      ...current,
      schemaVersion: CURRENT_STORAGE_SCHEMA_VERSION,
      logs: mergedLogs,
      dailyGoalsByLanguage: mergedGoals,
      refoldCategories: current.refoldCategories ?? incoming.refoldCategories,
      mediaTypes: current.mediaTypes ?? incoming.mediaTypes,
      paceGoals: current.paceGoals ?? incoming.paceGoals,
      mediaLibrary:
        current.mediaLibrary && current.mediaLibrary.length > 0
          ? current.mediaLibrary
          : incoming.mediaLibrary,
      phrasebook:
        current.phrasebook && current.phrasebook.length > 0
          ? current.phrasebook
          : incoming.phrasebook,
      onboardingCompleted: true,
    },
    addedLogs,
    skippedDuplicates,
  };
}

export function replacePersistedState(
  current: PersistedState,
  incoming: PersistedState,
): PersistedState {
  const normalized = migratePersistedState(incoming);
  return {
    ...normalized,
    schemaVersion: CURRENT_STORAGE_SCHEMA_VERSION,
    settings: {
      ...normalized.settings,
      notificationPermission: current.settings.notificationPermission,
    },
    onboardingCompleted: true,
  };
}
