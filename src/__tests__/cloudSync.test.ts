import { describe, expect, test } from '@rstest/core';

import {
  formatSyncTimestamp,
  resolveCloudSyncMerge,
  validateCloudAuthInput,
} from '../features/profile/logic/cloudSync';
import { createDefaultPersistedState } from '../shared/services/storageMigration';
import type { ImmersionLog, PersistedState } from '../shared/types/immersion';

function makeLog(overrides: Partial<ImmersionLog> = {}): ImmersionLog {
  return {
    id: 'cs-1',
    category: 'listening_active',
    media: 'anime',
    durationMinutes: 30,
    createdAt: '2026-12-24T01:00:00.000Z',
    dateKey: '2026-12-24',
    language: 'ja',
    source: 'live_timer',
    verifiedLiveMinutes: 30,
    ...overrides,
  };
}

function makeState(overrides: Partial<PersistedState> = {}): PersistedState {
  return {
    ...createDefaultPersistedState(),
    onboardingCompleted: true,
    ...overrides,
  };
}

describe('Cloud Sync service (KTL-019)', () => {
  test('validates email and password for sign-in and sign-up', () => {
    const badEmail = validateCloudAuthInput('bad-email', 'secret123', 'signin');
    expect(badEmail.ok).toBe(false);
    expect(badEmail.emailError).toBe('Masukkan alamat email yang valid.');
    expect(badEmail.passwordError).toBeUndefined();

    const shortPass = validateCloudAuthInput('user@example.com', '123', 'signup');
    expect(shortPass.ok).toBe(false);
    expect(shortPass.emailError).toBeUndefined();
    expect(shortPass.passwordError).toBe('Kata sandi minimal 6 karakter.');

    const emptyPass = validateCloudAuthInput('user@example.com', '', 'signin');
    expect(emptyPass.ok).toBe(false);
    expect(emptyPass.emailError).toBeUndefined();
    expect(emptyPass.passwordError).toBe('Kata sandi wajib diisi.');

    const bothBad = validateCloudAuthInput('bad-email', '12', 'signup');
    expect(bothBad.ok).toBe(false);
    expect(bothBad.emailError).toBe('Masukkan alamat email yang valid.');
    expect(bothBad.passwordError).toBe('Kata sandi minimal 6 karakter.');

    expect(validateCloudAuthInput(' user@example.com ', 'secret123', 'signup')).toEqual({
      ok: true,
      email: 'user@example.com',
      password: 'secret123',
    });
  });

  test('resolveCloudSyncMerge uploads local state when cloud is empty', () => {
    const local = makeState({ logs: [makeLog({ id: 'local-1' })] });
    const out = resolveCloudSyncMerge(local, '');
    expect(out.addedFromCloud).toBe(0);
    expect(out.state.logs).toHaveLength(1);
    expect(JSON.parse(out.serializedForCloud).logs[0].id).toBe('local-1');
  });

  test('resolveCloudSyncMerge deduplicates and merges remote + local sessions', () => {
    const local = makeState({
      logs: [
        makeLog({ id: 'shared', createdAt: '2026-12-20T10:00:00.000Z' }),
        makeLog({ id: 'local-only', createdAt: '2026-12-22T10:00:00.000Z' }),
      ],
    });
    const remote = makeState({
      logs: [
        makeLog({ id: 'shared', createdAt: '2026-12-20T10:00:00.000Z' }),
        makeLog({ id: 'cloud-new', createdAt: '2026-12-24T10:00:00.000Z' }),
      ],
    });

    const out = resolveCloudSyncMerge(local, JSON.stringify(remote));
    expect(out.addedFromCloud).toBe(1);
    expect(out.skippedDuplicates).toBe(1);
    expect(out.state.logs.map((l) => l.id)).toEqual(['cloud-new', 'local-only', 'shared']);
  });

  test('formatSyncTimestamp handles empty and valid ISO strings', () => {
    expect(formatSyncTimestamp(null)).toBe('Belum pernah disinkronkan');
    const formatted = formatSyncTimestamp('2026-12-24T02:15:00.000Z');
    expect(formatted).toContain('Des 2026 •');
  });
});
