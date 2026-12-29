import type { ImmersionCategory, MediaType } from '../../../shared/types/immersion';

export interface DetectedMediaSession {
  active: boolean;
  title: string;
  artist: string;
  packageName: string;
  isPlaying: boolean;
  durationSeconds: number;
  positionSeconds: number;
}

export interface MappedDetectedMedia {
  appLabel: string;
  displayTitle: string;
  media: MediaType;
  category: ImmersionCategory;
  suggestedMinutes: number;
}

export function formatDetectedTitle(title: string, artist: string): string {
  const t = title.trim();
  const a = artist.trim();
  if (t && a && !t.toLowerCase().includes(a.toLowerCase())) {
    return `${t} — ${a}`;
  }
  return t || a;
}

export function estimateDetectedMinutes(
  durationSeconds: number,
  positionSeconds: number,
): number {
  const chosen =
    positionSeconds >= 60 ? positionSeconds : durationSeconds > 0 ? durationSeconds : 0;
  if (chosen <= 0) return 15;
  return Math.max(1, Math.min(480, Math.round(chosen / 60)));
}

export function mapDetectedMediaToImmersion(
  session: DetectedMediaSession,
): MappedDetectedMedia {
  const pkg = session.packageName.toLowerCase();
  const combinedText = `${session.title} ${session.artist}`.toLowerCase();
  const isPodcastHint =
    pkg.includes('podcast') ||
    pkg.includes('pocketcasts') ||
    /\b(podcast|episode|ep\.?\s*\d+)\b/i.test(combinedText);

  let appLabel = 'Media Player';
  let media: MediaType = 'other';
  const category: ImmersionCategory = 'listening_active';

  if (pkg.includes('youtube') || pkg.includes('newpipe') || pkg.includes('revanced')) {
    appLabel = 'YouTube';
    media = 'youtube';
  } else if (pkg.includes('spotify')) {
    appLabel = isPodcastHint ? 'Spotify Podcast' : 'Spotify';
    media = isPodcastHint ? 'podcast' : 'music';
  } else if (pkg.includes('podcast') || pkg.includes('pocketcasts')) {
    appLabel = 'Podcast';
    media = 'podcast';
  } else if (pkg.includes('music')) {
    appLabel = 'Musik';
    media = isPodcastHint ? 'podcast' : 'music';
  } else if (
    pkg.includes('crunchyroll') ||
    pkg.includes('bilibili') ||
    pkg.includes('aniyomi') ||
    pkg.includes('vlc') ||
    pkg.includes('mxtech') ||
    pkg.includes('mpv')
  ) {
    appLabel = pkg.includes('crunchyroll')
      ? 'Crunchyroll'
      : pkg.includes('bilibili')
        ? 'Bilibili'
        : pkg.includes('vlc')
          ? 'VLC'
          : 'Video Player';
    media = 'anime';
  } else if (
    pkg.includes('netflix') ||
    pkg.includes('disney') ||
    pkg.includes('primevideo') ||
    pkg.includes('viu')
  ) {
    appLabel = pkg.includes('netflix')
      ? 'Netflix'
      : pkg.includes('disney')
        ? 'Disney+'
        : pkg.includes('viu')
          ? 'Viu'
          : 'Streaming';
    media = 'drama_movie';
  }

  return {
    appLabel,
    displayTitle: formatDetectedTitle(session.title, session.artist),
    media,
    category,
    suggestedMinutes: estimateDetectedMinutes(
      session.durationSeconds,
      session.positionSeconds,
    ),
  };
}
