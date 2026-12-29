import type { LanguageCode } from '../../../shared/types/immersion';

export type DictionarySource = 'jisho' | 'wiktionary' | 'dictionaryapi';

export interface DictionaryDefinitionItem {
  term: string;
  reading?: string;
  partOfSpeech?: string;
  meanings: string[];
  example?: string;
  tags?: string[];
  source: DictionarySource;
}

export function pickDictionarySource(language: LanguageCode): DictionarySource {
  if (language === 'ja') return 'jisho';
  if (language === 'en') return 'dictionaryapi';
  return 'wiktionary';
}

export function buildDictionaryLookupUrl(query: string, language: LanguageCode): {
  source: DictionarySource;
  url: string;
} {
  const clean = query.trim();
  const encoded = encodeURIComponent(clean);
  const source = pickDictionarySource(language);
  if (source === 'jisho') {
    return {
      source,
      url: `https://jisho.org/api/v1/search/words?keyword=${encoded}`,
    };
  }
  if (source === 'dictionaryapi') {
    return {
      source,
      url: `https://api.dictionaryapi.dev/api/v2/entries/en/${encoded}`,
    };
  }
  return {
    source,
    url: `https://en.wiktionary.org/api/rest_v1/page/definition/${encoded}`,
  };
}

function stripHtmlTags(raw: string): string {
  return raw.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

export function parseJishoResponse(jsonText: string): DictionaryDefinitionItem[] {
  try {
    const parsed = JSON.parse(jsonText) as {
      data?: Array<{
        slug?: string;
        is_common?: boolean;
        jlpt?: string[];
        japanese?: Array<{ word?: string; reading?: string }>;
        senses?: Array<{
          english_definitions?: string[];
          parts_of_speech?: string[];
        }>;
      }>;
    };
    const rows = Array.isArray(parsed.data) ? parsed.data : [];
    const results: DictionaryDefinitionItem[] = [];
    for (const row of rows.slice(0, 6)) {
      const jp = row.japanese?.[0];
      const term = (jp?.word || jp?.reading || row.slug || '').trim();
      if (!term) continue;
      const reading = jp?.word && jp?.reading && jp.word !== jp.reading ? jp.reading : undefined;
      const senses = Array.isArray(row.senses) ? row.senses : [];
      const meanings = senses
        .slice(0, 3)
        .map((s) => (s.english_definitions ?? []).slice(0, 4).join(', '))
        .filter((m) => m.length > 0);
      if (meanings.length === 0) continue;
      const pos = senses[0]?.parts_of_speech?.slice(0, 2).join(' • ');
      const tags: string[] = [];
      if (row.is_common) tags.push('Umum');
      if (Array.isArray(row.jlpt) && row.jlpt.length > 0) {
        tags.push(row.jlpt[0].replace('jlpt-', '').toUpperCase());
      }
      results.push({
        term,
        ...(reading ? { reading } : {}),
        ...(pos ? { partOfSpeech: pos } : {}),
        meanings,
        ...(tags.length > 0 ? { tags } : {}),
        source: 'jisho',
      });
    }
    return results;
  } catch {
    return [];
  }
}

export function parseDictionaryApiResponse(jsonText: string): DictionaryDefinitionItem[] {
  try {
    const parsed = JSON.parse(jsonText) as Array<{
      word?: string;
      phonetic?: string;
      phonetics?: Array<{ text?: string }>;
      meanings?: Array<{
        partOfSpeech?: string;
        definitions?: Array<{ definition?: string; example?: string }>;
      }>;
    }>;
    if (!Array.isArray(parsed)) return [];
    const results: DictionaryDefinitionItem[] = [];
    for (const entry of parsed.slice(0, 3)) {
      const term = (entry.word || '').trim();
      if (!term) continue;
      const reading =
        entry.phonetic || entry.phonetics?.find((p) => p.text && p.text.trim().length > 0)?.text;
      const meaningsList = Array.isArray(entry.meanings) ? entry.meanings : [];
      for (const m of meaningsList.slice(0, 3)) {
        const defs = Array.isArray(m.definitions) ? m.definitions : [];
        const meanings = defs
          .slice(0, 2)
          .map((d) => (d.definition || '').trim())
          .filter((d) => d.length > 0);
        if (meanings.length === 0) continue;
        const example = defs.find((d) => d.example && d.example.trim().length > 0)?.example;
        results.push({
          term,
          ...(reading ? { reading } : {}),
          ...(m.partOfSpeech ? { partOfSpeech: m.partOfSpeech } : {}),
          meanings,
          ...(example ? { example } : {}),
          source: 'dictionaryapi',
        });
      }
    }
    return results;
  } catch {
    return [];
  }
}

export function parseWiktionaryResponse(
  jsonText: string,
  language: LanguageCode,
  query: string,
): DictionaryDefinitionItem[] {
  try {
    const parsed = JSON.parse(jsonText) as Record<
      string,
      Array<{
        partOfSpeech?: string;
        language?: string;
        definitions?: Array<{
          definition?: string;
          examples?: string[];
        }>;
      }>
    >;
    if (!parsed || typeof parsed !== 'object') return [];
    const section = parsed[language] ?? parsed.en ?? Object.values(parsed)[0];
    if (!Array.isArray(section)) return [];

    const results: DictionaryDefinitionItem[] = [];
    for (const block of section.slice(0, 4)) {
      const defs = Array.isArray(block.definitions) ? block.definitions : [];
      const meanings = defs
        .slice(0, 3)
        .map((d) => (d.definition ? stripHtmlTags(d.definition) : ''))
        .filter((m) => m.length > 0);
      if (meanings.length === 0) continue;
      const rawExample = defs.find((d) => Array.isArray(d.examples) && d.examples.length > 0)
        ?.examples?.[0];
      results.push({
        term: query.trim(),
        ...(block.partOfSpeech ? { partOfSpeech: block.partOfSpeech } : {}),
        meanings,
        ...(rawExample ? { example: stripHtmlTags(rawExample) } : {}),
        source: 'wiktionary',
      });
    }
    return results;
  } catch {
    return [];
  }
}

export function parseDictionaryResponse(
  source: DictionarySource,
  jsonText: string,
  language: LanguageCode,
  query: string,
): DictionaryDefinitionItem[] {
  if (source === 'jisho') return parseJishoResponse(jsonText);
  if (source === 'dictionaryapi') return parseDictionaryApiResponse(jsonText);
  return parseWiktionaryResponse(jsonText, language, query);
}

/**
 * Extracts compact lookup tokens from a sentence so users can tap individual words/chunks
 * inside the quick lookup sheet without manually retyping.
 */
export function extractLookupTokens(sentence: string, language: LanguageCode): string[] {
  const clean = sentence.trim();
  if (!clean) return [];
  if (language === 'ja' || language === 'zh') {
    const chunks = clean
      .split(/[\s、。！？「」『』（）(),.!?;:"'・〜ー…]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    return Array.from(new Set(chunks)).slice(0, 10);
  }
  const words = clean
    .split(/[\s,.!?;:"'()[\]{}]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
  return Array.from(new Set(words)).slice(0, 10);
}
