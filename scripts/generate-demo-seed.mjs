import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toDateKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function addDays(base, delta) {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  d.setDate(d.getDate() + delta);
  return d;
}

function getIsoWeekKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((dt.getTime() - yearStart.getTime()) / 86_400_000) + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

const rand = seededRandom(20261229);
const now = new Date();
const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
const todayKey = toDateKey(today);

const JA_TITLES = [
  { title: 'Sousou no Frieren', category: 'listening_active', media: 'anime', activity: 'Tanpa Subtitle' },
  { title: 'Yuru Camp △', category: 'listening_active', media: 'anime', activity: 'Sub Bahasa Target' },
  { title: 'Nihongo con Teppei Z', category: 'listening_passive', media: 'podcast', activity: 'Freeflow Immersion' },
  { title: 'Yotsuba&! Vol. 1', category: 'reading', media: 'manga', activity: 'Freeflow Immersion' },
  { title: "Kiki's Delivery Service LN", category: 'reading_intensive', media: 'novel', activity: 'Lookup & Kamus' },
  { title: 'NHK News Web Easy', category: 'reading', media: 'article', activity: 'Lookup & Kamus' },
  { title: 'Jujutsu Kaisen S2', category: 'sentence_mining', media: 'anime', activity: 'Sentence Mining' },
  { title: 'Anki Core 2k/6k + Mining', category: 'anki', media: 'other', activity: 'Review Flashcard' },
  { title: 'Cure Dolly Grammar', category: 'grammar_vocab', media: 'youtube', activity: 'Sub Bahasa Target' },
  { title: 'Dogen Phonetics Shadowing', category: 'shadowing', media: 'youtube', activity: 'Shadowing' },
  { title: 'Jurnal Harian Jepang', category: 'output', media: 'other', activity: 'Latihan Bicara / Tulis' },
  { title: 'Midnight Diner: Tokyo Stories', category: 'listening_active', media: 'drama_movie', activity: 'Tanpa Subtitle' },
  { title: 'Konbini Ningen (Audiobook)', category: 'listening_passive', media: 'audiobook', activity: 'Freeflow Immersion' },
];

const EN_TITLES = [
  { title: 'Lex Fridman Podcast', category: 'listening_passive', media: 'podcast', activity: 'Freeflow Immersion' },
  { title: 'Atomic Habits', category: 'reading', media: 'novel', activity: 'Freeflow Immersion' },
  { title: 'MKBHD Deep Dive', category: 'listening_active', media: 'youtube', activity: 'Tanpa Subtitle' },
  { title: 'Anki Tech Vocab', category: 'anki', media: 'other', activity: 'Review Flashcard' },
];

const KO_TITLES = [
  { title: 'TTMIK Iyagi', category: 'listening_active', media: 'podcast', activity: 'Sub Bahasa Target' },
  { title: 'Reply 1988', category: 'listening_active', media: 'drama_movie', activity: 'Sub Bahasa Target' },
  { title: 'Naver Webtoon', category: 'reading', media: 'manga', activity: 'Lookup & Kamus' },
];

const NOTES_POOL = [
  'Alur percakapan mulai kerasa lebih natural.',
  'Menemukan 4 kalimat bagus untuk masuk Anki.',
  'Fokus penuh tanpa membuka kamus terlalu sering.',
  'Kosakata sehari-hari hampir semua tertangkap.',
  'Intonasi dan jeda pembicara lebih mudah diikuti.',
  'Sesi santai tapi tetap konsisten.',
  '',
  '',
];

const logs = [];
let logSeq = 1;

function pushLog({ date, hour, minute, language, template, durationMinutes, source, comprehension, notes }) {
  const dt = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute, 0, 0);
  const dateKey = toDateKey(dt);
  const id = `seed-log-${String(logSeq++).padStart(4, '0')}`;
  logs.push({
    id,
    category: template.category,
    media: template.media,
    durationMinutes,
    createdAt: dt.toISOString(),
    dateKey,
    language,
    title: template.title,
    activity: template.activity,
    notes: notes || undefined,
    source,
    verifiedLiveMinutes: source === 'live_timer' ? durationMinutes : undefined,
    comprehension,
  });
}

// 1. Today: 2 live_timer sessions totaling 75m (>100% of 60m goal)
pushLog({
  date: today,
  hour: 9,
  minute: 15,
  language: 'ja',
  template: JA_TITLES[0],
  durationMinutes: 45,
  source: 'live_timer',
  comprehension: 5,
  notes: 'Episode 18 Sousou no Frieren lancar banget tanpa pause.',
});
pushLog({
  date: today,
  hour: 18,
  minute: 30,
  language: 'ja',
  template: JA_TITLES[4],
  durationMinutes: 30,
  source: 'live_timer',
  comprehension: 4,
  notes: 'Bab 7 Kiki, hanya lookup 3 kanji baru.',
});

// 2. Last 180 days (daysAgo = 1..179)
// Days 1..34 => unbroken 35-day live_timer streak (including today) -> Inferno flame!
for (let daysAgo = 1; daysAgo <= 179; daysAgo++) {
  const date = addDays(today, -daysAgo);
  const inStreak = daysAgo <= 34;

  // Keep day 40 frozen (matching streakProtection.frozenDateKeys) and skip a few older days
  if (daysAgo === 40) continue;
  if (!inStreak && rand() < 0.28) continue;

  const sessionCount = inStreak ? (rand() < 0.52 ? 2 : 1) : (rand() < 0.35 ? 2 : 1);

  for (let s = 0; s < sessionCount; s++) {
    const rLang = rand();
    let language = 'ja';
    let template;
    if (rLang < 0.77) {
      language = 'ja';
      const idx =
        daysAgo <= 14 && s === 0
          ? Math.floor(rand() * 8)
          : Math.floor(rand() * JA_TITLES.length);
      template = JA_TITLES[idx];
    } else if (rLang < 0.92) {
      language = 'en';
      template = EN_TITLES[Math.floor(rand() * EN_TITLES.length)];
    } else {
      language = 'ko';
      template = KO_TITLES[Math.floor(rand() * KO_TITLES.length)];
    }

    const durationOptions = [15, 20, 25, 30, 35, 45, 50, 60];
    const durationMinutes =
      durationOptions[Math.floor(rand() * durationOptions.length)] +
      (inStreak && s === 0 && durationOptions[0] < 30 ? 15 : 0);

    // Progressive comprehension trend: ~2.3 six months ago -> ~4.5 recently
    const progress = Math.max(0, Math.min(1, (179 - daysAgo) / 179));
    const baseComp = 2 + progress * 2.4 + (rand() - 0.5) * 0.9;
    const comprehension = Math.max(1, Math.min(5, Math.round(baseComp)));

    const source = inStreak && s === 0 ? 'live_timer' : (rand() < 0.65 ? 'live_timer' : 'quick_log');
    const hour = s === 0 ? 19 + Math.floor(rand() * 3) : 12 + Math.floor(rand() * 4);
    const minute = Math.floor(rand() * 55);
    const note = NOTES_POOL[Math.floor(rand() * NOTES_POOL.length)];

    pushLog({
      date,
      hour,
      minute,
      language,
      template,
      durationMinutes: Math.min(75, durationMinutes),
      source,
      comprehension,
      notes: note,
    });
  }
}

// Sort newest first
logs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

const mediaLibrary = [
  {
    id: 'lib-frieren',
    title: 'Sousou no Frieren',
    language: 'ja',
    media: 'anime',
    category: 'listening_active',
    status: 'ongoing',
    totalUnits: 28,
    completedUnits: 18,
    unitLabel: 'ep',
    notes: 'Sangat enak untuk active listening, tempo dialog jernih.',
    createdAt: addDays(today, -32).toISOString(),
    updatedAt: today.toISOString(),
  },
  {
    id: 'lib-kiki',
    title: "Kiki's Delivery Service LN",
    language: 'ja',
    media: 'novel',
    category: 'reading_intensive',
    status: 'ongoing',
    totalUnits: 11,
    completedUnits: 7,
    unitLabel: 'bab',
    notes: 'Target selesai sebelum akhir bulan depan.',
    createdAt: addDays(today, -45).toISOString(),
    updatedAt: addDays(today, -1).toISOString(),
  },
  {
    id: 'lib-teppei',
    title: 'Nihongo con Teppei Z',
    language: 'ja',
    media: 'podcast',
    category: 'listening_passive',
    status: 'ongoing',
    totalUnits: 200,
    completedUnits: 142,
    unitLabel: 'ep',
    notes: 'Diputar tiap perjalanan pagi dan sore.',
    createdAt: addDays(today, -110).toISOString(),
    updatedAt: addDays(today, -2).toISOString(),
  },
  {
    id: 'lib-yotsuba',
    title: 'Yotsuba&! Vol. 1',
    language: 'ja',
    media: 'manga',
    category: 'reading',
    status: 'completed',
    totalUnits: 7,
    completedUnits: 7,
    unitLabel: 'ch',
    notes: 'Manga pertama yang tamat tanpa terjemahan!',
    createdAt: addDays(today, -120).toISOString(),
    updatedAt: addDays(today, -60).toISOString(),
  },
  {
    id: 'lib-yourname',
    title: 'Your Name (Kimi no Na wa)',
    language: 'ja',
    media: 'drama_movie',
    category: 'listening_active',
    status: 'completed',
    totalUnits: 1,
    completedUnits: 1,
    unitLabel: 'film',
    notes: 'Ditonton ulang dengan subtitle Jepang.',
    createdAt: addDays(today, -90).toISOString(),
    updatedAt: addDays(today, -88).toISOString(),
  },
  {
    id: 'lib-steinsgate',
    title: 'Steins;Gate',
    language: 'ja',
    media: 'anime',
    category: 'listening_active',
    status: 'paused',
    totalUnits: 24,
    completedUnits: 6,
    unitLabel: 'ep',
    notes: 'Banyak istilah sains, dijeda dulu sampai kosakata lebih kuat.',
    createdAt: addDays(today, -75).toISOString(),
    updatedAt: addDays(today, -28).toISOString(),
  },
];

const phrasebook = [
  {
    id: 'phr-01',
    sentence: '旅は道連れ世は情け。',
    meaning: 'Dalam perjalanan butuh teman, di dunia butuh saling menolong.',
    language: 'ja',
    media: 'anime',
    sourceTitle: 'Sousou no Frieren',
    status: 'review',
    autoAudio: true,
    exportedToAnki: true,
    createdAt: addDays(today, -2).toISOString(),
    updatedAt: today.toISOString(),
  },
  {
    id: 'phr-02',
    sentence: '知っていることと、できることは別だ。',
    meaning: 'Mengetahui sesuatu dan mampu melakukannya adalah hal berbeda.',
    language: 'ja',
    media: 'anime',
    sourceTitle: 'Sousou no Frieren',
    status: 'mastered',
    exportedToAnki: true,
    createdAt: addDays(today, -9).toISOString(),
    updatedAt: addDays(today, -3).toISOString(),
  },
  {
    id: 'phr-03',
    sentence: '少しずつでも前に進めばいい。',
    meaning: 'Tidak apa-apa sedikit demi sedikit asal terus melangkah maju.',
    language: 'ja',
    media: 'novel',
    sourceTitle: "Kiki's Delivery Service LN",
    status: 'new',
    exportedToAnki: false,
    createdAt: addDays(today, -1).toISOString(),
    updatedAt: addDays(today, -1).toISOString(),
  },
  {
    id: 'phr-04',
    sentence: 'やっぱり現場で聞くと違うね。',
    meaning: 'Benar juga, rasanya beda kalau dengar langsung di lapangan.',
    language: 'ja',
    media: 'podcast',
    sourceTitle: 'Nihongo con Teppei Z',
    status: 'review',
    exportedToAnki: false,
    createdAt: addDays(today, -5).toISOString(),
    updatedAt: addDays(today, -4).toISOString(),
  },
  {
    id: 'phr-05',
    sentence: '気楽にいこうよ、まだ時間はある。',
    meaning: 'Santai saja, waktunya masih ada kok.',
    language: 'ja',
    media: 'anime',
    sourceTitle: 'Yuru Camp △',
    status: 'mastered',
    exportedToAnki: true,
    createdAt: addDays(today, -18).toISOString(),
    updatedAt: addDays(today, -10).toISOString(),
  },
  {
    id: 'phr-06',
    sentence: '言われてみれば確かにそうだ。',
    meaning: 'Kalau dipikir-pikir setelah kamu bilang, memang benar begitu.',
    language: 'ja',
    media: 'drama_movie',
    sourceTitle: 'Midnight Diner',
    status: 'review',
    exportedToAnki: true,
    createdAt: addDays(today, -7).toISOString(),
    updatedAt: addDays(today, -2).toISOString(),
  },
  {
    id: 'phr-07',
    sentence: '今日はちょっと早めにあがるね。',
    meaning: 'Hari ini aku pulang agak lebih awal ya.',
    language: 'ja',
    media: 'drama_movie',
    sourceTitle: 'Midnight Diner',
    status: 'new',
    exportedToAnki: false,
    createdAt: today.toISOString(),
    updatedAt: today.toISOString(),
  },
  {
    id: 'phr-08',
    sentence: '無理しないで、自分のペースでやって。',
    meaning: 'Jangan memaksakan diri, lakukan sesuai ritmemu sendiri.',
    language: 'ja',
    media: 'manga',
    sourceTitle: 'Yotsuba&! Vol. 1',
    status: 'mastered',
    exportedToAnki: true,
    createdAt: addDays(today, -25).toISOString(),
    updatedAt: addDays(today, -12).toISOString(),
  },
  {
    id: 'phr-09',
    sentence: 'You do not rise to the level of your goals; you fall to the level of your systems.',
    meaning: 'Kamu tidak naik setinggi tujuanmu, tapi turun sebatas sistem kebiasaanmu.',
    language: 'en',
    media: 'novel',
    sourceTitle: 'Atomic Habits',
    status: 'review',
    exportedToAnki: false,
    createdAt: addDays(today, -14).toISOString(),
    updatedAt: addDays(today, -6).toISOString(),
  },
  {
    id: 'phr-10',
    sentence: 'Clarity comes from action, not just planning.',
    meaning: 'Kejelasan datang dari tindakan, bukan sekadar perencanaan.',
    language: 'en',
    media: 'podcast',
    sourceTitle: 'Lex Fridman Podcast',
    status: 'new',
    exportedToAnki: false,
    createdAt: addDays(today, -3).toISOString(),
    updatedAt: addDays(today, -3).toISOString(),
  },
];

const challenges = [
  {
    id: 'chl-anime-sprint',
    title: 'Sprint 25 Jam Anime',
    type: 'hours',
    targetValue: 1500,
    language: 'ja',
    category: 'listening_active',
    startDateKey: toDateKey(addDays(today, -10)),
    endDateKey: toDateKey(addDays(today, 5)),
    createdAt: addDays(today, -10).toISOString(),
  },
  {
    id: 'chl-reading-days',
    title: 'Konsisten 14 Hari Baca Novel',
    type: 'active_days',
    targetValue: 14,
    language: 'ja',
    category: 'reading_intensive',
    startDateKey: toDateKey(addDays(today, -8)),
    endDateKey: toDateKey(addDays(today, 6)),
    createdAt: addDays(today, -8).toISOString(),
  },
  {
    id: 'chl-nov-streak',
    title: 'Tantangan 20 Hari Aktif Bulan Lalu',
    type: 'active_days',
    targetValue: 20,
    language: 'all',
    category: 'all',
    startDateKey: toDateKey(addDays(today, -45)),
    endDateKey: toDateKey(addDays(today, -15)),
    createdAt: addDays(today, -45).toISOString(),
  },
];

const weeklyReflections = [0, 7, 14, 21].map((daysBack, idx) => {
  const refDate = addDays(today, -daysBack);
  const weekKey = getIsoWeekKey(toDateKey(refDate));
  const entries = [
    {
      easierNow: 'Dialog santai di Sousou no Frieren & podcast Teppei sekarang hampir 85% tertangkap tanpa subtitle.',
      nextWeekGoal: 'Pertahankan streak 40 hari dan tamatkan bab 9 Kiki LN.',
    },
    {
      easierNow: 'Kecepatan baca manga Yotsuba&! dan artikel NHK News Easy meningkat tanpa sering berhenti.',
      nextWeekGoal: 'Tambah 10 kalimat mining per minggu dan rutinkan shadowing 10 menit.',
    },
    {
      easierNow: 'Lebih peka menangkap nuansa sopan-santai (keigo ringan) di drama Jepang.',
      nextWeekGoal: 'Kurangi ketergantungan pada lookup saat sesi Extensive Reading.',
    },
    {
      easierNow: 'Mulai nyaman mendengar podcast Jepang sambil aktivitas ringan tanpa kehilangan konteks.',
      nextWeekGoal: 'Bangun ritme sesi Live Timer pagi sebelum bekerja.',
    },
  ];
  return {
    id: `refl-${idx + 1}`,
    weekKey,
    language: 'ja',
    easierNow: entries[idx].easierNow,
    nextWeekGoal: entries[idx].nextWeekGoal,
    createdAt: refDate.toISOString(),
    updatedAt: refDate.toISOString(),
  };
});

const paceGoals = {
  weeklyTargetMinutes: 420,
  monthlyTargetMinutes: 1800,
  customGoals: [
    {
      id: 'cg-jlpt-n2',
      title: 'Target 100 Jam Listening JLPT N2',
      targetMinutes: 6000,
      language: 'ja',
      deadlineDateKey: toDateKey(addDays(today, 90)),
      createdAt: addDays(today, -60).toISOString(),
    },
    {
      id: 'cg-light-novel',
      title: 'Baca 30 Jam Light Novel',
      targetMinutes: 1800,
      language: 'ja',
      deadlineDateKey: toDateKey(addDays(today, 45)),
      createdAt: addDays(today, -30).toISOString(),
    },
  ],
};

const state = {
  schemaVersion: 2,
  logs,
  dailyGoalMinutes: 60,
  dailyGoalsByLanguage: {
    ja: 60,
    en: 30,
    ko: 20,
  },
  userName: 'Naufal',
  avatarUri: null,
  equippedTitleId: 'streak_30',
  selectedLanguage: 'ja',
  settings: {
    notificationPermission: 'granted',
    dailyReminderEnabled: true,
    notificationTime: '20:00',
    theme: 'dark',
    endOfDayHour: 4,
    focusDndEnabled: true,
    timerSoundEnabled: true,
    mediaAutoDetectEnabled: true,
  },
  onboardingCompleted: true,
  authMode: 'offline',
  completedMissionsByDate: {
    [todayKey]: ['mission_listen_no_sub', 'mission_mine_3_cards'],
  },
  paceGoals,
  mediaLibrary,
  phrasebook,
  streakProtection: {
    restWeekdays: [0],
    frozenDateKeys: [toDateKey(addDays(today, -40))],
    monthlyFreezeQuota: 2,
  },
  challenges,
  weeklyReflections,
};

const envelope = {
  app: 'KotoLog',
  formatVersion: 1,
  exportedAt: now.toISOString(),
  state,
};

const outPath = resolve(process.cwd(), 'kotolog-demo-seed.json');
writeFileSync(outPath, JSON.stringify(envelope, null, 2), 'utf8');

console.log(
  JSON.stringify(
    {
      outPath,
      todayKey,
      logs: logs.length,
      mediaLibrary: mediaLibrary.length,
      phrasebook: phrasebook.length,
      challenges: challenges.length,
      weeklyReflections: weeklyReflections.length,
      customGoals: paceGoals.customGoals.length,
    },
    null,
    2,
  ),
);
