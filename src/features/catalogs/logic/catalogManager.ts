import { CATEGORIES, CATEGORY_MAP, MEDIA_MAP, MEDIA_TYPES } from '../../../shared/constants/immersion';
import { STRINGS } from '../../../shared/locales';
import type {
  CatalogItemStatus,
  CategoryMeta,
  ImmersionCategory,
  MediaMeta,
  MediaType,
  MediaTypeItem,
  RefoldCategoryItem,
} from '../../../shared/types/immersion';

export type CatalogFilter = 'all' | 'starred' | 'active' | 'maintenance';

export const CATEGORY_COLOR_PALETTE: readonly string[] = [
  '#38BDF8',
  '#60A5FA',
  '#818CF8',
  '#A78BFA',
  '#C084FC',
  '#E879F9',
  '#F472B6',
  '#FB7185',
  '#F87171',
  '#FB923C',
  '#FBBF24',
  '#FACC15',
  '#A3E635',
  '#34D399',
  '#10B981',
  '#2DD4BF',
  '#22D3EE',
  '#94A3B8',
] as const;

const ID_DEFAULT_CATEGORY_DESCRIPTIONS = { ...STRINGS.catalogs.defaultCategoryDescriptions };
const ID_DEFAULT_MEDIA_DESCRIPTIONS = { ...STRINGS.catalogs.defaultMediaDescriptions };

const ID_DEFAULT_MEDIA_TITLES: Record<string, string> = {
  anime: 'Anime',
  drama_movie: 'Drama / Film',
  youtube: 'YouTube',
  livestream: 'Livestream / VTuber',
  podcast: 'Podcast',
  audiobook: 'Audiobook',
  music: 'Musik / Lirik',
  manga: 'Manga / Webtoon',
  novel: 'Novel / Light Novel',
  article: 'Artikel / Berita',
  visual_novel: 'Visual Novel',
  game: 'Video Game',
  srs: 'Anki Deck',
  conversation: 'Percakapan / Chat',
  other: 'Lainnya',
};

export function getLocalizedCategoryDescription(item: {
  id: string;
  description: string;
  isBuiltIn?: boolean;
}): string {
  const localized = STRINGS.catalogs.defaultCategoryDescriptions[item.id];
  if (
    item.isBuiltIn &&
    localized &&
    (!item.description || item.description === ID_DEFAULT_CATEGORY_DESCRIPTIONS[item.id])
  ) {
    return localized;
  }
  return item.description;
}

export function getLocalizedMediaDescription(item: {
  id: string;
  description: string;
  isBuiltIn?: boolean;
}): string {
  const localized = STRINGS.catalogs.defaultMediaDescriptions[item.id];
  if (
    item.isBuiltIn &&
    localized &&
    (!item.description || item.description === ID_DEFAULT_MEDIA_DESCRIPTIONS[item.id])
  ) {
    return localized;
  }
  return item.description;
}

export function getLocalizedMediaTitle(item: {
  id: string;
  title: string;
  isBuiltIn?: boolean;
}): string {
  const localized = (STRINGS.common.mediaLabels as Record<string, string>)[item.id];
  if (
    item.isBuiltIn &&
    localized &&
    (!item.title || item.title === ID_DEFAULT_MEDIA_TITLES[item.id])
  ) {
    return localized;
  }
  return item.title;
}

export function hexToSoftBg(hex: string, alpha = 0.16): string {
  const cleaned = hex.trim().replace('#', '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    const r = Number.parseInt(cleaned.slice(0, 2), 16);
    const g = Number.parseInt(cleaned.slice(2, 4), 16);
    const b = Number.parseInt(cleaned.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return `rgba(56, 189, 248, ${alpha})`;
}

function makeShortLabel(title: string): string {
  const trimmed = title.trim();
  if (trimmed.length <= 14) return trimmed;
  const firstWord = trimmed.split(/\s+/)[0];
  if (firstWord && firstWord.length >= 3 && firstWord.length <= 14) {
    return firstWord;
  }
  return trimmed.slice(0, 14).trim();
}

function makeCustomId(prefix: string, title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20);
  const stamp = Date.now().toString(36).slice(-4);
  const rand = Math.random().toString(36).slice(2, 5);
  return `${prefix}_${slug || 'item'}_${stamp}${rand}`;
}

export function createDefaultRefoldCategories(): RefoldCategoryItem[] {
  return CATEGORIES.map((cat, index) => ({
    id: cat.id,
    title: cat.label,
    shortLabel: cat.shortLabel,
    description: STRINGS.catalogs.defaultCategoryDescriptions[cat.id] ?? '',
    color: cat.color,
    softBg: cat.softBg,
    status: 'active',
    starred: false,
    order: index,
    isBuiltIn: true,
  }));
}

export function createDefaultMediaTypes(): MediaTypeItem[] {
  return MEDIA_TYPES.map((media, index) => ({
    id: media.id,
    title: media.label,
    description: STRINGS.catalogs.defaultMediaDescriptions[media.id] ?? '',
    status: 'active',
    starred: false,
    order: index,
    isBuiltIn: true,
  }));
}

export function sortCatalogItems<T extends { order: number }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.order - b.order);
}

function normalizeOrders<T extends { order: number }>(items: T[]): T[] {
  return items.map((item, idx) => ({ ...item, order: idx }));
}

export function sanitizeRefoldCategories(raw: unknown): RefoldCategoryItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return createDefaultRefoldCategories();
  }
  const seen = new Set<string>();
  const valid: RefoldCategoryItem[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id.trim() : '';
    const title = typeof rec.title === 'string' ? rec.title.trim() : '';
    if (!id || !title || seen.has(id)) continue;
    seen.add(id);
    const color =
      typeof rec.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(rec.color.trim())
        ? rec.color.trim().toUpperCase()
        : CATEGORY_COLOR_PALETTE[0];
    const status: CatalogItemStatus = rec.status === 'maintenance' ? 'maintenance' : 'active';
    const order =
      typeof rec.order === 'number' && Number.isFinite(rec.order) ? rec.order : i;
    const shortLabel =
      typeof rec.shortLabel === 'string' && rec.shortLabel.trim().length > 0
        ? rec.shortLabel.trim()
        : makeShortLabel(title);
    valid.push({
      id,
      title,
      shortLabel,
      description: typeof rec.description === 'string' ? rec.description.trim() : '',
      color,
      softBg: typeof rec.softBg === 'string' && rec.softBg.trim() ? rec.softBg : hexToSoftBg(color),
      status,
      starred: rec.starred === true,
      order,
      isBuiltIn: rec.isBuiltIn === true ? true : undefined,
    });
  }
  if (valid.length === 0) {
    return createDefaultRefoldCategories();
  }
  return normalizeOrders(sortCatalogItems(valid));
}

export function sanitizeMediaTypes(raw: unknown): MediaTypeItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return createDefaultMediaTypes();
  }
  const seen = new Set<string>();
  const valid: MediaTypeItem[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id.trim() : '';
    const title = typeof rec.title === 'string' ? rec.title.trim() : '';
    if (!id || !title || seen.has(id)) continue;
    seen.add(id);
    const status: CatalogItemStatus = rec.status === 'maintenance' ? 'maintenance' : 'active';
    const order =
      typeof rec.order === 'number' && Number.isFinite(rec.order) ? rec.order : i;
    valid.push({
      id,
      title,
      description: typeof rec.description === 'string' ? rec.description.trim() : '',
      status,
      starred: rec.starred === true,
      order,
      isBuiltIn: rec.isBuiltIn === true ? true : undefined,
    });
  }
  if (valid.length === 0) {
    return createDefaultMediaTypes();
  }
  return normalizeOrders(sortCatalogItems(valid));
}

export function filterCatalogItems<
  T extends {
    title: string;
    description: string;
    status: CatalogItemStatus;
    starred: boolean;
    order: number;
  },
>(items: readonly T[], filter: CatalogFilter, query: string): T[] {
  const q = query.trim().toLowerCase();
  return sortCatalogItems(items).filter((item) => {
    if (filter === 'starred' && !item.starred) return false;
    if (filter === 'active' && item.status !== 'active') return false;
    if (filter === 'maintenance' && item.status !== 'maintenance') return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q)
    );
  });
}

export function addRefoldCategory(
  items: readonly RefoldCategoryItem[],
  input: {
    title: string;
    description: string;
    color: string;
    status: CatalogItemStatus;
  },
): RefoldCategoryItem[] {
  const title = input.title.trim();
  if (!title) return sortCatalogItems(items);
  const color = /^#[0-9a-fA-F]{6}$/.test(input.color.trim())
    ? input.color.trim().toUpperCase()
    : CATEGORY_COLOR_PALETTE[0];
  const sorted = sortCatalogItems(items);
  const next: RefoldCategoryItem = {
    id: makeCustomId('cat', title),
    title,
    shortLabel: makeShortLabel(title),
    description: input.description.trim(),
    color,
    softBg: hexToSoftBg(color),
    status: input.status,
    starred: false,
    order: sorted.length,
    isBuiltIn: false,
  };
  return normalizeOrders([...sorted, next]);
}

export function updateRefoldCategory(
  items: readonly RefoldCategoryItem[],
  id: string,
  patch: Partial<{
    title: string;
    description: string;
    color: string;
    status: CatalogItemStatus;
  }>,
): RefoldCategoryItem[] {
  return sortCatalogItems(items).map((item) => {
    if (item.id !== id) return item;
    const nextTitle =
      typeof patch.title === 'string' && patch.title.trim().length > 0
        ? patch.title.trim()
        : item.title;
    const nextColor =
      typeof patch.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(patch.color.trim())
        ? patch.color.trim().toUpperCase()
        : item.color;
    return {
      ...item,
      title: nextTitle,
      shortLabel: makeShortLabel(nextTitle),
      description:
        typeof patch.description === 'string' ? patch.description.trim() : item.description,
      color: nextColor,
      softBg: hexToSoftBg(nextColor),
      status: patch.status ?? item.status,
    };
  });
}

export function deleteRefoldCategory(
  items: readonly RefoldCategoryItem[],
  id: string,
): { items: RefoldCategoryItem[]; ok: boolean; error?: string } {
  const remaining = sortCatalogItems(items).filter((item) => item.id !== id);
  const activeCount = remaining.filter((item) => item.status === 'active').length;
  if (remaining.length === 0 || activeCount === 0) {
    return {
      items: sortCatalogItems(items),
      ok: false,
      error: STRINGS.catalogs.errors.minOneActiveCategory,
    };
  }
  return { items: normalizeOrders(remaining), ok: true };
}

export function addMediaType(
  items: readonly MediaTypeItem[],
  input: {
    title: string;
    description: string;
    status: CatalogItemStatus;
  },
): MediaTypeItem[] {
  const title = input.title.trim();
  if (!title) return sortCatalogItems(items);
  const sorted = sortCatalogItems(items);
  const next: MediaTypeItem = {
    id: makeCustomId('media', title),
    title,
    description: input.description.trim(),
    status: input.status,
    starred: false,
    order: sorted.length,
    isBuiltIn: false,
  };
  return normalizeOrders([...sorted, next]);
}

export function updateMediaType(
  items: readonly MediaTypeItem[],
  id: string,
  patch: Partial<{
    title: string;
    description: string;
    status: CatalogItemStatus;
  }>,
): MediaTypeItem[] {
  return sortCatalogItems(items).map((item) => {
    if (item.id !== id) return item;
    const nextTitle =
      typeof patch.title === 'string' && patch.title.trim().length > 0
        ? patch.title.trim()
        : item.title;
    return {
      ...item,
      title: nextTitle,
      description:
        typeof patch.description === 'string' ? patch.description.trim() : item.description,
      status: patch.status ?? item.status,
    };
  });
}

export function deleteMediaType(
  items: readonly MediaTypeItem[],
  id: string,
): { items: MediaTypeItem[]; ok: boolean; error?: string } {
  const remaining = sortCatalogItems(items).filter((item) => item.id !== id);
  const activeCount = remaining.filter((item) => item.status === 'active').length;
  if (remaining.length === 0 || activeCount === 0) {
    return {
      items: sortCatalogItems(items),
      ok: false,
      error: STRINGS.catalogs.errors.minOneActiveMedia,
    };
  }
  return { items: normalizeOrders(remaining), ok: true };
}

export function toggleCatalogStar<T extends { id: string; starred: boolean; order: number }>(
  items: readonly T[],
  id: string,
): T[] {
  return sortCatalogItems(items).map((item) =>
    item.id === id ? { ...item, starred: !item.starred } : item,
  );
}

export function moveCatalogItemUp<T extends { id: string; order: number }>(
  items: readonly T[],
  id: string,
): T[] {
  const sorted = sortCatalogItems(items);
  const index = sorted.findIndex((item) => item.id === id);
  if (index <= 0) return sorted;
  const swapped = [...sorted];
  const prev = swapped[index - 1];
  swapped[index - 1] = swapped[index];
  swapped[index] = prev;
  return normalizeOrders(swapped);
}

export function moveCatalogItemDown<T extends { id: string; order: number }>(
  items: readonly T[],
  id: string,
): T[] {
  const sorted = sortCatalogItems(items);
  const index = sorted.findIndex((item) => item.id === id);
  if (index < 0 || index >= sorted.length - 1) return sorted;
  const swapped = [...sorted];
  const next = swapped[index + 1];
  swapped[index + 1] = swapped[index];
  swapped[index] = next;
  return normalizeOrders(swapped);
}

export function resolveCategoryMeta(
  id: ImmersionCategory,
  categories?: readonly RefoldCategoryItem[],
): CategoryMeta & { description?: string; status?: CatalogItemStatus } {
  const found = categories?.find((item) => item.id === id);
  if (found) {
    return {
      id: found.id,
      label: found.title,
      shortLabel: found.shortLabel,
      color: found.color,
      softBg: found.softBg,
      description: getLocalizedCategoryDescription(found),
      status: found.status,
    };
  }
  const builtIn = (CATEGORY_MAP as Record<string, CategoryMeta | undefined>)[id];
  if (builtIn) {
    return {
      ...builtIn,
      description: STRINGS.catalogs.defaultCategoryDescriptions[id] ?? '',
      status: 'active',
    };
  }
  return {
    id,
    label: id,
    shortLabel: makeShortLabel(id),
    color: '#94A3B8',
    softBg: 'rgba(148, 163, 184, 0.16)',
    description: '',
    status: 'active',
  };
}

export function resolveMediaMeta(
  id: MediaType,
  mediaTypes?: readonly MediaTypeItem[],
): MediaMeta & { description?: string; status?: CatalogItemStatus } {
  const found = mediaTypes?.find((item) => item.id === id);
  if (found) {
    return {
      id: found.id,
      label: getLocalizedMediaTitle(found),
      description: getLocalizedMediaDescription(found),
      status: found.status,
    };
  }
  const builtIn = (MEDIA_MAP as Record<string, MediaMeta | undefined>)[id];
  if (builtIn) {
    return {
      ...builtIn,
      description: STRINGS.catalogs.defaultMediaDescriptions[id] ?? '',
      status: 'active',
    };
  }
  return {
    id,
    label: id,
    description: '',
    status: 'active',
  };
}
