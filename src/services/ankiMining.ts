import { LANGUAGE_MAP, MEDIA_MAP } from '../constants/immersion';
import type { LanguageCode, MediaType } from '../types/immersion';

export interface AnkiCardPayloadInput {
  front: string;
  back: string;
  deckName: string;
  language: LanguageCode;
  media: MediaType;
  sourceTitle?: string;
}

export interface AnkiCardPayloadResult {
  ok: boolean;
  error?: string;
  front: string;
  back: string;
  deckName: string;
  tagsCsv: string;
}

export function buildDefaultAnkiDeckName(language: LanguageCode): string {
  const label = LANGUAGE_MAP[language]?.label ?? language.toUpperCase();
  return `KotoLog::${label}`;
}

/**
 * Extracts up to 8 clean candidate lines/sentences from session notes
 * (stripping bullet prefixes). Falls back to session title if notes are empty.
 */
export function extractMiningCandidates(
  notes: string | undefined,
  title: string | undefined,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  const pushUnique = (raw: string) => {
    const cleaned = raw.replace(/^[\s•\-*·]+/, '').trim();
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(cleaned);
  };

  if (notes && notes.trim().length > 0) {
    const lines = notes.split(/\r?\n/);
    for (const line of lines) {
      if (out.length >= 8) break;
      pushUnique(line);
    }
  }

  if (out.length === 0 && title && title.trim().length > 0) {
    pushUnique(title);
  }

  return out;
}

export function buildAnkiCardPayload(input: AnkiCardPayloadInput): AnkiCardPayloadResult {
  const front = input.front.trim();
  const deckName = input.deckName.trim() || buildDefaultAnkiDeckName(input.language);

  if (!front) {
    return {
      ok: false,
      error: 'Isi kalimat atau kosakata pada bagian Depan terlebih dahulu.',
      front: '',
      back: '',
      deckName,
      tagsCsv: '',
    };
  }

  const langLabel = LANGUAGE_MAP[input.language]?.label ?? input.language.toUpperCase();
  const mediaLabel = MEDIA_MAP[input.media]?.label ?? input.media;
  const sourceTitle = input.sourceTitle?.trim();
  const sourceLine = sourceTitle
    ? `Sumber: ${sourceTitle} • ${mediaLabel} • ${langLabel}`
    : `Sumber: ${mediaLabel} • ${langLabel}`;

  const backBody = input.back.trim();
  const back = backBody ? `${backBody}\n\n${sourceLine}` : sourceLine;

  const rawTags = ['kotolog', input.language.toLowerCase(), input.media.toLowerCase()];
  const tags = Array.from(new Set(rawTags.filter((t) => t.length > 0)));

  return {
    ok: true,
    front,
    back,
    deckName,
    tagsCsv: tags.join(','),
  };
}
