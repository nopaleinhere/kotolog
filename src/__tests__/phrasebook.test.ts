import { describe, expect, test } from '@rstest/core';

import {
  createPhraseEntry,
  cyclePhraseStatusInList,
  deletePhraseEntryInList,
  exportPhrasebookToCsv,
  filterPhraseEntries,
  markPhrasesExportedInList,
  sanitizePhrasebook,
  updatePhraseEntryInList,
} from '../features/phrasebook/logic/phrasebook';

describe('phrasebook', () => {
  test('creates, updates, cycles status, marks exported, and deletes entries', () => {
    let entries = createPhraseEntry([], {
      sentence: 'よろしくお願いします',
      meaning: 'Mohon bantuannya',
      language: 'ja',
      media: 'anime',
      sourceTitle: 'Frieren',
    });
    expect(entries.length).toBe(1);
    const id = entries[0].id;
    expect(entries[0].status).toBe('new');

    entries = cyclePhraseStatusInList(entries, id);
    expect(entries[0].status).toBe('review');
    entries = cyclePhraseStatusInList(entries, id);
    expect(entries[0].status).toBe('mastered');
    entries = cyclePhraseStatusInList(entries, id);
    expect(entries[0].status).toBe('new');

    entries = markPhrasesExportedInList(entries, [id]);
    expect(entries[0].exportedToAnki).toBe(true);

    entries = updatePhraseEntryInList(entries, id, { meaning: 'Salam kenal / mohon bantuannya' });
    expect(entries[0].meaning).toBe('Salam kenal / mohon bantuannya');

    entries = deletePhraseEntryInList(entries, id);
    expect(entries.length).toBe(0);
  });

  test('filters by query, language, media, and status', () => {
    const entries = sanitizePhrasebook([
      { id: '1', sentence: '食べる', meaning: 'makan', language: 'ja', media: 'anime', status: 'new' },
      { id: '2', sentence: 'Take it easy', meaning: 'santai aja', language: 'en', media: 'podcast', status: 'mastered' },
      { id: '', sentence: 'invalid' },
    ]);
    expect(entries.length).toBe(2);
    expect(filterPhraseEntries(entries, { language: 'ja' }).length).toBe(1);
    expect(filterPhraseEntries(entries, { status: 'mastered' }).length).toBe(1);
    expect(filterPhraseEntries(entries, { query: 'santai' }).length).toBe(1);
  });

  test('exports RFC-4180 CSV with UTF-8 BOM', () => {
    const entries = createPhraseEntry([], {
      sentence: '一石二鳥',
      meaning: 'Sekali mendayung, dua pulau',
      language: 'ja',
      media: 'manga',
      sourceTitle: 'Vol, 1',
    });
    const csv = exportPhrasebookToCsv(entries);
    expect(csv.startsWith('\uFEFFSentence,Meaning,Language,Media,Source,Status,CreatedAt')).toBe(true);
    expect(csv).toContain('"Sekali mendayung, dua pulau"');
    expect(csv).toContain('"Vol, 1"');
  });
});
