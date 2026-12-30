import { getLocalDateKey } from '../shared/services/analytics';
import type {
  ImmersionCategory,
  ImmersionLog,
  LanguageCode,
  LogSource,
  MediaType,
} from '../shared/types/immersion';

export interface UpdateLogInput {
  durationMinutes?: number;
  category?: ImmersionCategory;
  media?: MediaType;
  title?: string;
  activity?: string;
  notes?: string;
  comprehension?: number | null;
  readingAmount?: number | null;
  readingUnit?: import('../shared/types/immersion').ReadingUnit | null;
}

export interface CreateLogEntryParams {
  id?: string;
  category: ImmersionCategory;
  media: MediaType;
  durationMinutes: number;
  endOfDayHour: number;
  language: LanguageCode;
  title?: string;
  activity?: string;
  notes?: string;
  source?: LogSource;
  comprehension?: number | null;
  readingAmount?: number | null;
  readingUnit?: import('../shared/types/immersion').ReadingUnit | null;
  now?: Date;
}

function normalizeComprehension(value?: number | null): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value);
  return rounded >= 1 && rounded <= 5 ? rounded : undefined;
}

function normalizeReadingAmount(value?: number | null): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return undefined;
  return Math.max(1, Math.round(value));
}

function normalizeReadingUnit(
  value?: string | null,
): import('../shared/types/immersion').ReadingUnit | undefined {
  if (value === 'chars' || value === 'words' || value === 'pages') return value;
  return undefined;
}

function createId(): string {
  return `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createImmersionLogEntry(params: CreateLogEntryParams): ImmersionLog {
  const safeDuration = Math.max(1, Math.round(params.durationMinutes));
  const now = params.now ?? new Date();
  const rawTitle = (params.title ?? '').trim();
  const rawActivity = (params.activity ?? '').trim();
  const rawNotes = (params.notes ?? '').trim();
  const source: LogSource = params.source ?? 'quick_log';
  const comprehension = normalizeComprehension(params.comprehension);
  const readingAmount = normalizeReadingAmount(params.readingAmount);
  const readingUnit = readingAmount ? normalizeReadingUnit(params.readingUnit) ?? 'pages' : undefined;

  return {
    id: params.id && params.id.trim().length > 0 ? params.id.trim() : createId(),
    category: params.category,
    media: params.media,
    durationMinutes: safeDuration,
    createdAt: now.toISOString(),
    dateKey: getLocalDateKey(now, params.endOfDayHour),
    language: params.language,
    source,
    verifiedLiveMinutes: source === 'live_timer' ? safeDuration : 0,
    ...(rawTitle.length > 0 ? { title: rawTitle } : {}),
    ...(rawActivity.length > 0 ? { activity: rawActivity } : {}),
    ...(rawNotes.length > 0 ? { notes: rawNotes } : {}),
    ...(comprehension !== undefined ? { comprehension } : {}),
    ...(readingAmount !== undefined ? { readingAmount, readingUnit } : {}),
  };
}

export function applyLogUpdate(item: ImmersionLog, patch: UpdateLogInput): ImmersionLog {
  const nextDuration =
    typeof patch.durationMinutes === 'number' && Number.isFinite(patch.durationMinutes)
      ? Math.max(1, Math.round(patch.durationMinutes))
      : item.durationMinutes;
  const nextTitle = patch.title !== undefined ? patch.title.trim() || undefined : item.title;
  const nextActivity =
    patch.activity !== undefined ? patch.activity.trim() || undefined : item.activity;
  const nextNotes = patch.notes !== undefined ? patch.notes.trim() || undefined : item.notes;
  const nextComprehension =
    patch.comprehension !== undefined
      ? normalizeComprehension(patch.comprehension)
      : item.comprehension;
  const nextReadingAmount =
    patch.readingAmount !== undefined
      ? normalizeReadingAmount(patch.readingAmount)
      : item.readingAmount;
  const nextReadingUnit = nextReadingAmount
    ? patch.readingUnit !== undefined
      ? normalizeReadingUnit(patch.readingUnit) ?? item.readingUnit ?? 'pages'
      : item.readingUnit ?? 'pages'
    : undefined;
  const prevVerified =
    item.source === 'quick_log'
      ? 0
      : typeof item.verifiedLiveMinutes === 'number' && Number.isFinite(item.verifiedLiveMinutes)
        ? Math.max(0, Math.round(item.verifiedLiveMinutes))
        : item.durationMinutes;

  return {
    ...item,
    durationMinutes: nextDuration,
    verifiedLiveMinutes: Math.min(prevVerified, nextDuration),
    category: patch.category ?? item.category,
    media: patch.media ?? item.media,
    title: nextTitle,
    activity: nextActivity,
    notes: nextNotes,
    comprehension: nextComprehension,
    ...(nextReadingAmount !== undefined
      ? { readingAmount: nextReadingAmount, readingUnit: nextReadingUnit }
      : { readingAmount: undefined, readingUnit: undefined }),
  };
}
