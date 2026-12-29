import { describe, expect, test } from '@rstest/core';

import { getSystemBarsConfig, resolveBackStep } from '../shared/hooks/useAndroidBackHandler';

describe('resolveBackStep', () => {
  test('closes achievements modal back to profile', () => {
    expect(resolveBackStep('achievements', 'dashboard')).toEqual({
      handled: true,
      nextProfileView: 'profile',
      nextTab: 'dashboard',
    });
  });

  test('exits edit-profile back to profile', () => {
    expect(resolveBackStep('edit-profile', 'stats')).toEqual({
      handled: true,
      nextProfileView: 'profile',
      nextTab: 'stats',
    });
  });

  test('exits profile back to active tab', () => {
    expect(resolveBackStep('profile', 'history')).toEqual({
      handled: true,
      nextProfileView: 'none',
      nextTab: 'history',
    });
  });

  test('navigates non-dashboard tabs back to dashboard', () => {
    expect(resolveBackStep('none', 'track')).toEqual({
      handled: true,
      nextProfileView: 'none',
      nextTab: 'dashboard',
    });
    expect(resolveBackStep('none', 'stats')).toEqual({
      handled: true,
      nextProfileView: 'none',
      nextTab: 'dashboard',
    });
  });

  test('returns handled=false on root dashboard so OS can exit', () => {
    expect(resolveBackStep('none', 'dashboard')).toEqual({
      handled: false,
      nextProfileView: 'none',
      nextTab: 'dashboard',
    });
  });
});

describe('getSystemBarsConfig', () => {
  test('returns dark system bars for dark and midnight themes and light bars for light theme', () => {
    expect(getSystemBarsConfig('dark')).toEqual({
      statusBarColor: '#0B0F17',
      navigationBarColor: '#131A26',
      isLight: false,
    });
    expect(getSystemBarsConfig('midnight')).toEqual({
      statusBarColor: '#050811',
      navigationBarColor: '#0C1222',
      isLight: false,
    });
    expect(getSystemBarsConfig('light')).toEqual({
      statusBarColor: '#F1F5F9',
      navigationBarColor: '#FFFFFF',
      isLight: true,
    });
  });
});
