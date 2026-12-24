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
  frontHtml: string;
  back: string;
  backHtml: string;
  deckName: string;
  tagsCsv: string;
}

export function buildDefaultAnkiDeckName(language: LanguageCode): string {
  const label = LANGUAGE_MAP[language]?.label ?? language.toUpperCase();
  return `KotoLog::${label}`;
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

  const langLabel = LANGUAGE_MAP[input.language]?.label ?? input.language.toUpperCase();
  const mediaLabel = MEDIA_MAP[input.media]?.label ?? input.media;
  const sourceTitle = input.sourceTitle?.trim();
  const sourceLine = sourceTitle
    ? `Sumber: ${sourceTitle} • ${mediaLabel} • ${langLabel}`
    : `Sumber: ${mediaLabel} • ${langLabel}`;

  const backBody = input.back.trim();
  const back = backBody ? `${backBody}\n\n${sourceLine}` : sourceLine;

  const safeFront = escapeHtml(front).replace(/\r?\n/g, '<br>');
  const safeLangUpper = escapeHtml(langLabel.toUpperCase());
  const safeSource = escapeHtml(sourceLine);

  const frontHtml = [
    '<div style="font-family:sans-serif;text-align:center;padding:18px 14px;border-radius:16px;background:rgba(56,189,248,0.08);border:1px solid rgba(56,189,248,0.28);">',
    `<div style="display:inline-block;padding:3px 10px;border-radius:999px;background:rgba(56,189,248,0.16);color:#0284c7;font-size:10px;font-weight:800;letter-spacing:1.1px;margin-bottom:14px;">KOTOLOG • ${safeLangUpper}</div>`,
    `<div style="font-size:26px;font-weight:800;line-height:1.45;margin:6px 0 10px 0;">${safeFront}</div>`,
    `<div style="font-size:11px;opacity:0.65;">${safeSource}</div>`,
    '</div>',
  ].join('');

  let backHtml: string;
  if (backBody) {
    const safeBack = escapeHtml(backBody).replace(/\r?\n/g, '<br>');
    backHtml = [
      '<div style="font-family:sans-serif;text-align:left;padding:16px;border-radius:16px;background:rgba(34,197,94,0.08);border:1px solid rgba(34,197,94,0.28);">',
      '<div style="font-size:10px;font-weight:800;letter-spacing:1px;color:#16a34a;margin-bottom:8px;">ARTI &amp; CATATAN</div>',
      `<div style="font-size:18px;font-weight:700;line-height:1.5;margin-bottom:12px;">${safeBack}</div>`,
      `<div style="font-size:11px;opacity:0.68;padding-top:10px;border-top:1px solid rgba(148,163,184,0.28);">${safeSource}</div>`,
      '</div>',
    ].join('');
  } else {
    const lookupUrl = buildDictionaryLookupUrl(front, input.language);
    const lookupLabel = input.language === 'ja' ? 'Cari Arti di Jisho ↗' : 'Cari Arti di Kamus ↗';
    backHtml = [
      '<div style="font-family:sans-serif;text-align:center;padding:16px;border-radius:16px;background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.3);">',
      '<div style="font-size:10px;font-weight:800;letter-spacing:1px;color:#d97706;margin-bottom:8px;">BELUM ADA ARTI</div>',
      '<div style="font-size:14px;line-height:1.5;opacity:0.88;margin-bottom:12px;">Ingat maknanya dari konteks aslinya atau ketuk <b>Edit</b> di AnkiDroid untuk menambahkan arti.</div>',
      `<a href="${lookupUrl}" style="display:inline-block;padding:8px 14px;border-radius:999px;background:#0284c7;color:#ffffff;text-decoration:none;font-size:12px;font-weight:700;margin-bottom:12px;">${lookupLabel}</a>`,
      `<div style="font-size:11px;opacity:0.68;padding-top:10px;border-top:1px solid rgba(148,163,184,0.28);">${safeSource}</div>`,
      '</div>',
    ].join('');
  }

  const rawTags = ['kotolog', input.language.toLowerCase(), input.media.toLowerCase()];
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
