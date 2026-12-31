import { isValidLanguageCode } from '../../../shared/services/storageMigration';
import type {
  ImmersionCategory,
  ImmersionLog,
  LanguageCode,
  MediaLibraryItem,
} from '../../../shared/types/immersion';

export type RecommendationComprehensionFilter = 'all' | 'easy' | 'medium' | 'hard';

export interface CommunityMediaRecommendation {
  id: string;
  authorUid: string;
  authorName: string;
  authorAvatarUrl?: string;
  title: string;
  language: LanguageCode;
  media: string;
  avgComprehension: number;
  note: string;
  createdAt: string;
}

const READING_MEDIA_IDS = new Set([
  'manga',
  'novel',
  'light_novel',
  'web_novel',
  'news',
  'article',
  'book',
  'vn',
]);

export function sanitizeMediaRecommendation(raw: unknown): CommunityMediaRecommendation | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const id = typeof obj.id === 'string' && obj.id.trim().length > 0 ? obj.id.trim() : null;
  const authorUid =
    typeof obj.authorUid === 'string' && obj.authorUid.trim().length > 0
      ? obj.authorUid.trim()
      : null;
  const title =
    typeof obj.title === 'string' && obj.title.trim().length > 0
      ? obj.title.trim().slice(0, 100)
      : null;
  if (!id || !authorUid || !title) return null;

  const authorName =
    typeof obj.authorName === 'string' && obj.authorName.trim().length > 0
      ? obj.authorName.trim().slice(0, 40)
      : 'Learner';
  const rawAvatarUrl = typeof obj.authorAvatarUrl === 'string' ? obj.authorAvatarUrl.trim() : '';
  const authorAvatarUrl =
    rawAvatarUrl.length > 0 &&
    rawAvatarUrl.length <= 60000 &&
    (rawAvatarUrl.startsWith('data:image/') || rawAvatarUrl.startsWith('https://'))
      ? rawAvatarUrl
      : undefined;

  const language: LanguageCode = isValidLanguageCode(obj.language) ? obj.language : 'ja';
  const media =
    typeof obj.media === 'string' && obj.media.trim().length > 0
      ? obj.media.trim().slice(0, 40)
      : 'anime';
  const rawComp = Number(obj.avgComprehension);
  const clampedComp = Number.isFinite(rawComp) ? Math.max(1, Math.min(5, rawComp)) : 3;
  const avgComprehension = Math.round(clampedComp * 10) / 10;
  const note = typeof obj.note === 'string' ? obj.note.trim().slice(0, 200) : '';

  return {
    id,
    authorUid,
    authorName,
    ...(authorAvatarUrl ? { authorAvatarUrl } : {}),
    title,
    language,
    media,
    avgComprehension,
    note,
    createdAt:
      typeof obj.createdAt === 'string' && obj.createdAt.trim().length > 0
        ? obj.createdAt.trim()
        : new Date().toISOString(),
  };
}

export function buildMediaRecommendationPayload(input: {
  authorName: string;
  title: string;
  language: LanguageCode;
  media: string;
  avgComprehension: number;
  note?: string;
}) {
  const safeComp = Number.isFinite(input.avgComprehension)
    ? Math.max(1, Math.min(5, Math.round(input.avgComprehension * 10) / 10))
    : 3;
  return {
    authorName: (input.authorName.trim() || 'KotoLog Learner').slice(0, 40),
    title: input.title.trim().slice(0, 100),
    language: isValidLanguageCode(input.language) ? input.language : 'ja',
    media: (input.media.trim() || 'anime').slice(0, 40),
    avgComprehension: safeComp,
    note: (input.note ?? '').trim().slice(0, 200),
  };
}

export function filterMediaRecommendations(
  items: readonly CommunityMediaRecommendation[],
  opts: {
    language: 'all' | LanguageCode;
    media: 'all' | string;
    comprehension: RecommendationComprehensionFilter;
    blockedUids?: readonly string[];
  },
): CommunityMediaRecommendation[] {
  const blocked = new Set(opts.blockedUids ?? []);
  return items.filter((item) => {
    if (blocked.has(item.authorUid)) return false;
    if (opts.language !== 'all' && item.language !== opts.language) return false;
    if (opts.media !== 'all' && item.media !== opts.media) return false;
    if (opts.comprehension === 'easy' && item.avgComprehension < 4) return false;
    if (
      opts.comprehension === 'medium' &&
      (item.avgComprehension < 2.5 || item.avgComprehension >= 4)
    ) {
      return false;
    }
    if (opts.comprehension === 'hard' && item.avgComprehension >= 2.5) return false;
    return true;
  });
}

export function inferDefaultCategoryForMedia(media: string): ImmersionCategory {
  return READING_MEDIA_IDS.has(media.trim().toLowerCase()) ? 'reading' : 'listening_active';
}

export function isAlreadyInLibrary(
  rec: { title: string; language: LanguageCode },
  library: readonly MediaLibraryItem[],
): boolean {
  const needle = rec.title.trim().toLowerCase();
  if (!needle) return false;
  return library.some(
    (item) => item.language === rec.language && item.title.trim().toLowerCase() === needle,
  );
}

export function filterUnsharedLibraryItems(
  library: readonly MediaLibraryItem[],
  recommendations: readonly CommunityMediaRecommendation[],
  currentUid: string,
): MediaLibraryItem[] {
  if (!currentUid) return library.slice();
  const shared = new Set<string>();
  for (const rec of recommendations) {
    if (rec.authorUid === currentUid) {
      shared.add(`${rec.language}::${rec.title.trim().toLowerCase()}`);
    }
  }
  return library.filter((item) => !shared.has(`${item.language}::${item.title.trim().toLowerCase()}`));
}

export function computeLibraryItemAvgComprehension(
  item: MediaLibraryItem,
  logs: readonly ImmersionLog[],
): number {
  const needle = item.title.trim().toLowerCase();
  if (!needle) return 3;
  let sum = 0;
  let count = 0;
  for (const log of logs) {
    if (
      (log.language ?? 'ja') === item.language &&
      (log.title ?? '').trim().toLowerCase() === needle &&
      typeof log.comprehension === 'number' &&
      log.comprehension >= 1 &&
      log.comprehension <= 5
    ) {
      sum += log.comprehension;
      count++;
    }
  }
  if (count === 0) return 3;
  return Math.round((sum / count) * 10) / 10;
}
