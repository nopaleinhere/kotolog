import { describe, expect, it } from '@rstest/core';

import {
  createChallengeSprint,
  deleteChallengeSprint,
  evaluateChallenge,
  sanitizeChallenges,
} from '../features/dashboard/logic/challenges';
import type { ChallengeSprintItem, ImmersionLog } from '../shared/types/immersion';

const makeLog = (overrides: Partial<ImmersionLog>): ImmersionLog => ({
  id: 'l1',
  category: 'listening_active',
  media: 'anime',
  durationMinutes: 30,
  createdAt: '2026-12-10T12:00:00.000Z',
  dateKey: '2026-12-10',
  language: 'ja',
  ...overrides,
});

describe('challenges (KTL-038)', () => {
  it('creates, sanitizes, and deletes challenge sprints', () => {
    const list = createChallengeSprint([], {
      title: '30-Day Listening Sprint',
      type: 'active_days',
      targetValue: 30,
      language: 'ja',
      category: 'listening_active',
      startDateKey: '2026-12-01',
      endDateKey: '2026-12-30',
    });
    expect(list).toHaveLength(1);
    expect(list[0].title).toBe('30-Day Listening Sprint');

    const sanitized = sanitizeChallenges([list[0], { bad: true }, null]);
    expect(sanitized).toHaveLength(1);

    const afterDelete = deleteChallengeSprint(list, list[0].id);
    expect(afterDelete).toHaveLength(0);
  });

  it('evaluates active_days challenge including passive listening', () => {
    const challenge: ChallengeSprintItem = {
      id: 'c1',
      title: 'Listening Sprint',
      type: 'active_days',
      targetValue: 4,
      language: 'ja',
      category: 'listening_active',
      startDateKey: '2026-12-01',
      endDateKey: '2026-12-15',
      createdAt: '2026-12-01T00:00:00.000Z',
    };
    const logs: ImmersionLog[] = [
      makeLog({ id: '1', dateKey: '2026-12-01', category: 'listening_active' }),
      makeLog({ id: '2', dateKey: '2026-12-02', category: 'listening_passive' }),
      makeLog({ id: '3', dateKey: '2026-12-02', category: 'listening_active' }), // same day
      makeLog({ id: '4', dateKey: '2026-12-03', category: 'reading' }), // different category
      makeLog({ id: '5', dateKey: '2026-12-04', language: 'en' }), // different language
    ];
    const ev = evaluateChallenge(challenge, logs, '2026-12-05');
    expect(ev.currentValue).toBe(2);
    expect(ev.percent).toBe(50);
    expect(ev.status).toBe('active');
    expect(ev.daysRemaining).toBe(10);
    expect(ev.badgeLabel).toBe('Sisa 10 hr');
  });

  it('marks hours challenge as completed or expired properly', () => {
    const challenge: ChallengeSprintItem = {
      id: 'c2',
      title: 'Reading 2j',
      type: 'hours',
      targetValue: 120,
      language: 'all',
      category: 'reading',
      startDateKey: '2026-12-01',
      endDateKey: '2026-12-10',
      createdAt: '2026-12-01T00:00:00.000Z',
    };
    const done = evaluateChallenge(
      challenge,
      [
        makeLog({ id: '1', category: 'reading', durationMinutes: 60 }),
        makeLog({ id: '2', category: 'reading_intensive', durationMinutes: 75 }),
      ],
      '2026-12-12',
    );
    expect(done.status).toBe('completed');
    expect(done.percent).toBe(100);
    expect(done.badgeLabel).toBe('Selesai');

    const expired = evaluateChallenge(challenge, [], '2026-12-12');
    expect(expired.status).toBe('expired');
    expect(expired.badgeLabel).toBe('Berakhir');
  });
});
