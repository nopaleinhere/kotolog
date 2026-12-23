import type { ImmersionCategory, LanguageCode, MediaType } from '../types/immersion';

export interface ImmersionMission {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  category: ImmersionCategory;
  media: MediaType;
}

export const MISSION_POOL: readonly ImmersionMission[] = [
  {
    id: 'mission_read_no_dict',
    title: 'Baca Artikel / Menu Tanpa Kamus',
    description: 'Baca 1 artikel pendek, postingan, atau menu asli tanpa membuka kamus selama 10 menit.',
    durationMinutes: 10,
    category: 'reading',
    media: 'article',
  },
  {
    id: 'mission_shadow_dialogue',
    title: 'Shadowing Dialog Native',
    description: 'Tirukan intonasi dan ritme 1 adegan pendek (1–2 menit) menggunakan Shadowing Voice Lab.',
    durationMinutes: 10,
    category: 'shadowing',
    media: 'anime',
  },
  {
    id: 'mission_listen_no_sub',
    title: 'Dengar Tanpa Subtitle',
    description: 'Tonton video atau dengarkan podcast asli selama 15 menit tanpa subtitle sama sekali.',
    durationMinutes: 15,
    category: 'listening_active',
    media: 'podcast',
  },
  {
    id: 'mission_speak_10_phrases',
    title: 'Ucapkan 10 Frasa Nyata',
    description: 'Pilih 10 kalimat yang sering dipakai sehari-hari dan ucapkan keras-keras dengan jelas.',
    durationMinutes: 10,
    category: 'output',
    media: 'conversation',
  },
  {
    id: 'mission_diary_3_sentences',
    title: 'Tulis 3 Kalimat Hari Ini',
    description: 'Ceritakan aktivitas atau perasaan hari ini dalam 3 kalimat di bahasa target.',
    durationMinutes: 10,
    category: 'output',
    media: 'other',
  },
  {
    id: 'mission_mine_3_cards',
    title: 'Kumpulkan 3 Kalimat Baru',
    description: 'Catat 3 kalimat menarik dari konten hari ini lalu kirim ke AnkiDroid.',
    durationMinutes: 15,
    category: 'sentence_mining',
    media: 'youtube',
  },
  {
    id: 'mission_read_comic',
    title: 'Baca 1 Chapter Komik / Manga',
    description: 'Nikmati bacaan bergambar untuk menyerap bahasa percakapan alami.',
    durationMinutes: 20,
    category: 'reading',
    media: 'manga',
  },
  {
    id: 'mission_think_target',
    title: 'Monolog 5 Menit',
    description: 'Deskripsikan benda di sekitarmu atau rencanamu besok secara lisan dalam bahasa target.',
    durationMinutes: 5,
    category: 'output',
    media: 'conversation',
  },
  {
    id: 'mission_music_lyrics',
    title: 'Pahami 1 Lagu Favorit',
    description: 'Dengarkan 1 lagu sambil mengikuti lirik aslinya dan pahami maknanya.',
    durationMinutes: 10,
    category: 'listening_active',
    media: 'music',
  },
] as const;

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Deterministically picks 3 distinct daily missions for a given dateKey and language.
 */
export function getDailyMissions(
  dateKey: string,
  language: LanguageCode,
): ImmersionMission[] {
  const seed = hashString(`${dateKey}:${language}`);
  const picked: ImmersionMission[] = [];
  const used = new Set<number>();
  let cursor = seed % MISSION_POOL.length;
  while (picked.length < 3 && used.size < MISSION_POOL.length) {
    if (!used.has(cursor)) {
      used.add(cursor);
      picked.push(MISSION_POOL[cursor]);
    }
    cursor = (cursor + 2) % MISSION_POOL.length;
  }
  return picked;
}

export interface DailyMissionProgress {
  missions: ImmersionMission[];
  completedIds: string[];
  completedCount: number;
  totalCount: number;
  percent: number;
}

export function getDailyMissionProgress(
  dateKey: string,
  language: LanguageCode,
  completedByDate: Record<string, string[]> | undefined,
): DailyMissionProgress {
  const missions = getDailyMissions(dateKey, language);
  const completedIds = completedByDate?.[dateKey] ?? [];
  const completedCount = missions.filter((m) => completedIds.includes(m.id)).length;
  const totalCount = missions.length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  return { missions, completedIds, completedCount, totalCount, percent };
}

export function formatAudioSeconds(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}
