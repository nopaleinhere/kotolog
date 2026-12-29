import { describe, expect, test } from '@rstest/core';

import {
  estimateDetectedMinutes,
  formatDetectedTitle,
  mapDetectedMediaToImmersion,
} from '../features/track/logic/mediaAutoDetect';

describe('Auto-Detect Media service (KTL-023)', () => {
  test('maps YouTube, Spotify Podcast, Music, Anime, and Streaming apps accurately', () => {
    const yt = mapDetectedMediaToImmersion({
      active: true,
      title: 'Japanese Vlog in Tokyo',
      artist: 'Dogen',
      packageName: 'com.google.android.youtube',
      isPlaying: true,
      durationSeconds: 720,
      positionSeconds: 180,
    });
    expect(yt.appLabel).toBe('YouTube');
    expect(yt.media).toBe('youtube');
    expect(yt.category).toBe('listening_active');
    expect(yt.displayTitle).toBe('Japanese Vlog in Tokyo — Dogen');
    expect(yt.suggestedMinutes).toBe(3);

    const pod = mapDetectedMediaToImmersion({
      active: true,
      title: 'Ep. 42 Daily Conversation',
      artist: 'Nihongo con Teppei',
      packageName: 'com.spotify.music',
      isPlaying: true,
      durationSeconds: 900,
      positionSeconds: 0,
    });
    expect(pod.media).toBe('podcast');
    expect(pod.appLabel).toBe('Spotify Podcast');
    expect(pod.suggestedMinutes).toBe(15);

    const anime = mapDetectedMediaToImmersion({
      active: true,
      title: 'Frieren Episode 12',
      artist: '',
      packageName: 'com.crunchyroll.crunchyroid',
      isPlaying: false,
      durationSeconds: 1440,
      positionSeconds: 0,
    });
    expect(anime.media).toBe('anime');
    expect(anime.suggestedMinutes).toBe(24);
  });

  test('formats titles cleanly without duplicating artist and estimates safe minutes', () => {
    expect(formatDetectedTitle('NHK News Podcast', 'NHK News')).toBe('NHK News Podcast');
    expect(estimateDetectedMinutes(0, 0)).toBe(15);
    expect(estimateDetectedMinutes(60000, 0)).toBe(480);
  });
});
