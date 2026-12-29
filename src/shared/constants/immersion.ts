import flagAr from '../../assets/flags/flag-ar.png';
import flagDe from '../../assets/flags/flag-de.png';
import flagEn from '../../assets/flags/flag-en.png';
import flagEs from '../../assets/flags/flag-es.png';
import flagFr from '../../assets/flags/flag-fr.png';
import flagJa from '../../assets/flags/flag-ja.png';
import flagKo from '../../assets/flags/flag-ko.png';
import flagZh from '../../assets/flags/flag-zh.png';
import type {
  CategoryMeta,
  ImmersionCategory,
  LanguageCode,
  LanguageMeta,
  MediaMeta,
  MediaType,
  Milestone,
} from '../types/immersion';

export const DEFAULT_DAILY_GOAL_MINUTES = 60;
export const DEFAULT_LANGUAGE: LanguageCode = 'ja';
export const DEFAULT_COUNTDOWN_MINUTES = 25;

export const DAILY_GOAL_OPTIONS = [30, 60, 90, 120] as const;

export const QUICK_DURATION_PRESETS = [15, 30, 45, 60, 90] as const;

export const COUNTDOWN_PRESETS = [15, 25, 30, 45, 60] as const;

export const COUNTDOWN_INCREMENT_OPTIONS = [5, 10, 15] as const;

export const LANGUAGES: readonly LanguageMeta[] = [
  {
    id: 'ja',
    label: 'Jepang',
    flag: flagJa,
    nativeLabel: '日本語',
    color: '#38BDF8',
    softBg: 'rgba(56, 189, 248, 0.16)',
  },
  {
    id: 'en',
    label: 'Inggris',
    flag: flagEn,
    nativeLabel: 'English',
    color: '#60A5FA',
    softBg: 'rgba(96, 165, 250, 0.16)',
  },
  {
    id: 'ko',
    label: 'Korea',
    flag: flagKo,
    nativeLabel: '한국어',
    color: '#A78BFA',
    softBg: 'rgba(167, 139, 250, 0.16)',
  },
  {
    id: 'zh',
    label: 'Mandarin',
    flag: flagZh,
    nativeLabel: '中文',
    color: '#F87171',
    softBg: 'rgba(248, 113, 113, 0.16)',
  },
  {
    id: 'es',
    label: 'Spanyol',
    flag: flagEs,
    nativeLabel: 'Español',
    color: '#FBBF24',
    softBg: 'rgba(251, 191, 36, 0.16)',
  },
  {
    id: 'de',
    label: 'Jerman',
    flag: flagDe,
    nativeLabel: 'Deutsch',
    color: '#34D399',
    softBg: 'rgba(52, 211, 153, 0.16)',
  },
  {
    id: 'fr',
    label: 'Prancis',
    flag: flagFr,
    nativeLabel: 'Français',
    color: '#F472B6',
    softBg: 'rgba(244, 114, 182, 0.16)',
  },
  {
    id: 'ar',
    label: 'Arab',
    flag: flagAr,
    nativeLabel: 'العربية',
    color: '#2DD4BF',
    softBg: 'rgba(45, 212, 191, 0.16)',
  },
] as const;

export const LANGUAGE_MAP: Record<LanguageCode, LanguageMeta> = {
  ja: LANGUAGES[0],
  en: LANGUAGES[1],
  ko: LANGUAGES[2],
  zh: LANGUAGES[3],
  es: LANGUAGES[4],
  de: LANGUAGES[5],
  fr: LANGUAGES[6],
  ar: LANGUAGES[7],
};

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
  { id: 'anime', label: 'Anime' },
  { id: 'drama_movie', label: 'Drama / Film' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'livestream', label: 'Livestream / VTuber' },
  { id: 'podcast', label: 'Podcast' },
  { id: 'audiobook', label: 'Audiobook' },
  { id: 'music', label: 'Musik / Lirik' },
  { id: 'manga', label: 'Manga / Webtoon' },
  { id: 'novel', label: 'Novel / Light Novel' },
  { id: 'article', label: 'Artikel / Berita' },
  { id: 'visual_novel', label: 'Visual Novel' },
  { id: 'game', label: 'Video Game' },
  { id: 'srs', label: 'Anki Deck' },
  { id: 'conversation', label: 'Percakapan / Chat' },
  { id: 'other', label: 'Lainnya' },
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
  { score: 1, percent: 20, label: 'Samar', color: '#F87171' },
  { score: 2, percent: 40, label: 'Sebagian', color: '#FB923C' },
  { score: 3, percent: 60, label: 'Cukup', color: '#FBBF24' },
  { score: 4, percent: 80, label: 'Paham', color: '#38BDF8' },
  { score: 5, percent: 100, label: 'Sangat Paham', color: '#34D399' },
] as const;

export function getComprehensionMeta(score?: number | null): ComprehensionLevelMeta | undefined {
  if (typeof score !== 'number' || !Number.isFinite(score)) return undefined;
  const rounded = Math.round(score);
  return COMPREHENSION_LEVELS.find((lvl) => lvl.score === rounded);
}
