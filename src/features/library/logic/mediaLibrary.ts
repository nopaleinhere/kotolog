import type {
  ImmersionCategory,
  ImmersionLog,
  LanguageCode,
  LibraryItemStatus,
  MediaLibraryItem,
  MediaType,
} from '../../../shared/types/immersion';

export interface LibraryItemStats {
  totalMinutes: number;
  sessionCount: number;
  lastDateKey: string | null;
}

export interface CreateLibraryItemInput {
  title: string;
  language: LanguageCode;
  media: MediaType;
  category: ImmersionCategory;
  status?: LibraryItemStatus;
  totalUnits?: number;
  completedUnits?: number;
  unitLabel?: string;
  notes?: string;
}

export type LibraryItemPatch = Partial<Omit<MediaLibraryItem, 'id' | 'createdAt'>>;

export const LIBRARY_STATUS_LABELS: Record<LibraryItemStatus, string> = {
  ongoing: 'Berjalan',
  completed: 'Selesai',
  paused: 'Ditunda',
};

function makeLibraryId(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 20);
  return `lib_${slug || 'item'}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function computeLibraryItemStats(
  item: MediaLibraryItem,
  logs: readonly ImmersionLog[],
): LibraryItemStats {
  const needle = item.title.trim().toLowerCase();
  if (!needle) {
    return { totalMinutes: 0, sessionCount: 0, lastDateKey: null };
  }

  let totalMinutes = 0;
  let sessionCount = 0;
  let lastDateKey: string | null = null;

  for (const log of logs) {
    const logLang = log.language ?? 'ja';
    if (logLang !== item.language) continue;
    const logTitle = (log.title ?? '').trim().toLowerCase();
    if (!logTitle) continue;
    if (logTitle === needle || logTitle.includes(needle)) {
      totalMinutes += log.durationMinutes;
      sessionCount += 1;
      if (!lastDateKey || log.dateKey > lastDateKey) {
        lastDateKey = log.dateKey;
      }
    }
  }

  return { totalMinutes, sessionCount, lastDateKey };
}

export function createLibraryItem(
  items: readonly MediaLibraryItem[],
  input: CreateLibraryItemInput,
): MediaLibraryItem[] {
  const title = input.title.trim();
  if (!title) return [...items];
  const now = new Date().toISOString();
  const totalUnits =
    typeof input.totalUnits === 'number' && Number.isFinite(input.totalUnits) && input.totalUnits > 0
      ? Math.round(input.totalUnits)
      : undefined;
  const completedUnits =
    typeof input.completedUnits === 'number' && Number.isFinite(input.completedUnits) && input.completedUnits >= 0
      ? Math.min(totalUnits ?? Number.MAX_SAFE_INTEGER, Math.round(input.completedUnits))
      : totalUnits !== undefined
        ? 0
        : undefined;
  const next: MediaLibraryItem = {
    id: makeLibraryId(title),
    title,
    language: input.language,
    media: input.media,
    category: input.category,
    status: input.status ?? 'ongoing',
    ...(totalUnits !== undefined ? { totalUnits } : {}),
    ...(completedUnits !== undefined ? { completedUnits } : {}),
    ...(input.unitLabel?.trim() ? { unitLabel: input.unitLabel.trim() } : {}),
    ...(input.notes?.trim() ? { notes: input.notes.trim() } : {}),
    createdAt: now,
    updatedAt: now,
  };
  return [next, ...items];
}

export function updateLibraryItemInList(
  items: readonly MediaLibraryItem[],
  id: string,
  patch: LibraryItemPatch,
): MediaLibraryItem[] {
  const now = new Date().toISOString();
  return items.map((item) => {
    if (item.id !== id) return item;
    const nextTitle =
      typeof patch.title === 'string' && patch.title.trim().length > 0
        ? patch.title.trim()
        : item.title;
    const nextTotalUnits =
      patch.totalUnits === undefined
        ? item.totalUnits
        : patch.totalUnits > 0
          ? Math.round(patch.totalUnits)
          : undefined;
    const rawCompleted =
      patch.completedUnits === undefined ? item.completedUnits : Math.max(0, Math.round(patch.completedUnits));
    const nextCompletedUnits =
      rawCompleted === undefined
        ? undefined
        : nextTotalUnits !== undefined
          ? Math.min(nextTotalUnits, rawCompleted)
          : rawCompleted;
    return {
      ...item,
      ...patch,
      title: nextTitle,
      totalUnits: nextTotalUnits,
      completedUnits: nextCompletedUnits,
      unitLabel:
        patch.unitLabel !== undefined ? patch.unitLabel.trim() || undefined : item.unitLabel,
      notes: patch.notes !== undefined ? patch.notes.trim() || undefined : item.notes,
      updatedAt: now,
    };
  });
}

export function deleteLibraryItemInList(
  items: readonly MediaLibraryItem[],
  id: string,
): MediaLibraryItem[] {
  return items.filter((item) => item.id !== id);
}

export function incrementLibraryItemUnit(
  items: readonly MediaLibraryItem[],
  id: string,
): MediaLibraryItem[] {
  const now = new Date().toISOString();
  return items.map((item) => {
    if (item.id !== id) return item;
    const current = item.completedUnits ?? 0;
    const max = item.totalUnits;
    const next = max !== undefined ? Math.min(max, current + 1) : current + 1;
    const nextStatus: LibraryItemStatus =
      max !== undefined && next >= max ? 'completed' : item.status;
    return {
      ...item,
      completedUnits: next,
      status: nextStatus,
      updatedAt: now,
    };
  });
}

export function filterLibraryItems(
  items: readonly MediaLibraryItem[],
  statusFilter: 'all' | LibraryItemStatus,
  query: string,
  language?: LanguageCode | 'all',
): MediaLibraryItem[] {
  const q = query.trim().toLowerCase();
  return items.filter((item) => {
    if (language && language !== 'all' && item.language !== language) return false;
    if (statusFilter !== 'all' && item.status !== statusFilter) return false;
    if (q.length > 0) {
      const hay = `${item.title} ${item.notes ?? ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

const VALID_STATUSES = new Set<string>(['ongoing', 'completed', 'paused']);
const VALID_LANGS = new Set<string>(['ja', 'en', 'ko', 'zh', 'es', 'de', 'fr', 'ar']);

export function sanitizeMediaLibrary(raw: unknown): MediaLibraryItem[] {
  if (!Array.isArray(raw)) return [];
  const out: MediaLibraryItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<MediaLibraryItem>;
    const id = typeof item.id === 'string' && item.id.trim().length > 0 ? item.id.trim() : null;
    const title =
      typeof item.title === 'string' && item.title.trim().length > 0 ? item.title.trim() : null;
    if (!id || !title) continue;
    const language: LanguageCode =
      typeof item.language === 'string' && VALID_LANGS.has(item.language)
        ? (item.language as LanguageCode)
        : 'ja';
    const media: MediaType =
      typeof item.media === 'string' && item.media.trim().length > 0 ? item.media.trim() : 'other';
    const category: ImmersionCategory =
      typeof item.category === 'string' && item.category.trim().length > 0
        ? item.category.trim()
        : 'listening_active';
    const status: LibraryItemStatus =
      typeof item.status === 'string' && VALID_STATUSES.has(item.status)
        ? (item.status as LibraryItemStatus)
        : 'ongoing';
    const totalUnits =
      typeof item.totalUnits === 'number' &&
      Number.isFinite(item.totalUnits) &&
      item.totalUnits > 0
        ? Math.round(item.totalUnits)
        : undefined;
    const completedUnits =
      typeof item.completedUnits === 'number' &&
      Number.isFinite(item.completedUnits) &&
      item.completedUnits >= 0
        ? Math.min(totalUnits ?? Number.MAX_SAFE_INTEGER, Math.round(item.completedUnits))
        : undefined;
    const now = new Date().toISOString();
    out.push({
      id,
      title,
      language,
      media,
      category,
      status,
      ...(totalUnits !== undefined ? { totalUnits } : {}),
      ...(completedUnits !== undefined ? { completedUnits } : {}),
      ...(typeof item.unitLabel === 'string' && item.unitLabel.trim().length > 0
        ? { unitLabel: item.unitLabel.trim() }
        : {}),
      ...(typeof item.notes === 'string' && item.notes.trim().length > 0
        ? { notes: item.notes.trim() }
        : {}),
      createdAt:
        typeof item.createdAt === 'string' && item.createdAt.trim().length > 0
          ? item.createdAt
          : now,
      updatedAt:
        typeof item.updatedAt === 'string' && item.updatedAt.trim().length > 0
          ? item.updatedAt
          : now,
    });
  }
  return out;
}
