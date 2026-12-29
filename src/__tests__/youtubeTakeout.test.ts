import { describe, expect, it } from '@rstest/core';

import {
  cleanWatchTitle,
  convertYouTubeEntriesToLogs,
  filterYouTubeEntries,
  parseYouTubeTakeoutJson,
} from '../features/profile/logic/youtubeTakeout';

describe('youtubeTakeout (KTL-041)', () => {
  it('strips watched prefixes cleanly', () => {
    expect(cleanWatchTitle('Watched 【日本語】Podcast #1')).toBe('【日本語】Podcast #1');
    expect(cleanWatchTitle('Menonton Anime Clip')).toBe('Anime Clip');
  });

  it('parses Google Takeout JSON, skips removed videos, and builds channel summaries', () => {
    const raw = JSON.stringify([
      {
        title: 'Watched 日本語の森 N3 文法',
        titleUrl: 'https://www.youtube.com/watch?v=abc',
        subtitles: [{ name: 'Nihongo no Mori' }],
        time: '2026-12-20T12:00:00.000Z',
      },
      {
        title: 'Watched a video that has been removed',
        time: '2026-12-19T12:00:00.000Z',
      },
      {
        title: 'Watched English Tech Review',
        titleUrl: 'https://www.youtube.com/watch?v=def',
        subtitles: [{ name: 'TechDaily' }],
        time: '2026-12-18T12:00:00.000Z',
      },
    ]);

    const parsed = parseYouTubeTakeoutJson(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.entries).toHaveLength(2);
    expect(parsed.channels[0].channelName).toBe('Nihongo no Mori');

    const jaOnly = filterYouTubeEntries(parsed.entries, {
      channelQuery: '',
      selectedChannels: [],
      scriptFilter: 'ja',
    });
    expect(jaOnly).toHaveLength(1);
    expect(jaOnly[0].channelName).toBe('Nihongo no Mori');

    const logs = convertYouTubeEntriesToLogs(jaOnly, {
      language: 'ja',
      category: 'listening_active',
      minutesPerVideo: 15,
      endOfDayHour: 4,
    });
    expect(logs).toHaveLength(1);
    expect(logs[0].media).toBe('youtube');
    expect(logs[0].durationMinutes).toBe(15);
    expect(logs[0].source).toBe('quick_log');
    expect(logs[0].id.startsWith('yt_')).toBe(true);
  });
});
