import { MEDIA_MAP } from '../../../shared/constants/immersion';
import { filterLogsByLanguage } from '../../../shared/services/analytics';
import type {
  ImmersionLog,
  LanguageCode,
  MediaType,
  RefoldCategoryItem,
} from '../../../shared/types/immersion';

export interface RefoldStageInfo {
  code: string;
  title: string;
  targetActivePct: number;
  targetPassivePct: number;
}

export interface PeakHourBlockInsight {
  id: 'morning' | 'afternoon' | 'evening' | 'night';
  label: string;
  rangeLabel: string;
  minutes: number;
  sessions: number;
  sharePercent: number;
}

export interface MediaComprehensionInsight {
  media: MediaType;
  label: string;
  avgPercent: number;
  sessions: number;
}

export interface ActivePassiveBalance {
  activeMinutes: number;
  passiveMinutes: number;
  activePercent: number;
  passivePercent: number;
}

export interface SmartInsightsSummary {
  totalSessions: number;
  totalMinutes: number;
  totalHours: number;
  refoldStage: RefoldStageInfo;
  peakHourBlock: PeakHourBlockInsight | null;
  topComprehensionMedia: MediaComprehensionInsight | null;
  challengingMedia: MediaComprehensionInsight | null;
  activePassive: ActivePassiveBalance;
  recommendations: string[];
}

const PASSIVE_CATEGORIES = new Set<string>(['listening_passive']);

function resolveRefoldStage(totalHours: number): RefoldStageInfo {
  if (totalHours < 30) {
    return {
      code: 'Stage 1A',
      title: 'Pondasi Kebiasaan',
      targetActivePct: 50,
      targetPassivePct: 50,
    };
  }
  if (totalHours < 100) {
    return {
      code: 'Stage 1B',
      title: 'Bangun Kosakata Inti',
      targetActivePct: 55,
      targetPassivePct: 45,
    };
  }
  if (totalHours < 300) {
    return {
      code: 'Stage 2A',
      title: 'Transisi Konten Asli',
      targetActivePct: 60,
      targetPassivePct: 40,
    };
  }
  if (totalHours < 600) {
    return {
      code: 'Stage 2B',
      title: 'Mining & Pendalaman',
      targetActivePct: 65,
      targetPassivePct: 35,
    };
  }
  if (totalHours < 1000) {
    return {
      code: 'Stage 2C',
      title: 'Kefasihan Pemahaman',
      targetActivePct: 65,
      targetPassivePct: 35,
    };
  }
  return {
    code: 'Stage 3+',
    title: 'Aktivasi & Output',
    targetActivePct: 70,
    targetPassivePct: 30,
  };
}

function getHourBlockId(hour: number): 'morning' | 'afternoon' | 'evening' | 'night' {
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 15) return 'afternoon';
  if (hour >= 15 && hour < 19) return 'evening';
  return 'night';
}

const HOUR_BLOCK_META: Record<
  'morning' | 'afternoon' | 'evening' | 'night',
  { label: string; rangeLabel: string }
> = {
  morning: { label: 'Pagi', rangeLabel: '05–11' },
  afternoon: { label: 'Siang', rangeLabel: '11–15' },
  evening: { label: 'Sore', rangeLabel: '15–19' },
  night: { label: 'Malam', rangeLabel: '19–05' },
};

export function computeSmartInsights(
  logs: readonly ImmersionLog[],
  language?: LanguageCode,
  refoldCategories?: readonly RefoldCategoryItem[],
): SmartInsightsSummary {
  const scoped = language ? filterLogsByLanguage(logs, language) : logs;
  const totalSessions = scoped.length;
  const totalMinutes = scoped.reduce((sum, l) => sum + l.durationMinutes, 0);
  const totalHours = Number((totalMinutes / 60).toFixed(1));
  const refoldStage = resolveRefoldStage(totalHours);

  if (totalSessions === 0) {
    return {
      totalSessions: 0,
      totalMinutes: 0,
      totalHours: 0,
      refoldStage,
      peakHourBlock: null,
      topComprehensionMedia: null,
      challengingMedia: null,
      activePassive: {
        activeMinutes: 0,
        passiveMinutes: 0,
        activePercent: 0,
        passivePercent: 0,
      },
      recommendations: [
        'Mulai dengan 1 sesi Active Listening singkat (15–25 menit) hari ini untuk membaca pola jam produktifmu.',
        'Isi skor Comprehension Pulse (20%–100%) di akhir sesi agar rekomendasi media makin akurat.',
      ],
    };
  }

  // 1. Peak hour block analysis
  const blockTotals = new Map<
    'morning' | 'afternoon' | 'evening' | 'night',
    { minutes: number; sessions: number }
  >();
  for (const log of scoped) {
    const dt = new Date(log.createdAt);
    const hour = Number.isNaN(dt.getTime()) ? 20 : dt.getHours();
    const id = getHourBlockId(hour);
    const curr = blockTotals.get(id) ?? { minutes: 0, sessions: 0 };
    curr.minutes += log.durationMinutes;
    curr.sessions += 1;
    blockTotals.set(id, curr);
  }

  let peakHourBlock: PeakHourBlockInsight | null = null;
  for (const [id, agg] of blockTotals.entries()) {
    if (!peakHourBlock || agg.minutes > peakHourBlock.minutes) {
      peakHourBlock = {
        id,
        label: HOUR_BLOCK_META[id].label,
        rangeLabel: HOUR_BLOCK_META[id].rangeLabel,
        minutes: agg.minutes,
        sessions: agg.sessions,
        sharePercent: totalMinutes > 0 ? Math.round((agg.minutes / totalMinutes) * 100) : 0,
      };
    }
  }

  // 2. Comprehension Pulse ranking by media
  const compMap = new Map<MediaType, { sum: number; count: number }>();
  for (const log of scoped) {
    if (
      typeof log.comprehension === 'number' &&
      Number.isFinite(log.comprehension) &&
      log.comprehension >= 1 &&
      log.comprehension <= 5
    ) {
      const curr = compMap.get(log.media) ?? { sum: 0, count: 0 };
      curr.sum += log.comprehension;
      curr.count += 1;
      compMap.set(log.media, curr);
    }
  }

  const rankedMedia: MediaComprehensionInsight[] = Array.from(compMap.entries())
    .map(([media, agg]) => ({
      media,
      label: MEDIA_MAP[media]?.label ?? media,
      avgPercent: Math.round((agg.sum / agg.count) * 20),
      sessions: agg.count,
    }))
    .sort((a, b) => b.avgPercent - a.avgPercent || b.sessions - a.sessions);

  const topComprehensionMedia = rankedMedia[0] ?? null;
  const challengingMedia =
    rankedMedia.length >= 2 ? rankedMedia[rankedMedia.length - 1] : null;

  // 3. Active vs Passive balance
  let activeMinutes = 0;
  let passiveMinutes = 0;
  const passiveIds = new Set(PASSIVE_CATEGORIES);
  if (refoldCategories) {
    for (const cat of refoldCategories) {
      if (cat.title.toLowerCase().includes('passive')) {
        passiveIds.add(cat.id);
      }
    }
  }
  for (const log of scoped) {
    if (passiveIds.has(log.category)) {
      passiveMinutes += log.durationMinutes;
    } else {
      activeMinutes += log.durationMinutes;
    }
  }
  const activePercent = totalMinutes > 0 ? Math.round((activeMinutes / totalMinutes) * 100) : 0;
  const passivePercent = totalMinutes > 0 ? Math.max(0, 100 - activePercent) : 0;

  // 4. Actionable Refold recommendations
  const recommendations: string[] = [];

  if (peakHourBlock) {
    recommendations.push(
      `Waktu paling produktifmu ada di ${peakHourBlock.label} (${peakHourBlock.rangeLabel}) dengan porsi ${peakHourBlock.sharePercent}% total durasi. Jadwalkan sesi Active Immersion di jam ini.`,
    );
  }

  const diffFromTarget = activePercent - refoldStage.targetActivePct;
  if (diffFromTarget < -15) {
    recommendations.push(
      `Imersi aktifmu (${activePercent}%) masih di bawah target ${refoldStage.code} (${refoldStage.targetActivePct}%). Tambah 1 sesi fokus tanpa gangguan (Active Listening / Intensive Reading).`,
    );
  } else if (diffFromTarget > 20 && totalMinutes >= 120) {
    recommendations.push(
      `Rasio aktifmu sangat tinggi (${activePercent}%). Selipkan Passive Listening saat aktivitas santai agar telinga tetap terpapar bahasa secara ringan.`,
    );
  } else {
    recommendations.push(
      `Keseimbangan Active (${activePercent}%) vs Passive (${passivePercent}%) sudah selaras dengan target ${refoldStage.code} (${refoldStage.title}). Pertahankan ritme ini!`,
    );
  }

  if (topComprehensionMedia) {
    if (topComprehensionMedia.avgPercent >= 75) {
      recommendations.push(
        `Pemahaman tertinggi ada di ${topComprehensionMedia.label} (${topComprehensionMedia.avgPercent}%). Media ini cocok untuk Sentence Mining i+1 atau naikkan sedikit tingkat tantangannya.`,
      );
    } else if (challengingMedia && challengingMedia.avgPercent < 50) {
      recommendations.push(
        `${challengingMedia.label} masih terasa menantang (${challengingMedia.avgPercent}%). Gunakan ${topComprehensionMedia.label} (${topComprehensionMedia.avgPercent}%) untuk sesi utama agar tetap nyaman.`,
      );
    } else {
      recommendations.push(
        `Fokuskan sebagian besar sesi pada ${topComprehensionMedia.label} (${topComprehensionMedia.avgPercent}%) karena tingkat pemahamannya paling optimal saat ini.`,
      );
    }
  } else {
    recommendations.push(
      'Catat skor Comprehension Pulse setelah selesai sesi agar KotoLog bisa merekomendasikan media yang paling pas untuk levelmu.',
    );
  }

  return {
    totalSessions,
    totalMinutes,
    totalHours,
    refoldStage,
    peakHourBlock,
    topComprehensionMedia,
    challengingMedia,
    activePassive: {
      activeMinutes,
      passiveMinutes,
      activePercent,
      passivePercent,
    },
    recommendations: recommendations.slice(0, 3),
  };
}
