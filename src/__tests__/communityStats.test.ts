import { describe, expect, it } from '@rstest/core';

import {
  buildPublicProfilePayload,
  computeVerifiedCommunityStats,
  getVerifiedLiveMinutes,
  sanitizePublicProfile,
  sortLeaderboardEntries,
} from '../features/community/logic/communityStats';
import type { ImmersionLog } from '../shared/types/immersion';

function makeLog(overrides: Partial<ImmersionLog>): ImmersionLog {
  return {
    id: overrides.id ?? 'log_1',
    category: overrides.category ?? 'listening_active',
    media: overrides.media ?? 'anime',
    durationMinutes: overrides.durationMinutes ?? 30,
    createdAt: overrides.createdAt ?? '2026-12-31T10:00:00.000Z',
    dateKey: overrides.dateKey ?? '2026-12-31',
    language: overrides.language ?? 'ja',
    source: overrides.source ?? 'live_timer',
    verifiedLiveMinutes: overrides.verifiedLiveMinutes,
    notes: overrides.notes,
  };
}

describe('communityStats (KTL-056, KTL-060)', () => {
  it('excludes quick_log from verifiedLiveMinutes (anti-cheat)', () => {
    expect(getVerifiedLiveMinutes(makeLog({ source: 'quick_log', durationMinutes: 120 }))).toBe(0);
    expect(getVerifiedLiveMinutes(makeLog({ source: 'live_timer', durationMinutes: 45 }))).toBe(45);
    expect(
      getVerifiedLiveMinutes(
        makeLog({ source: 'live_timer', durationMinutes: 90, verifiedLiveMinutes: 30 }),
      ),
    ).toBe(30);
  });

  it('computes weekly/monthly active days and minutes from verified live logs only', () => {
    const logs = [
      makeLog({ id: 'a', dateKey: '2026-12-31', durationMinutes: 30, source: 'live_timer' }),
      makeLog({ id: 'b', dateKey: '2026-12-30', durationMinutes: 45, source: 'live_timer' }),
      makeLog({ id: 'c', dateKey: '2026-12-29', durationMinutes: 300, source: 'quick_log' }),
      makeLog({
        id: 'd',
        dateKey: '2026-12-10',
        durationMinutes: 60,
        source: 'live_timer',
        language: 'en',
      }),
    ];
    const stats = computeVerifiedCommunityStats(logs, { todayKey: '2026-12-31' });
    expect(stats.weeklyActiveDays).toBe(2);
    expect(stats.weeklyVerifiedMinutes).toBe(75);
    expect(stats.monthlyActiveDays).toBe(3);
    expect(stats.monthlyVerifiedMinutes).toBe(135);
    expect(stats.languages).toEqual(['ja', 'en']);
  });

  it('builds a privacy-safe public profile payload without email or notes', () => {
    const payload = buildPublicProfilePayload({
      userName: 'Naufal Ahmad',
      avatarUri: 'data:image/jpeg;base64,AAAA',
      titleId: 'flame_keeper',
      titleName: 'Flame Keeper',
      titleRarity: 'common',
      primaryLanguage: 'ja',
      stats: {
        currentStreak: 7,
        weeklyVerifiedMinutes: 180,
        monthlyVerifiedMinutes: 600,
        weeklyActiveDays: 5,
        monthlyActiveDays: 18,
        languages: ['ja'],
      },
      isPublic: true,
    });
    expect(payload.avatarInitials).toBe('NA');
    expect(payload.avatarUrl).toBe('data:image/jpeg;base64,AAAA');
    expect('email' in (payload as Record<string, unknown>)).toBe(false);
    expect('notes' in (payload as Record<string, unknown>)).toBe(false);

    const localFileRejected = buildPublicProfilePayload({
      userName: 'Naufal',
      avatarUri: 'file:///storage/emulated/0/avatar.jpg',
      titleId: 'flame_keeper',
      titleName: 'Flame Keeper',
      titleRarity: 'common',
      primaryLanguage: 'ja',
      stats: {
        currentStreak: 1,
        weeklyVerifiedMinutes: 30,
        monthlyVerifiedMinutes: 30,
        weeklyActiveDays: 1,
        monthlyActiveDays: 1,
        languages: ['ja'],
      },
      isPublic: true,
    });
    expect(localFileRejected.avatarUrl).toBeUndefined();
  });

  it('filters and sorts leaderboard by consistency or verified live minutes', () => {
    const consistent = sanitizePublicProfile({
      uid: 'u1',
      displayName: 'Aiko',
      primaryLanguage: 'ja',
      languages: ['ja'],
      weeklyActiveDays: 6,
      weeklyVerifiedMinutes: 120,
      monthlyActiveDays: 20,
      monthlyVerifiedMinutes: 500,
      currentStreak: 12,
      isPublic: true,
    })!;
    const binge = sanitizePublicProfile({
      uid: 'u2',
      displayName: 'Ken',
      primaryLanguage: 'ja',
      languages: ['ja'],
      weeklyActiveDays: 2,
      weeklyVerifiedMinutes: 400,
      monthlyActiveDays: 5,
      monthlyVerifiedMinutes: 900,
      currentStreak: 2,
      isPublic: true,
    })!;
    const hidden = sanitizePublicProfile({
      uid: 'u3',
      displayName: 'Secret',
      primaryLanguage: 'ja',
      isPublic: false,
    })!;
    const spanishOnly = sanitizePublicProfile({
      uid: 'u4',
      displayName: 'Luis',
      primaryLanguage: 'es',
      languages: ['es'],
      weeklyActiveDays: 7,
      isPublic: true,
    })!;

    const byConsistency = sortLeaderboardEntries([binge, consistent, hidden, spanishOnly], {
      period: 'weekly',
      mode: 'consistency',
      language: 'ja',
    });
    expect(byConsistency.map((e) => e.uid)).toEqual(['u1', 'u2']);

    const byMinutes = sortLeaderboardEntries([consistent, binge], {
      period: 'monthly',
      mode: 'minutes',
      language: 'all',
    });
    expect(byMinutes.map((e) => e.uid)).toEqual(['u2', 'u1']);
  });
});
