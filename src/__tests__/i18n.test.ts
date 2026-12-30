import { afterEach, describe, expect, it } from '@rstest/core';

import { evaluateAchievements, RARITY_META } from '../features/profile/logic/achievements';
import { formatDetectedDeviceName, OEM_ROM_GUIDE_MAP } from '../features/profile/logic/oemGuide';
import { buildMonthlyComparison } from '../features/stats/logic/monthlyTrends';
import { getActiveLocale, setActiveLocale, STRINGS } from '../shared/locales';
import { getWrappedSummary } from '../shared/services/analytics';
import { formatDuration, formatReadableDate } from '../shared/services/dateUtils';
import { migratePersistedState } from '../shared/services/storageMigration';

describe('i18n multi-language UI (KTL-044)', () => {
  afterEach(() => {
    setActiveLocale('id');
  });

  it('defaults to Indonesian and switches dynamically to English and Japanese across all domains', () => {
    expect(getActiveLocale()).toBe('id');
    expect(STRINGS.navigation.tabs.dashboard).toBe('Beranda');
    expect(STRINGS.dashboard.hero.startTimer).toBe('+ Mulai Timer');
    expect(STRINGS.track.ui.liveTimer).toBe('Live Timer');
    expect(STRINGS.history.ui.riwayatMasihKosong).toBe('Riwayat Masih Kosong');
    expect(STRINGS.library.ui.pustakaKonten).toBe('Pustaka Konten');
    expect(STRINGS.phrasebook.screen.title).toBe('Bank Kalimat');
    expect(STRINGS.catalogs.ui.kategoriRefold).toBe('Kategori Refold');
    expect(STRINGS.stats.layout.manageBtn).toBe('Atur Card');
    expect(STRINGS.profile.ui.pengaturanAplikasi).toBe('Pengaturan Aplikasi');

    setActiveLocale('en');
    expect(getActiveLocale()).toBe('en');
    expect(STRINGS.navigation.tabs.dashboard).toBe('Home');
    expect(STRINGS.dashboard.hero.startTimer).toBe('+ Start Timer');
    expect(STRINGS.history.ui.riwayatMasihKosong).toBe('History Is Empty');
    expect(STRINGS.library.ui.pustakaKonten).toBe('Media Library');
    expect(STRINGS.phrasebook.screen.title).toBe('Phrasebook');
    expect(STRINGS.catalogs.ui.kategoriRefold).toBe('Refold Categories');
    expect(STRINGS.stats.layout.manageBtn).toBe('Customize');
    expect(STRINGS.profile.ui.pengaturanAplikasi).toBe('App Settings');
    expect(STRINGS.profile.uiLanguage.label).toBe('App Language');

    setActiveLocale('ja');
    expect(getActiveLocale()).toBe('ja');
    expect(STRINGS.navigation.tabs.dashboard).toBe('ホーム');
    expect(STRINGS.dashboard.hero.startTimer).toBe('+ タイマー開始');
    expect(STRINGS.history.ui.riwayatMasihKosong).toBe('履歴がありません');
    expect(STRINGS.library.ui.pustakaKonten).toBe('コンテンツライブラリ');
    expect(STRINGS.phrasebook.screen.title).toBe('フレーズ帳');
    expect(STRINGS.catalogs.ui.kategoriRefold).toBe('Refoldカテゴリ');
    expect(STRINGS.stats.layout.manageBtn).toBe('カード設定');
    expect(STRINGS.profile.ui.pengaturanAplikasi).toBe('アプリ設定');
    expect(STRINGS.profile.uiLanguage.label).toBe('アプリ言語');
  });

  it('preserves key template placeholders across locales', () => {
    const extractVars = (s: string) =>
      Array.from(new Set(s.match(/\{\w+\}/g) ?? [])).sort();

    const samples = [
      () => STRINGS.dashboard.hero.dailyTarget,
      () => STRINGS.dashboard.hub.libraryCount,
      () => STRINGS.history.filters.applyWithCount,
      () => STRINGS.library.header.summary,
      () => STRINGS.phrasebook.screen.subtitle,
      () => STRINGS.stats.layout.hiddenCount,
      () => STRINGS.stats.streakProtection.freezeQuota,
      () => STRINGS.profile.youtubeImport.sheetSubtitle,
    ];

    for (const getter of samples) {
      setActiveLocale('id');
      const idVars = extractVars(getter());
      setActiveLocale('en');
      expect(extractVars(getter())).toEqual(idVars);
      setActiveLocale('ja');
      expect(extractVars(getter())).toEqual(idVars);
    }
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

  it('localizes achievements, rarities, monthly trends, and wrapped summaries in Japanese', () => {
    setActiveLocale('ja');

    expect(RARITY_META.common.label).toBe('コモン');
    expect(RARITY_META.legendary.label).toBe('レジェンダリー');

    const achievements = evaluateAchievements([], '2026-12-30', 60);
    expect(achievements[0].title).toBe('新米の旅人');
    expect(achievements[0].name).toBe('最初の一歩');

    const trends = buildMonthlyComparison(
      [
        {
          id: 't1',
          category: 'listening_active',
          media: 'anime',
          durationMinutes: 60,
          createdAt: '2026-12-10T10:00:00.000Z',
          dateKey: '2026-12-10',
          language: 'ja',
        },
      ],
      '2026-12-30',
      6,
      'ja',
    );
    expect(trends.current.label).toBe('12月');
    expect(trends.current.fullLabel).toBe('2026年12月');
    expect(trends.totalMinutesDelta.label).toBe('新規');

    const wrapped = getWrappedSummary([], '2026-12-30', 60, 'weekly');
    expect(wrapped.periodLabel).toBe('週間まとめ');
    expect(wrapped.dateRangeLabel).toBe('12月24日〜12月30日 (2026年)');

    expect(formatDetectedDeviceName({})).toBe('Android端末');
    expect(OEM_ROM_GUIDE_MAP.generic.shortLabel).toBe('標準');
    expect(OEM_ROM_GUIDE_MAP.flyme.steps[0].title).toBe('バックグラウンド実行を許可');

    setActiveLocale('en');
    expect(formatDetectedDeviceName({})).toBe('Android Device');
    expect(OEM_ROM_GUIDE_MAP.generic.shortLabel).toBe('Standard');
    expect(OEM_ROM_GUIDE_MAP.flyme.steps[0].title).toBe('Allow Background Running');
  });
});
