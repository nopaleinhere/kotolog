import { describe, expect, it } from '@rstest/core';

import {
  applyOptimisticCheer,
  buildCommunityPostPayload,
  buildReportPayload,
  detectShareableMilestones,
  filterBlockedPosts,
  filterBlockedProfiles,
  filterUnsharedMilestones,
  getMilestoneSignature,
  sanitizeCommunityFeedPost,
} from '../features/community/logic/communityFeed';
import type { ChallengeSprintItem, ImmersionLog, MediaLibraryItem } from '../shared/types/immersion';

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
  };
}

describe('communityFeed (KTL-057)', () => {
  it('sanitizes feed posts and enforces cheersCount sum and valid enums', () => {
    const post = sanitizeCommunityFeedPost({
      id: 'p1',
      authorUid: 'u1',
      authorName: 'Aiko Tanaka',
      authorAvatarUrl: 'https://example.com/aiko.png',
      kind: 'streak',
      title: 'Streak 7 Hari',
      language: 'ja',
      cheerCounts: { fire: 2, clap: 1, star: 0 },
      myCheer: 'fire',
    });
    expect(post).not.toBeNull();
    expect(post?.authorInitials).toBe('AT');
    expect(post?.authorAvatarUrl).toBe('https://example.com/aiko.png');
    expect(post?.cheersCount).toBe(3);
    expect(post?.myCheer).toBe('fire');
    const badAvatar = sanitizeCommunityFeedPost({
      id: 'p2',
      authorUid: 'u2',
      authorName: 'Bob',
      authorAvatarUrl: 'javascript:alert(1)',
      title: 'Milestone',
    });
    expect(badAvatar?.authorAvatarUrl).toBeUndefined();
    expect(sanitizeCommunityFeedPost({ id: 'bad' })).toBeNull();
  });

  it('toggles optimistic cheer reactions cleanly without double counting', () => {
    const base = sanitizeCommunityFeedPost({
      id: 'p1',
      authorUid: 'u1',
      authorName: 'Aiko',
      title: 'Streak 7 Hari',
      cheerCounts: { fire: 1, clap: 0, star: 0 },
      myCheer: null,
    })!;

    const fired = applyOptimisticCheer(base, 'fire');
    expect(fired.myCheer).toBe('fire');
    expect(fired.cheerCounts.fire).toBe(2);
    expect(fired.cheersCount).toBe(2);

    const switched = applyOptimisticCheer(fired, 'clap');
    expect(switched.myCheer).toBe('clap');
    expect(switched.cheerCounts.fire).toBe(1);
    expect(switched.cheerCounts.clap).toBe(1);
    expect(switched.cheersCount).toBe(2);

    const cleared = applyOptimisticCheer(switched, 'clap');
    expect(cleared.myCheer).toBeNull();
    expect(cleared.cheersCount).toBe(1);
  });

  it('filters blocked users from both feed and leaderboard', () => {
    const posts = [
      { id: '1', authorUid: 'u1' },
      { id: '2', authorUid: 'u2' },
    ];
    expect(filterBlockedPosts(posts, ['u2']).map((p) => p.id)).toEqual(['1']);

    const profiles = [{ uid: 'u1' }, { uid: 'u2' }];
    expect(filterBlockedProfiles(profiles, ['u1']).map((p) => p.uid)).toEqual(['u2']);
  });

  it('builds Firestore-compliant post and report payloads', () => {
    const postPayload = buildCommunityPostPayload({
      authorName: 'Naufal',
      titleRarity: 'rare',
      kind: 'milestone',
      title: 'Tembus 10 Jam',
      subtitle: 'Konsisten setiap hari',
      language: 'ja',
    });
    expect(postPayload.cheersCount).toBe(0);
    expect(postPayload.authorInitials).toBe('NA');

    const reportPayload = buildReportPayload({
      targetType: 'post',
      targetId: 'post_123',
      reason: 'spam',
      details: 'Promo link spam',
    });
    expect(reportPayload.targetType).toBe('post');
    expect(reportPayload.reason).toBe('spam');
  });

  it('detects shareable milestones from live timer logs, series, and challenges', () => {
    const logs = Array.from({ length: 7 }, (_, i) =>
      makeLog({
        id: `l${i}`,
        dateKey: `2026-12-${String(25 + i).padStart(2, '0')}`,
        durationMinutes: 60,
        source: 'live_timer',
      }),
    );
    const mediaLibrary: MediaLibraryItem[] = [
      {
        id: 'm1',
        title: 'Shirobako',
        language: 'ja',
        media: 'anime',
        category: 'listening_active',
        status: 'completed',
        totalUnits: 24,
        completedUnits: 24,
        unitLabel: 'ep',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-31T00:00:00.000Z',
      },
    ];
    const challenges: ChallengeSprintItem[] = [
      {
        id: 'c1',
        title: 'Sprint 5 Hari',
        type: 'active_days',
        targetValue: 5,
        language: 'ja',
        startDateKey: '2026-12-25',
        endDateKey: '2026-12-31',
        createdAt: '2026-12-25T00:00:00.000Z',
      },
    ];

    const candidates = detectShareableMilestones({
      logs,
      mediaLibrary,
      challenges,
      selectedLanguage: 'ja',
      todayKey: '2026-12-31',
    });
    expect(candidates.some((c) => c.kind === 'streak')).toBe(true);
    expect(candidates.some((c) => c.kind === 'milestone')).toBe(true);
    expect(candidates.some((c) => c.kind === 'series_complete')).toBe(true);
    expect(candidates.some((c) => c.kind === 'challenge')).toBe(true);
  });

  it('excludes milestones already shared by currentUid and respects session keys', () => {
    const candidates = [
      {
        id: 'c1',
        kind: 'streak' as const,
        title: 'Streak 7 Hari',
        subtitle: 'Sub',
        language: 'ja' as const,
      },
      {
        id: 'c2',
        kind: 'milestone' as const,
        title: 'Tembus 5 Jam Live Timer',
        subtitle: 'Sub',
        language: 'ja' as const,
      },
    ];
    const posts = [
      sanitizeCommunityFeedPost({
        id: 'p1',
        authorUid: 'me',
        authorName: 'Me',
        kind: 'streak',
        title: 'streak 7 hari',
        language: 'ja',
      })!,
      sanitizeCommunityFeedPost({
        id: 'p2',
        authorUid: 'other',
        authorName: 'Other',
        kind: 'milestone',
        title: 'Tembus 5 Jam Live Timer',
        language: 'ja',
      })!,
    ];

    const remaining = filterUnsharedMilestones(candidates, posts, 'me');
    expect(remaining.map((c) => c.id)).toEqual(['c2']);

    const afterSessionShare = filterUnsharedMilestones(candidates, posts, 'me', [
      getMilestoneSignature(candidates[1]!),
    ]);
    expect(afterSessionShare).toEqual([]);
  });
});
