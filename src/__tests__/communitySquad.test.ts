import { describe, expect, it } from '@rstest/core';

import {
  buildCreateSquadPayload,
  computeSquadCollectiveProgress,
  generateInviteCode,
  isValidInviteCode,
  normalizeInviteCode,
  sanitizeStudySquad,
} from '../features/community/logic/communitySquad';

describe('communitySquad (KTL-058)', () => {
  it('generates, normalizes, and validates 6-character invite codes', () => {
    const code = generateInviteCode(() => 0.42);
    expect(code.length).toBe(6);
    expect(isValidInviteCode(code)).toBe(true);
    expect(normalizeInviteCode(' ab-12_cd99 ')).toBe('AB12CD');
    expect(isValidInviteCode('AB12CD')).toBe(true);
    expect(isValidInviteCode('AB12')).toBe(false);
    expect(isValidInviteCode('AB-12!')).toBe(false);
  });

  it('clamps create squad payload values to Firestore rules bounds', () => {
    const payload = buildCreateSquadPayload({
      name: '  Tim Jepang Malam  ',
      language: 'ja',
      dailyTargetMinutes: 999,
      challengeDays: 2,
      inviteCode: 'sq 20 27',
    });
    expect(payload.name).toBe('Tim Jepang Malam');
    expect(payload.language).toBe('ja');
    expect(payload.dailyTargetMinutes).toBe(360);
    expect(payload.challengeDays).toBe(7);
    expect(payload.inviteCode).toBe('SQ2027');
  });

  it('sanitizes StudySquad records and rejects invalid documents', () => {
    expect(sanitizeStudySquad({ id: 's1' })).toBeNull();
    const squad = sanitizeStudySquad({
      id: 'squad_1',
      ownerUid: 'u1',
      name: 'Anime Immersion Crew',
      inviteCode: 'jp77ab',
      language: 'ja',
      memberUids: ['u1', 'u1', 'u2'],
      dailyTargetMinutes: 20,
      challengeDays: 30,
      members: [
        {
          uid: 'u1',
          displayName: 'Aiko',
          avatarInitials: 'AI',
          avatarUrl: 'https://example.com/aiko.png',
          titleId: 't1',
          titleName: 'Rising Star',
          titleRarity: 'rare',
          primaryLanguage: 'ja',
          languages: ['ja'],
          currentStreak: 12,
          weeklyVerifiedMinutes: 180,
          monthlyVerifiedMinutes: 600,
          weeklyActiveDays: 6,
          monthlyActiveDays: 22,
          isPublic: true,
        },
        {
          uid: 'u2',
          displayName: 'Budi',
          avatarInitials: 'BU',
          titleId: 't0',
          titleName: 'Wanderer',
          titleRarity: 'common',
          primaryLanguage: 'ja',
          languages: ['ja'],
          currentStreak: 5,
          weeklyVerifiedMinutes: 240,
          monthlyVerifiedMinutes: 300,
          weeklyActiveDays: 7,
          monthlyActiveDays: 15,
          isPublic: true,
        },
      ],
    });
    expect(squad).not.toBeNull();
    expect(squad?.inviteCode).toBe('JP77AB');
    expect(squad?.memberUids).toEqual(['u1', 'u2']);
    expect(squad?.members.length).toBe(2);
    expect(squad?.members[0]?.avatarUrl).toBe('https://example.com/aiko.png');

    const progress = computeSquadCollectiveProgress(squad!);
    expect(progress.memberCount).toBe(2);
    expect(progress.totalTargetMinutes).toBe(1200);
    expect(progress.totalAchievedMinutes).toBe(900);
    expect(progress.percent).toBe(75);
    expect(progress.activeMembersCount).toBe(2);
    expect(progress.rankedMembers.map((m) => m.uid)).toEqual(['u2', 'u1']);
  });

  it('uses weeklyVerifiedMinutes when challengeDays is 7 or less', () => {
    const squad = sanitizeStudySquad({
      id: 'squad_week',
      ownerUid: 'u1',
      name: 'Sprint 7 Hari',
      inviteCode: 'WK7788',
      language: 'all',
      memberUids: ['u1'],
      dailyTargetMinutes: 30,
      challengeDays: 7,
      members: [
        {
          uid: 'u1',
          displayName: 'Aiko',
          weeklyVerifiedMinutes: 105,
          monthlyVerifiedMinutes: 500,
          weeklyActiveDays: 4,
        },
      ],
    })!;
    const progress = computeSquadCollectiveProgress(squad);
    expect(progress.totalTargetMinutes).toBe(210);
    expect(progress.totalAchievedMinutes).toBe(105);
    expect(progress.percent).toBe(50);
  });
});
