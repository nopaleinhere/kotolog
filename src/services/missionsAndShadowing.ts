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
  {
    id: 'mission_news_headline',
    title: 'Pahami 3 Judul Berita Asli',
    description: 'Buka portal berita bahasa target lalu pahami inti dari 3 headline terbaru hari ini.',
    durationMinutes: 10,
    category: 'reading_intensive',
    media: 'article',
  },
  {
    id: 'mission_yt_no_pause',
    title: 'Tonton 1 Video YouTube Utuh',
    description: 'Pilih 1 video pendek (8–15 menit) dan tonton sampai habis tanpa pause.',
    durationMinutes: 15,
    category: 'listening_active',
    media: 'youtube',
  },
  {
    id: 'mission_read_comments',
    title: 'Jelajahi Komentar Native',
    description: 'Baca 15–20 komentar asli di YouTube/medsos untuk mengenal slang dan gaya santai.',
    durationMinutes: 10,
    category: 'reading',
    media: 'article',
  },
  {
    id: 'mission_shadow_podcast',
    title: 'Shadowing Pembuka Podcast',
    description: 'Rekam ulang 30 detik intro podcast favoritmu dan bandingkan tempo bicaranya.',
    durationMinutes: 10,
    category: 'shadowing',
    media: 'podcast',
  },
  {
    id: 'mission_passive_chores',
    title: 'Audio Pasif Saat Aktivitas',
    description: 'Putar podcast atau audio favorit sambil merapikan kamar, olahraga, atau perjalanan.',
    durationMinutes: 20,
    category: 'listening_passive',
    media: 'podcast',
  },
  {
    id: 'mission_game_dialog',
    title: 'Main Game Bahasa Target',
    description: 'Ubah bahasa 1 sesi game atau visual novel selama 20 menit dan ikuti dialognya.',
    durationMinutes: 20,
    category: 'reading',
    media: 'game',
  },
  {
    id: 'mission_translate_thought',
    title: 'Ubah 5 Pikiran Spontan',
    description: 'Setiap kali terpikir sesuatu hari ini, ucapkan versi bahasa targetnya dalam hati/lisan.',
    durationMinutes: 5,
    category: 'output',
    media: 'conversation',
  },
  {
    id: 'mission_recap_episode',
    title: 'Rangkum 1 Episode dalam 2 Kalimat',
    description: 'Setelah menonton, ceritakan ulang alur cerita dalam 2 kalimat sederhana.',
    durationMinutes: 10,
    category: 'output',
    media: 'anime',
  },
  {
    id: 'mission_novel_page',
    title: 'Baca 2 Halaman Novel',
    description: 'Fokus membaca 2 halaman buku atau light novel sambil menandai 2 kata baru saja.',
    durationMinutes: 15,
    category: 'reading_intensive',
    media: 'novel',
  },
  {
    id: 'mission_voice_memo',
    title: 'Rekam Cerita 1 Menit',
    description: 'Buka Shadowing Lab dan rekam cerita bebas 1 menit tentang hari ini lalu evaluasi.',
    durationMinutes: 5,
    category: 'shadowing',
    media: 'conversation',
  },
  {
    id: 'mission_device_menu',
    title: 'Eksplorasi UI Bahasa Target',
    description: 'Gunakan aplikasi atau situs favorit dalam bahasa target dan kenali 5 istilah menu baru.',
    durationMinutes: 10,
    category: 'grammar_vocab',
    media: 'other',
  },
  {
    id: 'mission_drama_scene',
    title: 'Ulangi 1 Adegan Drama 2×',
    description: 'Tonton 1 klip drama pendek dengan subtitle target, lalu ulangi sekali tanpa subtitle.',
    durationMinutes: 15,
    category: 'listening_active',
    media: 'drama_movie',
  },
  {
    id: 'mission_anki_review',
    title: 'Selesaikan Review Kartu SRS',
    description: 'Habiskan antrean review Anki hari ini tanpa menunda sebelum malam.',
    durationMinutes: 15,
    category: 'anki',
    media: 'srs',
  },
  {
    id: 'mission_pitch_mimic',
    title: 'Latih 5 Ekspresi Emosi',
    description: 'Tirukan 5 ekspresi kaget, senang, atau ragu dari karakter native lewat rekaman suara.',
    durationMinutes: 10,
    category: 'shadowing',
    media: 'anime',
  },
  {
    id: 'mission_chat_native',
    title: 'Balas 1 Pesan / Forum Asli',
    description: 'Kirim 1 komentar atau balasan singkat dalam bahasa target di komunitas yang kamu ikuti.',
    durationMinutes: 10,
    category: 'output',
    media: 'article',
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
 * Deterministically picks 3 distinct daily missions for a given dateKey, language,
 * and optional rerollSeed (tapping "Acak Misi" increments rerollSeed for fresh variety).
 */
export function getDailyMissions(
  dateKey: string,
  language: LanguageCode,
  rerollSeed = 0,
): ImmersionMission[] {
  const seed = hashString(`${dateKey}:${language}:r${rerollSeed}`);
  const indices = MISSION_POOL.map((_, idx) => idx);
  let state = seed || 1;
  for (let i = indices.length - 1; i > 0; i--) {
    state = Math.imul(state ^ (state >>> 15), 2246822507);
    state = Math.imul(state ^ (state >>> 13), 3266489909);
    const r = ((state ^ (state >>> 16)) >>> 0) % (i + 1);
    const tmp = indices[i];
    indices[i] = indices[r];
    indices[r] = tmp;
  }
  return indices.slice(0, 3).map((idx) => MISSION_POOL[idx]);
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
  rerollSeed = 0,
): DailyMissionProgress {
  const missions = getDailyMissions(dateKey, language, rerollSeed);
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
