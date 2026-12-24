import { LANGUAGE_MAP, MEDIA_MAP } from '../constants/immersion';
import type { LanguageCode, MediaType } from '../types/immersion';

export type AnkiCardAccent = 'ocean' | 'emerald' | 'sakura';

export interface AnkiAccentMeta {
  id: AnkiCardAccent;
  label: string;
  color: string;
  softBg: string;
  border: string;
}

export const ANKI_CARD_ACCENTS: readonly AnkiAccentMeta[] = [
  {
    id: 'ocean',
    label: 'Ocean',
    color: '#0284c7',
    softBg: 'rgba(56,189,248,0.12)',
    border: 'rgba(56,189,248,0.34)',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    color: '#059669',
    softBg: 'rgba(16,185,129,0.12)',
    border: 'rgba(16,185,129,0.34)',
  },
  {
    id: 'sakura',
    label: 'Sakura',
    color: '#db2777',
    softBg: 'rgba(236,72,153,0.12)',
    border: 'rgba(236,72,153,0.34)',
  },
] as const;

export interface AnkiCardPayloadInput {
  front: string;
  back: string;
  deckName: string;
  language: LanguageCode;
  media: MediaType;
  sourceTitle?: string;
  customTags?: string;
  accent?: AnkiCardAccent;
}

export interface AnkiCardPayloadResult {
  ok: boolean;
  error?: string;
  front: string;
  frontHtml: string;
  back: string;
  backHtml: string;
  deckName: string;
  tagsCsv: string;
}

const SEDATE_WATERMARK_HTML =
  '<div style="margin-top:14px;text-align:right;font-size:10px;opacity:0.5;letter-spacing:0.4px;">It&#39;s <b>Sedate</b> Time</div>';

export interface AnkiDeckPreset {
  label: string;
  deckName: string;
}

export function buildDefaultAnkiDeckName(language: LanguageCode): string {
  const label = LANGUAGE_MAP[language]?.label ?? language.toUpperCase();
  return `KotoLog::${label}`;
}

export function buildAnkiDeckPresets(
  language: LanguageCode,
  media: MediaType,
): AnkiDeckPreset[] {
  const base = buildDefaultAnkiDeckName(language);
  const mediaLabel = MEDIA_MAP[media]?.label ?? media;
  return [
    { label: 'Utama', deckName: base },
    { label: mediaLabel, deckName: `${base}::${mediaLabel}` },
    { label: 'Ekspresi', deckName: `${base}::Ekspresi` },
    { label: 'Favorit', deckName: `${base}::Favorit` },
  ];
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildDictionaryLookupUrl(word: string, language: LanguageCode): string {
  const encoded = encodeURIComponent(word.trim());
  if (language === 'ja') {
    return `https://jisho.org/search/${encoded}`;
  }
  return `https://translate.google.com/?sl=${language}&tl=id&text=${encoded}`;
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
      frontHtml: '',
      back: '',
      backHtml: '',
      deckName,
      tagsCsv: '',
    };
  }

  const accentMeta =
    ANKI_CARD_ACCENTS.find((a) => a.id === input.accent) ?? ANKI_CARD_ACCENTS[0];
  const langLabel = LANGUAGE_MAP[input.language]?.label ?? input.language.toUpperCase();
  const mediaLabel = MEDIA_MAP[input.media]?.label ?? input.media;
  const sourceTitle = input.sourceTitle?.trim();
  const contextLabel = sourceTitle ? `${sourceTitle} • ${mediaLabel}` : mediaLabel;

  const backBody = input.back.trim();
  const back = backBody ? `${backBody}\n\n${contextLabel}` : contextLabel;

  const safeFront = escapeHtml(front).replace(/\r?\n/g, '<br>');
  const safeLangUpper = escapeHtml(langLabel.toUpperCase());
  const safeMediaUpper = escapeHtml(mediaLabel.toUpperCase());
  const sourceFooterText = sourceTitle
    ? `Sumber: ${sourceTitle} • ${mediaLabel}`
    : `Sumber: ${mediaLabel} • ${langLabel}`;
  const safeSourceFooter = escapeHtml(sourceFooterText);

  const frontHtml = [
    `<div style="font-family:sans-serif;text-align:center;padding:18px 16px 14px 16px;border-radius:18px;background:${accentMeta.softBg};border:1px solid ${accentMeta.border};">`,
    '<div style="margin-bottom:12px;">',
    `<span style="display:inline-block;padding:4px 12px;border-radius:999px;background:${accentMeta.softBg};border:1px solid ${accentMeta.border};color:${accentMeta.color};font-size:10px;font-weight:800;letter-spacing:0.9px;">${safeLangUpper} • ${safeMediaUpper}</span>`,
    '</div>',
    `<div style="font-size:28px;font-weight:800;line-height:1.45;margin:8px 0 12px 0;">${safeFront}</div>`,
    '<!--AUDIO_SLOT-->',
    SEDATE_WATERMARK_HTML,
    '</div>',
  ].join('');

  let backHtml: string;
  if (backBody) {
    const safeBack = escapeHtml(backBody).replace(/\r?\n/g, '<br>');
    backHtml = [
      '<div style="font-family:sans-serif;text-align:left;padding:16px;border-radius:18px;background:rgba(34,197,94,0.08);border:1px solid rgba(34,197,94,0.28);">',
      '<div style="font-size:10px;font-weight:800;letter-spacing:1px;color:#16a34a;margin-bottom:8px;">ARTI &amp; CATATAN</div>',
      `<div style="font-size:18px;font-weight:700;line-height:1.5;">${safeBack}</div>`,
      `<div style="font-size:11px;opacity:0.65;padding-top:10px;margin-top:14px;border-top:1px solid rgba(148,163,184,0.28);text-align:left;">${safeSourceFooter}</div>`,
      '</div>',
    ].join('');
  } else {
    const lookupUrl = buildDictionaryLookupUrl(front, input.language);
    const lookupLabel = input.language === 'ja' ? 'Cari Arti di Jisho ↗' : 'Cari Arti di Kamus ↗';
    backHtml = [
      '<div style="font-family:sans-serif;text-align:center;padding:18px 16px 14px 16px;border-radius:18px;background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.3);">',
      '<div style="font-size:10px;font-weight:800;letter-spacing:1px;color:#d97706;margin-bottom:8px;">BELUM ADA ARTI</div>',
      '<div style="font-size:14px;line-height:1.5;opacity:0.88;margin-bottom:14px;">Ingat maknanya dari konteks aslinya atau ketuk <b>Edit</b> di AnkiDroid untuk menambahkan arti.</div>',
      `<a href="${lookupUrl}" style="display:inline-block;padding:8px 16px;border-radius:999px;background:${accentMeta.color};color:#ffffff;text-decoration:none;font-size:12px;font-weight:700;">${lookupLabel}</a>`,
      `<div style="font-size:11px;opacity:0.65;padding-top:10px;margin-top:14px;border-top:1px solid rgba(148,163,184,0.28);text-align:center;">${safeSourceFooter}</div>`,
      '</div>',
    ].join('');
  }

  const extraTags = (input.customTags ?? '')
    .split(/[\s,]+/)
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length > 0);
  const rawTags = ['kotolog', input.language.toLowerCase(), input.media.toLowerCase(), ...extraTags];
  const tags = Array.from(new Set(rawTags.filter((t) => t.length > 0)));

  return {
    ok: true,
    front,
    frontHtml,
    back,
    backHtml,
    deckName,
    tagsCsv: tags.join(','),
  };
}
