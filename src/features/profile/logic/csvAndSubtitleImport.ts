import { getLocalDateKey } from '../../../shared/services/analytics';
import { isValidLanguageCode } from '../../../shared/services/storageMigration';
import type {
  ImmersionCategory,
  ImmersionLog,
  LanguageCode,
  MediaType,
} from '../../../shared/types/immersion';

export interface CsvImportOptions {
  defaultLanguage: LanguageCode;
  defaultCategory: ImmersionCategory;
  defaultMedia: MediaType;
  endOfDayHour: number;
}

export interface CsvImportResult {
  logs: ImmersionLog[];
  skippedRows: number;
}

function simpleHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function parseDurationMinutes(raw: string): number | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;

  // HH:MM:SS or HH:MM
  const hms = trimmed.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (hms) {
    const h = Number(hms[1]);
    const m = Number(hms[2]);
    const s = hms[3] ? Number(hms[3]) : 0;
    const total = h * 60 + m + s / 60;
    return total > 0 ? Math.max(1, Math.round(total)) : null;
  }

  // e.g. "1.5h" or "2 jam"
  const hrMatch = trimmed.match(/^(\d+(?:[.,]\d+)?)\s*(?:h|hr|hrs|jam)$/);
  if (hrMatch) {
    const hrs = Number(hrMatch[1].replace(',', '.'));
    return Number.isFinite(hrs) && hrs > 0 ? Math.max(1, Math.round(hrs * 60)) : null;
  }

  // plain number or "45m" / "45 min"
  const numMatch = trimmed.match(/^(\d+(?:[.,]\d+)?)\s*(?:m|min|mins|menit)?$/);
  if (numMatch) {
    const mins = Number(numMatch[1].replace(',', '.'));
    return Number.isFinite(mins) && mins > 0 ? Math.max(1, Math.round(mins)) : null;
  }

  return null;
}

function findColumnIndex(headers: string[], candidates: readonly string[]): number {
  for (const cand of candidates) {
    const exact = headers.indexOf(cand);
    if (exact >= 0) return exact;
  }
  for (const cand of candidates) {
    const partial = headers.findIndex((h) => h.includes(cand));
    if (partial >= 0) return partial;
  }
  return -1;
}

export function parseHistoryCsv(
  raw: string,
  options: CsvImportOptions,
): CsvImportResult {
  const clean = raw.replace(/^\uFEFF/, '').trim();
  if (!clean) return { logs: [], skippedRows: 0 };

  const rawLines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (rawLines.length < 2) return { logs: [], skippedRows: 0 };

  const headerLine = rawLines[0];
  const delimiter =
    (headerLine.match(/;/g)?.length ?? 0) > (headerLine.match(/,/g)?.length ?? 0)
      ? ';'
      : ',';
  const headers = splitCsvLine(headerLine, delimiter).map((h) => h.toLowerCase());

  const dateIdx = findColumnIndex(headers, ['date', 'start date', 'tanggal', 'createdat', 'created']);
  const durIdx = findColumnIndex(headers, ['duration', 'minutes', 'durasi', 'menit', 'time']);
  const titleIdx = findColumnIndex(headers, ['title', 'description', 'judul', 'name', 'materi']);
  const langIdx = findColumnIndex(headers, ['language', 'lang', 'bahasa']);
  const catIdx = findColumnIndex(headers, ['category', 'kategori']);
  const mediaIdx = findColumnIndex(headers, ['media', 'type', 'jenis']);
  const notesIdx = findColumnIndex(headers, ['notes', 'note', 'catatan']);

  if (durIdx < 0) {
    return { logs: [], skippedRows: rawLines.length - 1 };
  }

  const logs: ImmersionLog[] = [];
  let skippedRows = 0;

  for (let i = 1; i < rawLines.length; i += 1) {
    const cells = splitCsvLine(rawLines[i], delimiter);
    const durMins = parseDurationMinutes(cells[durIdx] ?? '');
    if (durMins === null) {
      skippedRows += 1;
      continue;
    }

    const rawDate = dateIdx >= 0 ? (cells[dateIdx] ?? '').trim() : '';
    let dateKey: string;
    let createdAt: string;
    if (/^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
      dateKey = rawDate.slice(0, 10);
      createdAt = rawDate.includes('T') ? rawDate : `${dateKey}T12:00:00.000Z`;
    } else if (rawDate && !Number.isNaN(Date.parse(rawDate))) {
      const parsed = new Date(rawDate);
      dateKey = getLocalDateKey(parsed, options.endOfDayHour);
      createdAt = parsed.toISOString();
    } else {
      const now = new Date();
      dateKey = getLocalDateKey(now, options.endOfDayHour);
      createdAt = now.toISOString();
    }

    const rawLang = langIdx >= 0 ? (cells[langIdx] ?? '').trim().toLowerCase() : '';
    const language: LanguageCode = isValidLanguageCode(rawLang)
      ? rawLang
      : options.defaultLanguage;
    const title = titleIdx >= 0 ? (cells[titleIdx] ?? '').trim() : '';
    const category =
      catIdx >= 0 && (cells[catIdx] ?? '').trim()
        ? (cells[catIdx] ?? '').trim()
        : options.defaultCategory;
    const media =
      mediaIdx >= 0 && (cells[mediaIdx] ?? '').trim()
        ? (cells[mediaIdx] ?? '').trim()
        : options.defaultMedia;
    const notes = notesIdx >= 0 ? (cells[notesIdx] ?? '').trim() : '';

    const hash = simpleHash(`${dateKey}|${durMins}|${title}|${language}|${i}`);
    logs.push({
      id: `csv-${hash}`,
      category,
      media,
      durationMinutes: durMins,
      language,
      dateKey,
      createdAt,
      source: 'quick_log',
      verifiedLiveMinutes: 0,
      ...(title ? { title } : {}),
      ...(notes ? { notes } : {}),
    });
  }

  return { logs, skippedRows };
}

function cleanSubtitleText(text: string): string {
  return text
    .replace(/\{[^}]*\}/g, '') // ASS override tags like {\pos(x,y)}
    .replace(/<[^>]+>/g, '') // SRT HTML tags like <i>...</i>
    .replace(/\\N|\\n|\\h/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseSubtitleLines(
  raw: string,
  fileName = '',
  maxLines = 200,
): string[] {
  const clean = raw.replace(/^\uFEFF/, '').trim();
  if (!clean) return [];

  const isAss =
    /\.ass$/i.test(fileName) ||
    /\.ssa$/i.test(fileName) ||
    /^\[Script Info\]/im.test(clean) ||
    /^Dialogue:/im.test(clean);

  const candidates: string[] = [];
  const lines = clean.split(/\r?\n/);

  if (isAss) {
    for (const line of lines) {
      if (!line.startsWith('Dialogue:')) continue;
      // Format: Dialogue: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text
      const parts = line.split(',');
      if (parts.length < 10) continue;
      const textPart = parts.slice(9).join(',');
      const cleaned = cleanSubtitleText(textPart);
      if (cleaned.length >= 2) {
        candidates.push(cleaned);
      }
    }
  } else {
    // SRT format
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (/^\d+$/.test(trimmed)) continue;
      if (/-->/.test(trimmed)) continue;
      const cleaned = cleanSubtitleText(trimmed);
      if (cleaned.length >= 2) {
        candidates.push(cleaned);
      }
    }
  }

  return Array.from(new Set(candidates)).slice(0, Math.max(1, maxLines));
}
