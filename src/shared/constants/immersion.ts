export { APP_NAME, APP_SUBTITLE, APP_VERSION } from './app';
export { DEFAULT_LANGUAGE, LANGUAGES, LANGUAGE_MAP } from './languages';
import type {
  CategoryMeta,
  ImmersionCategory,
  MediaMeta,
  MediaType,
  Milestone,
} from '../types/immersion';
import { STRINGS } from '../locales';

export const DEFAULT_DAILY_GOAL_MINUTES = 60;
export const DEFAULT_COUNTDOWN_MINUTES = 25;

export const DAILY_GOAL_OPTIONS = [30, 60, 90, 120] as const;

export const QUICK_DURATION_PRESETS = [15, 30, 45, 60, 90] as const;

export const COUNTDOWN_PRESETS = [15, 25, 30, 45, 60] as const;

export const COUNTDOWN_INCREMENT_OPTIONS = [5, 10, 15] as const;

export function getActivityPresets(): readonly string[] {
  return STRINGS.common.activities;
}

export const ACTIVITY_PRESETS: readonly string[] = [
  'Freeflow Immersion',
  'Tanpa Subtitle',
  'Sub Bahasa Target',
  'Lookup & Kamus',
  'Sentence Mining',
  'Review Flashcard',
  'Shadowing',
  'Latihan Bicara / Tulis',
] as const;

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
    label: 'Extensive Reading',
    shortLabel: 'Reading',
    color: '#34D399',
    softBg: 'rgba(52, 211, 153, 0.16)',
  },
  {
    id: 'reading_intensive',
    label: 'Intensive Reading',
    shortLabel: 'Intensive',
    color: '#10B981',
    softBg: 'rgba(16, 185, 129, 0.16)',
  },
  {
    id: 'sentence_mining',
    label: 'Sentence Mining',
    shortLabel: 'Mining',
    color: '#FB923C',
    softBg: 'rgba(251, 146, 60, 0.16)',
  },
  {
    id: 'anki',
    label: 'Anki / SRS',
    shortLabel: 'Anki',
    color: '#FBBF24',
    softBg: 'rgba(251, 191, 36, 0.16)',
  },
  {
    id: 'grammar_vocab',
    label: 'Grammar & Vocab',
    shortLabel: 'Grammar',
    color: '#A78BFA',
    softBg: 'rgba(167, 139, 250, 0.16)',
  },
  {
    id: 'shadowing',
    label: 'Shadowing',
    shortLabel: 'Shadowing',
    color: '#FB7185',
    softBg: 'rgba(251, 113, 133, 0.16)',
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
  reading_intensive: CATEGORIES[3],
  sentence_mining: CATEGORIES[4],
  anki: CATEGORIES[5],
  grammar_vocab: CATEGORIES[6],
  shadowing: CATEGORIES[7],
  output: CATEGORIES[8],
};

export const MEDIA_TYPES: readonly MediaMeta[] = [
  { id: 'anime', get label() { return STRINGS.common.mediaLabels.anime; } },
  { id: 'drama_movie', get label() { return STRINGS.common.mediaLabels.drama_movie; } },
  { id: 'youtube', get label() { return STRINGS.common.mediaLabels.youtube; } },
  { id: 'livestream', get label() { return STRINGS.common.mediaLabels.livestream; } },
  { id: 'podcast', get label() { return STRINGS.common.mediaLabels.podcast; } },
  { id: 'audiobook', get label() { return STRINGS.common.mediaLabels.audiobook; } },
  { id: 'music', get label() { return STRINGS.common.mediaLabels.music; } },
  { id: 'manga', get label() { return STRINGS.common.mediaLabels.manga; } },
  { id: 'novel', get label() { return STRINGS.common.mediaLabels.novel; } },
  { id: 'article', get label() { return STRINGS.common.mediaLabels.article; } },
  { id: 'visual_novel', get label() { return STRINGS.common.mediaLabels.visual_novel; } },
  { id: 'game', get label() { return STRINGS.common.mediaLabels.game; } },
  { id: 'srs', get label() { return STRINGS.common.mediaLabels.srs; } },
  { id: 'conversation', get label() { return STRINGS.common.mediaLabels.conversation; } },
  { id: 'other', get label() { return STRINGS.common.mediaLabels.other; } },
] as const;

export const MEDIA_MAP: Record<MediaType, MediaMeta> = {
  anime: MEDIA_TYPES[0],
  drama_movie: MEDIA_TYPES[1],
  youtube: MEDIA_TYPES[2],
  livestream: MEDIA_TYPES[3],
  podcast: MEDIA_TYPES[4],
  audiobook: MEDIA_TYPES[5],
  music: MEDIA_TYPES[6],
  manga: MEDIA_TYPES[7],
  novel: MEDIA_TYPES[8],
  article: MEDIA_TYPES[9],
  visual_novel: MEDIA_TYPES[10],
  game: MEDIA_TYPES[11],
  srs: MEDIA_TYPES[12],
  conversation: MEDIA_TYPES[13],
  other: MEDIA_TYPES[14],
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

export interface ComprehensionLevelMeta {
  score: 1 | 2 | 3 | 4 | 5;
  percent: number;
  label: string;
  color: string;
}

export const COMPREHENSION_LEVELS: readonly ComprehensionLevelMeta[] = [
  { score: 1, percent: 20, get label() { return STRINGS.common.comprehension[1]; }, color: '#F87171' },
  { score: 2, percent: 40, get label() { return STRINGS.common.comprehension[2]; }, color: '#FB923C' },
  { score: 3, percent: 60, get label() { return STRINGS.common.comprehension[3]; }, color: '#FBBF24' },
  { score: 4, percent: 80, get label() { return STRINGS.common.comprehension[4]; }, color: '#38BDF8' },
  { score: 5, percent: 100, get label() { return STRINGS.common.comprehension[5]; }, color: '#34D399' },
] as const;

export function getComprehensionMeta(score?: number | null): ComprehensionLevelMeta | undefined {
  if (typeof score !== 'number' || !Number.isFinite(score)) return undefined;
  const rounded = Math.round(score);
  return COMPREHENSION_LEVELS.find((lvl) => lvl.score === rounded);
}
