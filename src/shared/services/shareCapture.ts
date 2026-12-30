import type { SharedContentPayload } from '../hooks/useLearningToolsBridge';
import type { MediaType } from '../types/immersion';

export interface ParsedSharedContent {
  rawText: string;
  url: string | null;
  suggestedTitle: string;
  suggestedSentence: string;
  suggestedMedia: MediaType;
  recommendedMode: 'timer' | 'phrasebook';
}

const URL_REGEX = /https?:\/\/[^\s]+/i;

export function parseSharedContent(payload: SharedContentPayload): ParsedSharedContent {
  const rawText = (payload.text ?? '').trim();
  const rawSubject = (payload.subject ?? '').trim();
  const combined = [rawSubject, rawText].filter(Boolean).join('\n').trim();

  const urlMatch = combined.match(URL_REGEX);
  const url = urlMatch ? urlMatch[0] : null;
  const textWithoutUrl = rawText.replace(URL_REGEX, '').replace(/\s+/g, ' ').trim();

  const suggestedMedia = inferMediaFromUrl(url);
  const suggestedTitle = (rawSubject || textWithoutUrl || url || '').slice(0, 80).trim();
  const suggestedSentence = (textWithoutUrl || rawSubject || url || '').slice(0, 220).trim();

  return {
    rawText: combined,
    url,
    suggestedTitle,
    suggestedSentence,
    suggestedMedia,
    recommendedMode: url ? 'timer' : 'phrasebook',
  };
}

function inferMediaFromUrl(url: string | null): MediaType {
  if (!url) return 'article';
  const lower = url.toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
    return 'youtube';
  }
  if (lower.includes('spotify.com') || lower.includes('podcasts.apple.com')) {
    return 'podcast';
  }
  if (
    lower.includes('netflix.com') ||
    lower.includes('crunchyroll.com') ||
    lower.includes('disneyplus.com')
  ) {
    return 'drama';
  }
  return 'article';
}
