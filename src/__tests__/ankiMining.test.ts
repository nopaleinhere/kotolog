import { describe, expect, test } from '@rstest/core';

import {
  buildAnkiCardPayload,
  buildDefaultAnkiDeckName,
  extractMiningCandidates,
} from '../services/ankiMining';

describe('AnkiDroid sentence mining service (KTL-024)', () => {
  test('builds default deck name from active language', () => {
    expect(buildDefaultAnkiDeckName('ja')).toBe('KotoLog::Jepang');
    expect(buildDefaultAnkiDeckName('en')).toBe('KotoLog::Inggris');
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

  test('validates required front field and builds formatted payload with source & tags', () => {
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
    });
    expect(valid.ok).toBe(true);
    expect(valid.deckName).toBe('KotoLog::Jepang');
    expect(valid.back).toContain('Jangan menyerah');
    expect(valid.back).toContain('Sumber: Vinland Saga Ep 12 • Anime • Jepang');
    expect(valid.tagsCsv).toBe('kotolog,ja,anime');
  });
});
