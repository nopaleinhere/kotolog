import { describe, expect, test } from '@rstest/core';

import { getAppEnvironment, getFirebaseConfig, isFirebaseConfigured } from '../config/firebase';

describe('firebase environment config', () => {
  test('defaults to development when no native or env override is set', () => {
    expect(getAppEnvironment()).toBe('development');
    const cfg = getFirebaseConfig();
    expect(cfg.env).toBe('development');
    expect(isFirebaseConfigured()).toBe(false);
  });
});
