import { afterEach, describe, expect, it } from '@rstest/core';

import { getActiveLocale, setActiveLocale, STRINGS } from '../shared/locales';
import { formatDuration, formatReadableDate } from '../shared/services/dateUtils';
import { migratePersistedState } from '../shared/services/storageMigration';

describe('i18n multi-language UI (KTL-044)', () => {
  afterEach(() => {
    setActiveLocale('id');
  });

  it('defaults to Indonesian and switches dynamically to English and Japanese', () => {
    expect(getActiveLocale()).toBe('id');
    expect(STRINGS.navigation.tabs.dashboard).toBe('Beranda');
    expect(STRINGS.stats.layout.manageBtn).toBe('Atur Card');

    setActiveLocale('en');
    expect(getActiveLocale()).toBe('en');
    expect(STRINGS.navigation.tabs.dashboard).toBe('Home');
    expect(STRINGS.stats.layout.manageBtn).toBe('Customize');
    expect(STRINGS.profile.uiLanguage.label).toBe('App Language');

    setActiveLocale('ja');
    expect(getActiveLocale()).toBe('ja');
    expect(STRINGS.navigation.tabs.dashboard).toBe('ホーム');
    expect(STRINGS.stats.layout.manageBtn).toBe('カード設定');
    expect(STRINGS.profile.uiLanguage.label).toBe('アプリ言語');
  });

  it('falls back safely to Indonesian for untranslated nested keys', () => {
    setActiveLocale('en');
    expect(typeof STRINGS.history.ui.filterRiwayat).toBe('string');
    expect(STRINGS.history.ui.filterRiwayat).toBe('Filter History');
    expect(STRINGS.catalogs.ui.aturJudulDeskripsiDan.length).toBeGreaterThan(0);
  });

  it('formats durations and dates according to the active locale', () => {
    expect(formatDuration(90)).toBe('1j 30m');
    expect(formatReadableDate('2026-12-29', '2026-12-29')).toBe('Hari Ini • 29 Des 2026');

    setActiveLocale('en');
    expect(formatDuration(90)).toBe('1h 30m');
    expect(formatReadableDate('2026-12-29', '2026-12-29')).toBe('Today • 29 Dec 2026');

    setActiveLocale('ja');
    expect(formatDuration(90)).toBe('1時間 30分');
    expect(formatReadableDate('2026-12-29', '2026-12-29')).toBe('今日 • 2026年12月29日');
  });

  it('sanitizes uiLocale in storageMigration safely', () => {
    expect(migratePersistedState({ settings: { uiLocale: 'en' } }).settings.uiLocale).toBe('en');
    expect(migratePersistedState({ settings: { uiLocale: 'ja' } }).settings.uiLocale).toBe('ja');
    expect(migratePersistedState({ settings: { uiLocale: 'fr' } }).settings.uiLocale).toBe('id');
    expect(migratePersistedState({}).settings.uiLocale).toBe('id');
  });
});
