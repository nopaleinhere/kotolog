import { useCallback, useState } from '@lynx-js/react';

import { getLocalDateKey } from '../shared/services/analytics';
import type {
  ImmersionCategory,
  ImmersionLog,
  LanguageCode,
  LogSource,
  MediaType,
  SessionMetaInput,
} from '../shared/types/immersion';

export interface UpdateLogInput {
  durationMinutes?: number;
  category?: ImmersionCategory;
  media?: MediaType;
  title?: string;
  activity?: string;
  notes?: string;
  comprehension?: number | null;
}

export interface CreateLogEntryParams {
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
  now?: Date;
}

function normalizeComprehension(value?: number | null): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value);
  return rounded >= 1 && rounded <= 5 ? rounded : undefined;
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

  return {
    id: createId(),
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
  };
}

interface UseLogsSliceOptions {
  initialLogs: ImmersionLog[];
  endOfDayHour: number;
  selectedLanguage: LanguageCode;
  sessionTitle: string;
  sessionActivity: string;
  sessionNotes: string;
  sessionComprehension: number | null;
  clearSessionMeta: () => void;
}

export function useLogsSlice({
  initialLogs,
  endOfDayHour,
  selectedLanguage,
  sessionTitle,
  sessionActivity,
  sessionNotes,
  sessionComprehension,
  clearSessionMeta,
}: UseLogsSliceOptions) {
  const [logs, setLogs] = useState<ImmersionLog[]>(initialLogs);

  const addLog = useCallback(
    (
      category: ImmersionCategory,
      media: MediaType,
      durationMinutes: number,
      meta?: SessionMetaInput,
    ) => {
      const entry = createImmersionLogEntry({
        category,
        media,
        durationMinutes,
        endOfDayHour,
        language: meta?.language ?? selectedLanguage,
        title: meta?.title ?? sessionTitle,
        activity: meta?.activity ?? sessionActivity,
        notes: meta?.notes ?? sessionNotes,
        source: meta?.source,
        comprehension: meta?.comprehension !== undefined ? meta.comprehension : sessionComprehension,
      });
      setLogs((prev) => [entry, ...prev]);
      clearSessionMeta();
    },
    [
      endOfDayHour,
      selectedLanguage,
      sessionTitle,
      sessionActivity,
      sessionNotes,
      sessionComprehension,
      clearSessionMeta,
    ],
  );

  const updateLog = useCallback((id: string, patch: UpdateLogInput) => {
    setLogs((prev) => prev.map((item) => (item.id === id ? applyLogUpdate(item, patch) : item)));
  }, []);

  const deleteLog = useCallback((id: string) => {
    setLogs((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const replaceLogs = useCallback((nextLogs: ImmersionLog[]) => {
    setLogs(nextLogs);
  }, []);

  return {
    logs,
    addLog,
    updateLog,
    deleteLog,
    replaceLogs,
  };
}
