import { describe, expect, it } from '@rstest/core';

import {
  parseHistoryCsv,
  parseSubtitleLines,
} from '../features/profile/logic/csvAndSubtitleImport';

describe('csvAndSubtitleImport (KTL-054)', () => {
  it('parses flexible CSV rows with HH:MM:SS, hours, and minutes', () => {
    const csv = [
      'Date,Duration,Title,Language',
      '2026-12-28,00:45:00,"Frieren Ep 1",ja',
      '2026-12-29,1.5h,Podcast NHK,ja',
      '2026-12-30,30,Reading,en',
      '2026-12-30,invalid,Skip Me,ja',
    ].join('\n');

    const result = parseHistoryCsv(csv, {
      defaultLanguage: 'ja',
      defaultCategory: 'listening_active',
      defaultMedia: 'anime',
      endOfDayHour: 4,
    });
    expect(result.logs).toHaveLength(3);
    expect(result.skippedRows).toBe(1);
    expect(result.logs[0].durationMinutes).toBe(45);
    expect(result.logs[1].durationMinutes).toBe(90);
    expect(result.logs[2].language).toBe('en');
  });

  it('extracts and deduplicates dialogue lines from .srt and .ass', () => {
    const srt = [
      '1',
      '00:00:01,000 --> 00:00:03,000',
      '<i>おはようございます</i>',
      '',
      '2',
      '00:00:04,000 --> 00:00:06,000',
      'おはようございます',
    ].join('\n');
    expect(parseSubtitleLines(srt, 'ep1.srt')).toEqual(['おはようございます']);

    const ass = [
      '[Script Info]',
      'Title: Test',
      '[Events]',
      'Dialogue: 0,0:00:01.00,0:00:03.00,Default,,0,0,0,,{\\pos(10,20)}こんにちは\\N世界',
    ].join('\n');
    expect(parseSubtitleLines(ass, 'ep1.ass')).toEqual(['こんにちは 世界']);
  });
});
