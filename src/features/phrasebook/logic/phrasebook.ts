import type {
  LanguageCode,
  MediaType,
  PhrasebookEntry,
  PhraseMasteryStatus,
} from '../../../shared/types/immersion';

export interface CreatePhraseEntryInput {
  sentence: string;
  meaning: string;
  language: LanguageCode;
  media: MediaType;
  sourceTitle?: string;
  status?: PhraseMasteryStatus;
  autoAudio?: boolean;
  exportedToAnki?: boolean;
}

export type PhraseEntryPatch = Partial<Omit<PhrasebookEntry, 'id' | 'createdAt'>>;

export const PHRASE_STATUS_LABELS: Record<PhraseMasteryStatus, string> = {
  new: 'Baru',
  review: 'Review',
  mastered: 'Hafal',
};

const NEXT_STATUS: Record<PhraseMasteryStatus, PhraseMasteryStatus> = {
  new: 'review',
  review: 'mastered',
  mastered: 'new',
};

function makePhraseId(): string {
  return `phr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createPhraseEntry(
  entries: readonly PhrasebookEntry[],
  input: CreatePhraseEntryInput,
): PhrasebookEntry[] {
  const sentence = input.sentence.trim();
  if (!sentence) return [...entries];
  const now = new Date().toISOString();
  const next: PhrasebookEntry = {
    id: makePhraseId(),
    sentence,
    meaning: input.meaning.trim(),
    language: input.language,
    media: input.media,
    ...(input.sourceTitle?.trim() ? { sourceTitle: input.sourceTitle.trim() } : {}),
    status: input.status ?? 'new',
    autoAudio: input.autoAudio ?? true,
    exportedToAnki: input.exportedToAnki ?? false,
    createdAt: now,
    updatedAt: now,
  };
  return [next, ...entries];
}

export function updatePhraseEntryInList(
  entries: readonly PhrasebookEntry[],
  id: string,
  patch: PhraseEntryPatch,
): PhrasebookEntry[] {
  const now = new Date().toISOString();
  return entries.map((entry) => {
    if (entry.id !== id) return entry;
    const nextSentence =
      typeof patch.sentence === 'string' && patch.sentence.trim().length > 0
        ? patch.sentence.trim()
        : entry.sentence;
    return {
      ...entry,
      ...patch,
      sentence: nextSentence,
      meaning: typeof patch.meaning === 'string' ? patch.meaning.trim() : entry.meaning,
      sourceTitle:
        patch.sourceTitle !== undefined
          ? patch.sourceTitle.trim() || undefined
          : entry.sourceTitle,
      updatedAt: now,
    };
  });
}

export function deletePhraseEntryInList(
  entries: readonly PhrasebookEntry[],
  id: string,
): PhrasebookEntry[] {
  return entries.filter((entry) => entry.id !== id);
}

export function cyclePhraseStatusInList(
  entries: readonly PhrasebookEntry[],
  id: string,
): PhrasebookEntry[] {
  const now = new Date().toISOString();
  return entries.map((entry) => {
    if (entry.id !== id) return entry;
    return {
      ...entry,
      status: NEXT_STATUS[entry.status],
      updatedAt: now,
    };
  });
}

export function markPhrasesExportedInList(
  entries: readonly PhrasebookEntry[],
  ids: readonly string[],
): PhrasebookEntry[] {
  if (ids.length === 0) return [...entries];
  const set = new Set(ids);
  const now = new Date().toISOString();
  return entries.map((entry) =>
    set.has(entry.id)
      ? { ...entry, exportedToAnki: true, updatedAt: now }
      : entry,
  );
}

export function filterPhraseEntries(
  entries: readonly PhrasebookEntry[],
  filters: {
    query?: string;
    language?: LanguageCode | 'all';
    media?: MediaType | 'all';
    status?: PhraseMasteryStatus | 'all';
  },
): PhrasebookEntry[] {
  const q = (filters.query ?? '').trim().toLowerCase();
  return entries.filter((entry) => {
    if (filters.language && filters.language !== 'all' && entry.language !== filters.language) {
      return false;
    }
    if (filters.media && filters.media !== 'all' && entry.media !== filters.media) {
      return false;
    }
    if (filters.status && filters.status !== 'all' && entry.status !== filters.status) {
      return false;
    }
    if (q.length > 0) {
      const hay = `${entry.sentence} ${entry.meaning} ${entry.sourceTitle ?? ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function escapeCsvCell(value: string): string {
  if (value.includes('"') || value.includes(',') || value.includes('\n') || value.includes('\r')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportPhrasebookToCsv(entries: readonly PhrasebookEntry[]): string {
  const headers = ['Sentence', 'Meaning', 'Language', 'Media', 'Source', 'Status', 'CreatedAt'];
  const lines = [headers.join(',')];
  for (const entry of entries) {
    lines.push(
      [
        escapeCsvCell(entry.sentence),
        escapeCsvCell(entry.meaning),
        escapeCsvCell(entry.language),
        escapeCsvCell(entry.media),
        escapeCsvCell(entry.sourceTitle ?? ''),
        escapeCsvCell(PHRASE_STATUS_LABELS[entry.status]),
        escapeCsvCell(entry.createdAt),
      ].join(','),
    );
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

const VALID_PHRASE_STATUSES = new Set<string>(['new', 'review', 'mastered']);
const VALID_LANGS = new Set<string>(['ja', 'en', 'ko', 'zh', 'es', 'de', 'fr', 'ar']);

export function sanitizePhrasebook(raw: unknown): PhrasebookEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: PhrasebookEntry[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Partial<PhrasebookEntry>;
    const id = typeof item.id === 'string' && item.id.trim().length > 0 ? item.id.trim() : null;
    const sentence =
      typeof item.sentence === 'string' && item.sentence.trim().length > 0
        ? item.sentence.trim()
        : null;
    if (!id || !sentence) continue;
    const language: LanguageCode =
      typeof item.language === 'string' && VALID_LANGS.has(item.language)
        ? (item.language as LanguageCode)
        : 'ja';
    const media: MediaType =
      typeof item.media === 'string' && item.media.trim().length > 0 ? item.media.trim() : 'other';
    const status: PhraseMasteryStatus =
      typeof item.status === 'string' && VALID_PHRASE_STATUSES.has(item.status)
        ? (item.status as PhraseMasteryStatus)
        : 'new';
    const now = new Date().toISOString();
    const srsEaseFactor =
      typeof item.srsEaseFactor === 'number' && Number.isFinite(item.srsEaseFactor)
        ? Math.min(3.0, Math.max(1.3, item.srsEaseFactor))
        : undefined;
    const srsIntervalDays =
      typeof item.srsIntervalDays === 'number' &&
      Number.isFinite(item.srsIntervalDays) &&
      item.srsIntervalDays >= 0
        ? Math.round(item.srsIntervalDays)
        : undefined;
    const srsRepetitions =
      typeof item.srsRepetitions === 'number' &&
      Number.isFinite(item.srsRepetitions) &&
      item.srsRepetitions >= 0
        ? Math.round(item.srsRepetitions)
        : undefined;
    const nextReviewAt =
      typeof item.nextReviewAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.nextReviewAt)
        ? item.nextReviewAt
        : undefined;
    out.push({
      id,
      sentence,
      meaning: typeof item.meaning === 'string' ? item.meaning.trim() : '',
      language,
      media,
      ...(typeof item.sourceTitle === 'string' && item.sourceTitle.trim().length > 0
        ? { sourceTitle: item.sourceTitle.trim() }
        : {}),
      status,
      autoAudio: typeof item.autoAudio === 'boolean' ? item.autoAudio : true,
      exportedToAnki: Boolean(item.exportedToAnki),
      ...(srsEaseFactor !== undefined ? { srsEaseFactor } : {}),
      ...(srsIntervalDays !== undefined ? { srsIntervalDays } : {}),
      ...(srsRepetitions !== undefined ? { srsRepetitions } : {}),
      ...(nextReviewAt !== undefined ? { nextReviewAt } : {}),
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
