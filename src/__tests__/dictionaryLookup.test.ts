import { describe, expect, it } from '@rstest/core';

import {
  buildDictionaryLookupUrl,
  extractLookupTokens,
  parseDictionaryApiResponse,
  parseJishoResponse,
  parseWiktionaryResponse,
  pickDictionarySource,
} from '../features/phrasebook/logic/dictionaryLookup';

describe('dictionaryLookup (KTL-039)', () => {
  it('picks appropriate dictionary source and URL by language', () => {
    expect(pickDictionarySource('ja')).toBe('jisho');
    expect(pickDictionarySource('en')).toBe('dictionaryapi');
    expect(pickDictionarySource('ko')).toBe('wiktionary');

    const ja = buildDictionaryLookupUrl('食べる', 'ja');
    expect(ja.source).toBe('jisho');
    expect(ja.url.startsWith('https://jisho.org/api/v1/search/words?keyword=')).toBe(true);

    const en = buildDictionaryLookupUrl('immersion', 'en');
    expect(en.url).toBe('https://api.dictionaryapi.dev/api/v2/entries/en/immersion');
  });

  it('parses Jisho JSON results cleanly', () => {
    const sample = JSON.stringify({
      data: [
        {
          slug: '食べる',
          is_common: true,
          jlpt: ['jlpt-n5'],
          japanese: [{ word: '食べる', reading: 'たべる' }],
          senses: [
            {
              english_definitions: ['to eat'],
              parts_of_speech: ['Ichidan verb', 'Transitive verb'],
            },
          ],
        },
      ],
    });
    const parsed = parseJishoResponse(sample);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].term).toBe('食べる');
    expect(parsed[0].reading).toBe('たべる');
    expect(parsed[0].meanings[0]).toBe('to eat');
    expect(parsed[0].tags).toEqual(['Umum', 'N5']);
  });

  it('parses DictionaryAPI and Wiktionary JSON safely', () => {
    const enSample = JSON.stringify([
      {
        word: 'hello',
        phonetic: '/həˈloʊ/',
        meanings: [
          {
            partOfSpeech: 'interjection',
            definitions: [{ definition: 'A greeting.', example: 'Hello there!' }],
          },
        ],
      },
    ]);
    const enParsed = parseDictionaryApiResponse(enSample);
    expect(enParsed).toHaveLength(1);
    expect(enParsed[0].reading).toBe('/həˈloʊ/');
    expect(enParsed[0].example).toBe('Hello there!');

    const wiktSample = JSON.stringify({
      ko: [
        {
          partOfSpeech: 'Noun',
          definitions: [{ definition: '<b>hello</b> greeting' }],
        },
      ],
    });
    const koParsed = parseWiktionaryResponse(wiktSample, 'ko', '안녕');
    expect(koParsed).toHaveLength(1);
    expect(koParsed[0].meanings[0]).toBe('hello greeting');
  });

  it('extracts unique lookup tokens from sentences', () => {
    expect(extractLookupTokens('今日は、天気がいい。今日は！', 'ja')).toEqual([
      '今日は',
      '天気がいい',
    ]);
    expect(extractLookupTokens('I love deep immersion, really love it.', 'en')).toContain(
      'immersion',
    );
  });
});
