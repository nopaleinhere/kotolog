import { describe, expect, test } from '@rstest/core';

import {
  buildAnkiCardPayload,
  buildAnkiDeckPresets,
  buildDefaultAnkiDeckName,
  buildDictionaryLookupUrl,
  escapeHtml,
  extractMiningCandidates,
} from '../features/history/logic/ankiMining';

describe('AnkiDroid sentence mining service (KTL-024)', () => {
  test('builds default deck name and smart hierarchical sub-deck presets', () => {
    expect(buildDefaultAnkiDeckName('ja')).toBe('KotoLog::Jepang');
    expect(buildDefaultAnkiDeckName('en')).toBe('KotoLog::Inggris');
    expect(buildAnkiDeckPresets('ja', 'anime')).toEqual([
      { label: 'Utama', deckName: 'KotoLog::Jepang' },
      { label: 'Anime', deckName: 'KotoLog::Jepang::Anime' },
      { label: 'Ekspresi', deckName: 'KotoLog::Jepang::Ekspresi' },
      { label: 'Favorit', deckName: 'KotoLog::Jepang::Favorit' },
    ]);
  });

  test('extracts deduplicated bullet lines from notes and falls back to title', () => {
    const notes = '• 食べる - makan\n- 飲む - minum\n• 食べる - makan\n  \n* 寝る - tidur';
    expect(extractMiningCandidates(notes, 'Anime Ep 1')).toEqual([
      '食べる - makan',
      '飲む - minum',
      '寝る - tidur',
    ]);
    expect(extractMiningCandidates('', 'Sousou no Frieren Ep 10')).toEqual([
      'Sousou no Frieren Ep 10',
    ]);
    expect(extractMiningCandidates('   ', '')).toEqual([]);
  });

  test('builds styled HTML card with language-only badge, audio slot, watermark, custom tags, and accent', () => {
    const invalid = buildAnkiCardPayload({
      front: '   ',
      back: 'arti',
      deckName: '',
      language: 'ja',
      media: 'anime',
    });
    expect(invalid.ok).toBe(false);
    expect(invalid.error).toBe('Isi kalimat atau kosakata pada bagian Depan terlebih dahulu.');

    const valid = buildAnkiCardPayload({
      front: '諦めないで',
      back: 'Jangan menyerah',
      deckName: '',
      language: 'ja',
      media: 'anime',
      sourceTitle: 'Vinland Saga Ep 12',
      customTags: 'Favorit, N3 anime',
      accent: 'sakura',
    });
    expect(valid.ok).toBe(true);
    expect(valid.deckName).toBe('KotoLog::Jepang');
    expect(valid.frontHtml).toContain('background:rgba(236,72,153,0.12)');
    expect(valid.frontHtml).toContain('>ANIME<');
    expect(valid.frontHtml).not.toContain('JEPANG');
    expect(valid.frontHtml).toContain('--ktl-accent:#db2777');
    expect(valid.frontHtml).toContain('<!--AUDIO_SLOT-->');
    expect(valid.frontHtml).toContain('<b>Sedate</b>');
    expect(valid.frontHtml).toContain('諦めないで');
    expect(valid.backHtml).toContain('ARTI &amp; CATATAN');
    expect(valid.backHtml).toContain('Jangan menyerah');
    expect(valid.backHtml).toContain('Sumber: Vinland Saga Ep 12 • Anime');
    expect(valid.backHtml).not.toContain('<b>Sedate</b>');
    expect(valid.tagsCsv).toBe('kotolog,ja,anime,favorit,n3');
  });

  test('generates smart fallback card with dictionary lookup when meaning is empty', () => {
    const emptyMeaning = buildAnkiCardPayload({
      front: '食べる',
      back: '   ',
      deckName: 'KotoLog::Jepang',
      language: 'ja',
      media: 'manga',
    });
    expect(emptyMeaning.ok).toBe(true);
    expect(emptyMeaning.backHtml).toContain('BELUM ADA ARTI');
    expect(emptyMeaning.backHtml).toContain('https://jisho.org/search/');
    expect(emptyMeaning.backHtml).toContain('Sumber: Manga / Webtoon • Jepang');
    expect(emptyMeaning.backHtml).not.toContain('<b>Sedate</b>');
    expect(escapeHtml('<script>"x"</script>')).toBe('&lt;script&gt;&quot;x&quot;&lt;/script&gt;');
    expect(buildDictionaryLookupUrl('hello world', 'en')).toContain('sl=en&tl=id');
  });
});
