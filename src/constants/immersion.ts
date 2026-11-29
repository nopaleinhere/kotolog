import type {
  CategoryMeta,
  ImmersionCategory,
  MediaMeta,
  MediaType,
  Milestone,
} from '../types/immersion';

export const DEFAULT_DAILY_GOAL_MINUTES = 60;

export const DAILY_GOAL_OPTIONS = [30, 60, 90, 120] as const;

export const QUICK_DURATION_PRESETS = [15, 30, 45, 60] as const;

export const CATEGORIES: readonly CategoryMeta[] = [
  {
    id: 'listening_active',
    label: 'Active Listening',
    shortLabel: 'Active',
    color: '#38BDF8',
    softBg: 'rgba(56, 189, 248, 0.16)',
  },
  {
    id: 'listening_passive',
    label: 'Passive Listening',
    shortLabel: 'Passive',
    color: '#818CF8',
    softBg: 'rgba(129, 140, 248, 0.16)',
  },
  {
    id: 'reading',
    label: 'Reading',
    shortLabel: 'Reading',
    color: '#34D399',
    softBg: 'rgba(52, 211, 153, 0.16)',
  },
  {
    id: 'anki',
    label: 'Anki / SRS',
    shortLabel: 'Anki',
    color: '#FBBF24',
    softBg: 'rgba(251, 191, 36, 0.16)',
  },
  {
    id: 'output',
    label: 'Output',
    shortLabel: 'Output',
    color: '#F472B6',
    softBg: 'rgba(244, 114, 182, 0.16)',
  },
] as const;

export const CATEGORY_MAP: Record<ImmersionCategory, CategoryMeta> = {
  listening_active: CATEGORIES[0],
  listening_passive: CATEGORIES[1],
  reading: CATEGORIES[2],
  anki: CATEGORIES[3],
  output: CATEGORIES[4],
};

export const MEDIA_TYPES: readonly MediaMeta[] = [
  { id: 'anime', label: 'Anime' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'podcast', label: 'Podcast' },
  { id: 'manga', label: 'Manga' },
  { id: 'novel', label: 'Light Novel' },
  { id: 'srs', label: 'Anki Deck' },
  { id: 'other', label: 'Lainnya' },
] as const;

export const MEDIA_MAP: Record<MediaType, MediaMeta> = {
  anime: MEDIA_TYPES[0],
  youtube: MEDIA_TYPES[1],
  podcast: MEDIA_TYPES[2],
  manga: MEDIA_TYPES[3],
  novel: MEDIA_TYPES[4],
  srs: MEDIA_TYPES[5],
  other: MEDIA_TYPES[6],
};

export const REFOLD_MILESTONES: readonly Milestone[] = [
  { hours: 10, title: 'First Immersion', stage: 'Stage 1A' },
  { hours: 50, title: 'Habit Builder', stage: 'Stage 1B' },
  { hours: 100, title: 'Comprehension Spark', stage: 'Stage 2A' },
  { hours: 300, title: 'Core Immersion', stage: 'Stage 2A' },
  { hours: 500, title: 'Comfortable Input', stage: 'Stage 2B' },
  { hours: 1000, title: 'Deep Immersion', stage: 'Stage 2C' },
  { hours: 1500, title: 'Refold Fluency', stage: 'Stage 3' },
] as const;
