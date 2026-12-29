import { getLocalDateKey } from '../../../shared/services/analytics';
import { STRINGS } from '../../../shared/locales';
import type {
  ImmersionCategory,
  ImmersionLog,
  LanguageCode,
} from '../../../shared/types/immersion';

export type YouTubeScriptFilter = 'all' | 'ja' | 'ko' | 'zh' | 'ar';

export interface YouTubeWatchEntry {
  id: string;
  title: string;
  channelName: string;
  watchedAt: string;
  url?: string;
}

export interface YouTubeChannelSummary {
  channelName: string;
  count: number;
}

export interface YouTubeParseResult {
  ok: true;
  entries: YouTubeWatchEntry[];
  channels: YouTubeChannelSummary[];
}

export interface YouTubeParseError {
  ok: false;
  error: string;
}

export interface YouTubeFilterOptions {
  channelQuery: string;
  selectedChannels: string[];
  scriptFilter: YouTubeScriptFilter;
}

export interface YouTubeImportOptions {
  language: LanguageCode;
  category: ImmersionCategory;
  minutesPerVideo: number;
  endOfDayHour: number;
}

const WATCH_PREFIX_RE = /^(?:Watched|Ditonton|Menonton|已观看|視聴した動画|시청함)\s+/i;

const SCRIPT_REGEX: Record<Exclude<YouTubeScriptFilter, 'all'>, RegExp> = {
  ja: /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/,
  ko: /[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/,
  zh: /[\u3400-\u4dbf\u4e00-\u9fff]/,
  ar: /[\u0600-\u06ff\u0750-\u077f]/,
};

function simpleHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function cleanWatchTitle(rawTitle: string): string {
  return rawTitle.replace(WATCH_PREFIX_RE, '').trim();
}

export function matchesScriptFilter(
  entry: YouTubeWatchEntry,
  filter: YouTubeScriptFilter,
): boolean {
  if (filter === 'all') return true;
  const combined = `${entry.title} ${entry.channelName}`;
  return SCRIPT_REGEX[filter].test(combined);
}

export function parseYouTubeTakeoutJson(
  raw: string,
): YouTubeParseResult | YouTubeParseError {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return { ok: false, error: STRINGS.profile.youtubeImport.errors.emptyFile };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: STRINGS.profile.youtubeImport.errors.invalidJson };
  }
  if (!Array.isArray(parsed)) {
    return {
      ok: false,
      error: STRINGS.profile.youtubeImport.errors.notArray,
    };
  }

  const entries: YouTubeWatchEntry[] = [];
  const channelCounts = new Map<string, number>();

  for (const row of parsed) {
    if (!row || typeof row !== 'object') continue;
    const item = row as Record<string, unknown>;
    const rawTitle = typeof item.title === 'string' ? item.title.trim() : '';
    if (!rawTitle) continue;
    // Skip deleted/private videos without channel or title URL
    if (
      rawTitle === 'Watched a video that has been removed' ||
      rawTitle === 'Menonton video yang telah dihapus'
    ) {
      continue;
    }

    const title = cleanWatchTitle(rawTitle);
    if (!title) continue;

    const subtitles = Array.isArray(item.subtitles) ? item.subtitles : [];
    const firstSub = subtitles[0] as { name?: unknown } | undefined;
    const channelName =
      firstSub && typeof firstSub.name === 'string' && firstSub.name.trim().length > 0
        ? firstSub.name.trim()
        : STRINGS.profile.youtubeImport.unknownChannel;

    const watchedAt =
      typeof item.time === 'string' && item.time.trim().length > 0
        ? item.time.trim()
        : new Date().toISOString();

    const url =
      typeof item.titleUrl === 'string' && item.titleUrl.trim().length > 0
        ? item.titleUrl.trim()
        : undefined;

    const id = `yt_${simpleHash(`${url || title}|${watchedAt}`)}`;
    entries.push({
      id,
      title,
      channelName,
      watchedAt,
      ...(url ? { url } : {}),
    });
    channelCounts.set(channelName, (channelCounts.get(channelName) ?? 0) + 1);
  }

  if (entries.length === 0) {
    return { ok: false, error: STRINGS.profile.youtubeImport.errors.noEntries };
  }

  const channels: YouTubeChannelSummary[] = Array.from(channelCounts.entries())
    .map(([channelName, count]) => ({ channelName, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  return { ok: true, entries, channels };
}

export function filterYouTubeEntries(
  entries: YouTubeWatchEntry[],
  options: YouTubeFilterOptions,
): YouTubeWatchEntry[] {
  const q = options.channelQuery.trim().toLowerCase();
  const selectedSet = new Set(options.selectedChannels);

  return entries.filter((entry) => {
    if (!matchesScriptFilter(entry, options.scriptFilter)) return false;
    if (selectedSet.size > 0 && !selectedSet.has(entry.channelName)) return false;
    if (q.length > 0) {
      const hay = `${entry.channelName} ${entry.title}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function convertYouTubeEntriesToLogs(
  entries: YouTubeWatchEntry[],
  options: YouTubeImportOptions,
): ImmersionLog[] {
  const durationMinutes = Math.max(1, Math.round(options.minutesPerVideo));
  const seen = new Set<string>();
  const logs: ImmersionLog[] = [];

  for (const entry of entries) {
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    const parsedDate = new Date(entry.watchedAt);
    const safeDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
    const dateKey = getLocalDateKey(safeDate, options.endOfDayHour);

    logs.push({
      id: entry.id,
      category: options.category,
      media: 'youtube',
      durationMinutes,
      createdAt: safeDate.toISOString(),
      dateKey,
      language: options.language,
      title: entry.title,
      activity: entry.channelName,
      source: 'quick_log',
      verifiedLiveMinutes: 0,
    });
  }

  return logs;
}
