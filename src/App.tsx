import { useEffect, useMemo, useRef, useState } from '@lynx-js/react';

import './App.css';
import avatarDefault from './assets/avatar-default.png';
import {
  BottomTabBar,
  ExpandChevron,
  Icon,
  OnboardingDialogs,
  PageTransitionLayer,
  ShareCaptureSheet,
  SplashScreen,
  TitleCrestBadge,
} from './shared/components';
import { OVERLAY_SURFACE_GUARD, OVERLAY_TOUCH_GUARD } from './shared/components/overlayTouchGuard';
import { LANGUAGE_MAP, LANGUAGES } from './shared/constants/immersion';
import {
  communitySyncPublicProfile,
  consumeTopBackOverlay,
  getInitialActiveLiveTimer,
  getInitialNetworkOnline,
  getInitialSharedContent,
  getInitialShortcutAction,
  type ProfileView,
  resolveBackStep,
  type SharedContentPayload,
  syncTimerNotification,
  useAndroidBackHandler,
  useHasBackOverlay,
  useNativeLogsAddedListener,
  useNetworkStatusListener,
  useSharedContentListener,
  useShortcutActionListener,
  useSystemBars,
  useTimerNotificationActionListener,
} from './shared/hooks/useAndroidBackHandler';
import { getLocalDateKey } from './shared/services/analytics';
import { sanitizeImmersionLog } from './shared/services/storageMigration';
import { trackDatadogView, type DatadogView } from './shared/services/datadogRum';
import {
  MediaTypeListScreen,
  RefoldCategoryListScreen,
  resolveCategoryMeta,
  resolveMediaMeta,
} from './features/catalogs';
import {
  buildPublicProfilePayload,
  CommunityScreen,
  computeVerifiedCommunityStats,
} from './features/community';
import { DashboardScreen } from './features/dashboard';
import { HistoryScreen } from './features/history';
import { MediaLibraryScreen } from './features/library';
import { PhrasebookScreen } from './features/phrasebook';
import {
  AchievementsModal,
  AuthScreen,
  EditProfileScreen,
  evaluateAchievements,
  getActiveTitle,
  ProfileScreen,
  RARITY_META,
  TitleUnlockCelebration,
} from './features/profile';
import {
  captureSnapshot,
  loadSnapshots,
  shouldRunAutoSnapshot,
} from './features/profile/logic/snapshotBackup';
import { StatsScreen } from './features/stats';
import { FocusModeOverlay, TrackScreen } from './features/track';
import { appStore, timerStore, useAppFacade } from './state/useKotoLogStore';
import type { AchievementProgress, TabId } from './shared/types/immersion';
import { setActiveLocale, STRINGS } from './shared/locales';

const TAB_ORDER: Record<TabId, number> = {
  dashboard: 0,
  track: 1,
  history: 2,
  stats: 3,
  community: 4,
};

interface AppProps {
  skipSplash?: boolean;
  skipAuth?: boolean;
}

export function App({ skipSplash = false, skipAuth = false }: AppProps) {
  const store = useAppFacade();
  const initialShortcutRef = useRef<string | null>(getInitialShortcutAction());
  const [resumedLiveTimer] = useState(() => getInitialActiveLiveTimer() !== null);
  const handledColdShortcutRef = useRef(false);
  const autoSnapshotCheckedRef = useRef(false);
  const lastCommunitySyncPayloadRef = useRef<string | null>(null);

  useEffect(() => {
    if (autoSnapshotCheckedRef.current) return;
    if (!store.onboardingCompleted || store.settings.autoBackupEnabled === false) return;
    if (store.logs.length === 0) return;
    autoSnapshotCheckedRef.current = true;
    const existing = loadSnapshots();
    if (shouldRunAutoSnapshot(existing, 24)) {
      captureSnapshot(store.getPersistedStateSnapshot(), 'auto');
    }
  }, [store.onboardingCompleted, store.settings.autoBackupEnabled, store.logs.length]);
  const startFromShortcut =
    initialShortcutRef.current === 'start_timer' ||
    initialShortcutRef.current === 'start_countdown';
  const jumpDirectlyToTimer = startFromShortcut || resumedLiveTimer;

  const [activeTab, setActiveTab] = useState<TabId>(jumpDirectlyToTimer ? 'track' : 'dashboard');
  const [requestedTrackMode, setRequestedTrackMode] = useState<'timer' | 'quick'>('timer');
  const [tabDirection, setTabDirection] = useState<'none' | 'forward' | 'backward'>('none');
  const [profileView, setProfileView] = useState<ProfileView>('none');
  const [showAuthFromProfile, setShowAuthFromProfile] = useState(false);
  const [isNetworkOnline, setIsNetworkOnline] = useState<boolean>(() => getInitialNetworkOnline());
  const [sharedCapture, setSharedCapture] = useState<SharedContentPayload | null>(() =>
    getInitialSharedContent(),
  );
  const [languageModalOpen, setLanguageModalOpen] = useState(false);

  useSharedContentListener((payload) => {
    setSharedCapture(payload);
  });

  useNativeLogsAddedListener((logsJson) => {
    try {
      const parsed: unknown = JSON.parse(logsJson);
      if (!Array.isArray(parsed)) return;
      const validLogs = parsed
        .map((item) => sanitizeImmersionLog(item))
        .filter((item): item is NonNullable<typeof item> => item !== null);
      if (validLogs.length > 0) {
        appStore.getState().mergeNativeLogs(validLogs);
      }
    } catch {
      // Ignore malformed native log payload
    }
  });
  const [catalogPicker, setCatalogPicker] = useState<{
    screen: 'refold-categories' | 'media-types';
    selectedId: string;
    onSelect: (id: string) => void;
  } | null>(null);
  const [subScreen, setSubScreen] = useState<'none' | 'media-library' | 'phrasebook'>('none');

  useNetworkStatusListener((online) => {
    setIsNetworkOnline(online);
  });
  const [splashPhase, setSplashPhase] = useState<'visible' | 'exiting' | 'done'>(
    skipSplash || jumpDirectlyToTimer ? 'done' : 'visible',
  );
  const [onboardingStep, setOnboardingStep] = useState<'welcome' | 'goal' | 'done'>(() =>
    store.onboardingCompleted ? 'done' : 'welcome',
  );
  const [unlockQueue, setUnlockQueue] = useState<AchievementProgress[]>([]);
  const [focusMode, setFocusMode] = useState(false);
  const [appToast, setAppToast] = useState<{ text: string; tone: 'danger' | 'success' } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showAppToast = (text: string, tone: 'danger' | 'success' = 'danger') => {
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setAppToast({ text, tone });
    toastTimerRef.current = setTimeout(() => {
      setAppToast(null);
      toastTimerRef.current = null;
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  const handleSelectTab = (nextTab: TabId, trackMode?: 'timer' | 'quick') => {
    if (trackMode) {
      setRequestedTrackMode(trackMode);
    }
    if (nextTab === activeTab) return;
    setTabDirection(TAB_ORDER[nextTab] > TAB_ORDER[activeTab] ? 'forward' : 'backward');
    setActiveTab(nextTab);
  };

  useEffect(() => {
    if (skipSplash || jumpDirectlyToTimer) return;
    const exitTimer = setTimeout(() => {
      setSplashPhase('exiting');
    }, 950);
    const doneTimer = setTimeout(() => {
      setSplashPhase('done');
    }, 1300);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [skipSplash, jumpDirectlyToTimer]);

  const canGoBack =
    profileView !== 'none' ||
    activeTab !== 'dashboard' ||
    unlockQueue.length > 0 ||
    focusMode ||
    languageModalOpen ||
    catalogPicker !== null ||
    subScreen !== 'none';

  useSystemBars(store.settings.theme);

  const activeLanguage = LANGUAGE_MAP[store.selectedLanguage];
  const hasTimerElapsed = store.timerSeconds > 0;

  useEffect(() => {
    const active = store.isTimerRunning || hasTimerElapsed;
    const titlePart = store.sessionTitle.trim();
    const activeCatLabel = resolveCategoryMeta(store.selectedCategory, store.refoldCategories).label;
    const activeMediaLabel = resolveMediaMeta(store.selectedMedia, store.mediaTypes).label;
    const label = titlePart
      ? `${titlePart} • ${activeMediaLabel}`
      : `${activeCatLabel} • ${activeMediaLabel}`;
    const metaJson = active
      ? JSON.stringify({
          language: store.selectedLanguage,
          category: store.selectedCategory,
          media: store.selectedMedia,
          title: titlePart,
          activity: store.sessionActivity.trim(),
          notes: store.sessionNotes.trim(),
          timerMode: store.timerMode,
          countdownTargetSeconds: store.countdownTargetSeconds,
        })
      : '';
    syncTimerNotification(
      active,
      store.isTimerRunning,
      timerStore.getState().timerSeconds,
      label,
      metaJson,
      store.timerMode === 'countdown',
      store.countdownTargetSeconds,
    );
  }, [
    store.isTimerRunning,
    hasTimerElapsed,
    store.selectedLanguage,
    store.selectedCategory,
    store.selectedMedia,
    store.refoldCategories,
    store.mediaTypes,
    store.sessionTitle,
    store.sessionActivity,
    store.sessionNotes,
    store.timerMode,
    store.countdownTargetSeconds,
    store.settings.notificationPermission,
  ]);

  useTimerNotificationActionListener((action, elapsedSeconds) => {
    if (action === 'start_countdown') {
      store.startCountdownFromWidget(elapsedSeconds);
    } else if (action === 'start_stopwatch') {
      store.startStopwatchFromWidget();
    } else if (action === 'toggle') {
      store.syncTimerFromNotification(!store.isTimerRunning, elapsedSeconds);
    } else if (action === 'reset') {
      store.resetTimer();
    } else if (action === 'save') {
      store.saveTimerSession(elapsedSeconds);
    }
  });

  useEffect(() => {
    if (handledColdShortcutRef.current) return;
    handledColdShortcutRef.current = true;
    const action = initialShortcutRef.current;
    if ((action === 'start_timer' || action === 'start_countdown') && store.onboardingCompleted) {
      if (action === 'start_countdown') {
        store.setTimerMode('countdown');
      }
      if (!store.isTimerRunning) {
        store.toggleTimer();
      }
    }
  }, [store]);

  useShortcutActionListener((action) => {
    if (action !== 'start_timer' && action !== 'start_countdown') return;
    setSplashPhase('done');
    setProfileView('none');
    setLanguageModalOpen(false);
    setRequestedTrackMode('timer');
    setActiveTab('track');
    if (action === 'start_countdown') {
      store.setTimerMode('countdown');
    }
    if (onboardingStep === 'done' && !store.isTimerRunning) {
      store.toggleTimer();
    }
  });

  const hasBackOverlay = useHasBackOverlay();

  useAndroidBackHandler(canGoBack || showAuthFromProfile || hasBackOverlay, () => {
    if (splashPhase !== 'done' || onboardingStep !== 'done') {
      return true;
    }
    if (consumeTopBackOverlay()) {
      return true;
    }
    if (showAuthFromProfile) {
      setShowAuthFromProfile(false);
      return true;
    }
    if (catalogPicker) {
      setCatalogPicker(null);
      return true;
    }
    if (subScreen !== 'none') {
      setSubScreen('none');
      return true;
    }
    if (unlockQueue.length > 0) {
      setUnlockQueue((q) => q.slice(1));
      return true;
    }
    if (languageModalOpen) {
      setLanguageModalOpen(false);
      return true;
    }
    if (focusMode) {
      setFocusMode(false);
      return true;
    }
    const step = resolveBackStep(profileView, activeTab);
    if (!step.handled) return false;
    setProfileView(step.nextProfileView);
    if (step.nextTab !== activeTab) {
      handleSelectTab(step.nextTab);
    }
    return true;
  });

  const todayKey = getLocalDateKey(new Date(), store.settings.endOfDayHour);
  setActiveLocale(store.settings.uiLocale ?? 'id');
  const achievements = useMemo(
    () => evaluateAchievements(store.logs, todayKey, store.dailyGoalMinutes),
    [store.logs, todayKey, store.dailyGoalMinutes],
  );
  const prevUnlockedIdsRef = useRef<Set<string>>(
    new Set(achievements.filter((a) => a.unlocked).map((a) => a.id)),
  );

  useEffect(() => {
    const newlyUnlocked = achievements.filter(
      (a) => a.unlocked && !prevUnlockedIdsRef.current.has(a.id),
    );
    if (newlyUnlocked.length > 0) {
      setUnlockQueue((prev) => [...prev, ...newlyUnlocked]);
    }
    prevUnlockedIdsRef.current = new Set(
      achievements.filter((a) => a.unlocked).map((a) => a.id),
    );
  }, [achievements]);

  const activeTitle = useMemo(
    () => getActiveTitle(achievements, store.equippedTitleId),
    [achievements, store.equippedTitleId],
  );
  const unlockedCount = useMemo(
    () => achievements.filter((a) => a.unlocked).length,
    [achievements],
  );
  const rarityMeta = RARITY_META[activeTitle.rarity];
  const isLight = store.settings.theme === 'light';
  const headerTitleColor = isLight ? rarityMeta.lightColor : rarityMeta.color;
  const datadogView: DatadogView | null =
    splashPhase !== 'done'
      ? null
      : onboardingStep !== 'done'
        ? 'onboarding'
        : languageModalOpen
          ? 'language_picker'
          : focusMode
            ? 'focus_mode'
            : profileView === 'edit-profile'
              ? 'edit_profile'
              : profileView === 'achievements'
                ? 'achievements'
                : profileView === 'profile'
                  ? 'profile'
                  : activeTab;

  useEffect(() => {
    'background only';
    if (datadogView) {
      trackDatadogView(datadogView);
    }
  }, [datadogView]);

  useEffect(() => {
    'background only';
    if (
      !store.onboardingCompleted ||
      !isNetworkOnline ||
      store.settings.communityPublicProfile !== true ||
      store.authMode !== 'cloud'
    ) {
      return;
    }
    const timer = setTimeout(() => {
      const stats = computeVerifiedCommunityStats(store.logs, {
        todayKey,
        streakProtection: store.streakProtection,
      });
      const payload = buildPublicProfilePayload({
        userName: store.userName,
        avatarUri: store.avatarUri,
        titleId: activeTitle.id,
        titleName: activeTitle.title,
        titleRarity: activeTitle.rarity,
        primaryLanguage: store.selectedLanguage,
        stats,
        isPublic: true,
      });
      const payloadJson = JSON.stringify(payload);
      if (payloadJson !== lastCommunitySyncPayloadRef.current) {
        lastCommunitySyncPayloadRef.current = payloadJson;
        communitySyncPublicProfile(payloadJson);
      }
    }, 1200);
    return () => {
      clearTimeout(timer);
    };
  }, [
    store.onboardingCompleted,
    isNetworkOnline,
    store.settings.communityPublicProfile,
    store.authMode,
    store.userName,
    store.avatarUri,
    activeTitle.id,
    activeTitle.title,
    activeTitle.rarity,
    store.selectedLanguage,
    store.logs,
    todayKey,
    store.streakProtection,
  ]);

  const appContentClass =
    splashPhase === 'visible'
      ? 'AppContent AppContent--hidden'
      : !skipSplash && !jumpDirectlyToTimer
        ? 'AppContent AppContent--reveal'
        : 'AppContent';

  return (
    <view className={`AppShell AppShell--${store.settings.theme}`}>
      <view className={appContentClass}>
        {activeTab !== 'community' && (
          <view className="TopHeader">
            <view className="ProfileHeader" bindtap={() => setProfileView('profile')}>
              <view className="ProfileAvatarFrame">
                <view className="ProfileAvatarWrap" style={{ borderColor: rarityMeta.color }}>
                  <image src={store.avatarUri || avatarDefault} mode="aspectFill" className="ProfileAvatar" />
                </view>
                <view
                  data-testid="header-auth-status-dot"
                  className={
                    isNetworkOnline
                      ? 'ProfileStatusDot ProfileStatusDot--online'
                      : 'ProfileStatusDot ProfileStatusDot--offline'
                  }
                />
              </view>
              <view className="ProfileInfo">
                <view className="ProfileNameRow">
                  <TitleCrestBadge
                    crestImage={rarityMeta.crestImage}
                    icon={activeTitle.icon}
                    color={rarityMeta.color}
                    size="md"
                  />
                  <text className="ProfileName">{store.userName}</text>
                </view>
                <text
                  className="ProfileTitleLabel"
                  style={{
                    color: headerTitleColor,
                    textShadow: isLight ? 'none' : rarityMeta.textGlow,
                  }}
                >
                  {activeTitle.title}
                </text>
              </view>
            </view>

            <view
              data-testid="header-language-btn"
              className="LanguagePill"
              bindtap={() => setLanguageModalOpen(true)}
            >
              <image src={activeLanguage.flag} mode="aspectFit" className="LanguagePill__flag" />
              <text className="LanguagePill__label">{activeLanguage.label}</text>
              <ExpandChevron
                expanded={languageModalOpen}
                size={12}
                theme={store.settings.theme}
              />
            </view>
          </view>
        )}

        <view className="MainBody">
          <view
            key={activeTab}
            className={tabDirection === 'none' ? 'TabScene' : `TabScene TabScene--${tabDirection}`}
          >
            {activeTab === 'dashboard' && (
              <DashboardScreen
                store={store}
                onNavigate={handleSelectTab}
                onOpenMediaLibrary={() => setSubScreen('media-library')}
                onOpenPhrasebook={() => setSubScreen('phrasebook')}
              />
            )}
            {activeTab === 'track' && !focusMode && (
              <TrackScreen
                store={store}
                initialMode={requestedTrackMode}
                onEnterFocusMode={() => setFocusMode(true)}
                onOpenCategoryPicker={(selectedId, onSelect) =>
                  setCatalogPicker({ screen: 'refold-categories', selectedId, onSelect })
                }
                onOpenMediaPicker={(selectedId, onSelect) =>
                  setCatalogPicker({ screen: 'media-types', selectedId, onSelect })
                }
              />
            )}
            {activeTab === 'history' && (
              <HistoryScreen
                store={store}
                onNavigate={handleSelectTab}
                catalogPickerOpen={catalogPicker !== null}
                onOpenCategoryPicker={(selectedId, onSelect) =>
                  setCatalogPicker({ screen: 'refold-categories', selectedId, onSelect })
                }
                onOpenMediaPicker={(selectedId, onSelect) =>
                  setCatalogPicker({ screen: 'media-types', selectedId, onSelect })
                }
              />
            )}
            {activeTab === 'stats' && <StatsScreen store={store} />}
            {activeTab === 'community' && (
              <CommunityScreen
                store={store}
                isOnline={isNetworkOnline}
                onOpenAuth={() => setShowAuthFromProfile(true)}
              />
            )}
          </view>
        </view>

        <BottomTabBar
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          isTimerRunning={store.isTimerRunning}
          theme={store.settings.theme}
        />
      </view>

      {languageModalOpen && (
        <view
          className="ModalBackdrop ModalBackdrop--center ModalBackdrop--enter"
          {...OVERLAY_TOUCH_GUARD}
        >
          <view className="LanguageDialog ConfirmDialog--enter" {...OVERLAY_SURFACE_GUARD}>
            <view className="LanguageDialog__header">
              <view className="ModalHeader__titleWrap">
                <text className="SectionTitle">{STRINGS.navigation.ui.pilihBahasa}</text>
                <text className="MutedText">{STRINGS.navigation.ui.berandaCatatDanRiwayat}</text>
              </view>
              <view
                className="FilterCloseIconBtn"
                data-testid="lang-modal-close-btn"
                bindtap={() => setLanguageModalOpen(false)}
              >
                <text className="FilterCloseIconBtn__text">✕</text>
              </view>
            </view>

            <view className="LanguageList">
              {LANGUAGES.map((lang) => {
                const selected = store.selectedLanguage === lang.id;
                return (
                  <view
                    key={lang.id}
                    data-testid={`lang-option-${lang.id}`}
                    className={
                      selected
                        ? 'LanguageOption LanguageOption--active'
                        : 'LanguageOption'
                    }
                    style={
                      selected
                        ? { borderColor: lang.color, backgroundColor: lang.softBg }
                        : undefined
                    }
                    bindtap={() => {
                      store.setSelectedLanguage(lang.id);
                      setLanguageModalOpen(false);
                    }}
                  >
                    <view className="LanguageOption__left">
                      <image src={lang.flag} mode="aspectFit" className="LanguageOption__flag" />
                      <view className="LanguageOption__names">
                        <text
                          className="LanguageOption__label"
                          style={selected ? { color: isLight ? '#0f172a' : lang.color } : undefined}
                        >
                          {lang.label}
                        </text>
                        <text className="MutedText">{lang.nativeLabel}</text>
                      </view>
                    </view>
                    {selected && (
                      <text className="LanguageOption__check" style={{ color: lang.color }}>
                        ✓
                      </text>
                    )}
                  </view>
                );
              })}
            </view>
          </view>
        </view>
      )}

      <PageTransitionLayer visible={profileView !== 'none'} zIndex={20}>
        <ProfileScreen
          store={store}
          activeTitle={activeTitle}
          unlockedCount={unlockedCount}
          totalAchievements={achievements.length}
          onBack={() => setProfileView('none')}
          onOpenEditProfile={() => setProfileView('edit-profile')}
          onOpenAchievements={() => setProfileView('achievements')}
          onOpenAuth={() => setShowAuthFromProfile(true)}
          authOpen={showAuthFromProfile}
          onLoggedOut={() => {
            setProfileView('none');
            handleSelectTab('dashboard');
            showAppToast('Kamu telah logout dari akun.', 'danger');
          }}
        />
      </PageTransitionLayer>

      <PageTransitionLayer visible={profileView === 'edit-profile'} zIndex={30}>
        <EditProfileScreen
          store={store}
          achievements={achievements}
          activeTitle={activeTitle}
          onBack={() => setProfileView('profile')}
        />
      </PageTransitionLayer>

      <PageTransitionLayer visible={catalogPicker?.screen === 'refold-categories'} zIndex={75}>
        <RefoldCategoryListScreen
          items={store.refoldCategories}
          selectedId={catalogPicker?.selectedId ?? store.selectedCategory}
          theme={store.settings.theme}
          onSelect={(id) => {
            catalogPicker?.onSelect(id);
          }}
          onBack={() => setCatalogPicker(null)}
          onAdd={store.addCategoryItem}
          onUpdate={store.updateCategoryItem}
          onDelete={store.deleteCategoryItem}
          onToggleStar={store.toggleCategoryStar}
          onMoveUp={store.moveCategoryUp}
          onMoveDown={store.moveCategoryDown}
        />
      </PageTransitionLayer>

      <PageTransitionLayer visible={catalogPicker?.screen === 'media-types'} zIndex={75}>
        <MediaTypeListScreen
          items={store.mediaTypes}
          selectedId={catalogPicker?.selectedId ?? store.selectedMedia}
          theme={store.settings.theme}
          onSelect={(id) => {
            catalogPicker?.onSelect(id);
          }}
          onBack={() => setCatalogPicker(null)}
          onAdd={store.addMediaItem}
          onUpdate={store.updateMediaItem}
          onDelete={store.deleteMediaItem}
          onToggleStar={store.toggleMediaStar}
          onMoveUp={store.moveMediaUp}
          onMoveDown={store.moveMediaDown}
        />
      </PageTransitionLayer>

      <PageTransitionLayer visible={subScreen === 'media-library'} zIndex={60}>
        <MediaLibraryScreen
          store={store}
          onBack={() => setSubScreen('none')}
          onStartTimerForItem={(item) => {
            store.startTimerFromLibraryItem(item);
            setSubScreen('none');
            handleSelectTab('track', 'timer');
          }}
        />
      </PageTransitionLayer>

      <PageTransitionLayer visible={subScreen === 'phrasebook'} zIndex={60}>
        <PhrasebookScreen store={store} onBack={() => setSubScreen('none')} />
      </PageTransitionLayer>

      <PageTransitionLayer visible={focusMode} zIndex={50}>
        <FocusModeOverlay
          visible={focusMode}
          store={store}
          isOnline={isNetworkOnline}
          onExit={() => setFocusMode(false)}
        />
      </PageTransitionLayer>

      <AchievementsModal
        visible={profileView === 'achievements'}
        achievements={achievements}
        activeTitle={activeTitle}
        userName={store.userName}
        theme={store.settings.theme}
        onSelectTitle={(id) => store.setEquippedTitleId(id)}
        onClose={() => setProfileView('profile')}
      />

      <PageTransitionLayer
        visible={
          splashPhase === 'done' &&
          (showAuthFromProfile || (!skipAuth && store.authMode === 'unselected'))
        }
        zIndex={45}
      >
        <AuthScreen
          store={store}
          canGoBack={showAuthFromProfile}
          onAuthenticated={() => setShowAuthFromProfile(false)}
          onContinueOffline={() => setShowAuthFromProfile(false)}
          onBack={() => setShowAuthFromProfile(false)}
        />
      </PageTransitionLayer>

      {splashPhase === 'done' &&
        !showAuthFromProfile &&
        (skipAuth || store.authMode !== 'unselected') &&
        onboardingStep !== 'done' && (
        <OnboardingDialogs
          step={onboardingStep}
          userName={store.userName}
          dailyGoalMinutes={store.dailyGoalMinutes}
          onChangeName={(name) => store.setUserName(name)}
          onSelectGoal={(minutes) => store.setDailyGoalMinutes(minutes)}
          onNextToGoal={() => setOnboardingStep('goal')}
          onFinish={() => {
            store.completeOnboarding();
            setOnboardingStep('done');
          }}
        />
      )}

      <TitleUnlockCelebration
        achievement={
          splashPhase === 'done' && onboardingStep === 'done' ? (unlockQueue[0] ?? null) : null
        }
        theme={store.settings.theme}
        onEquip={(id) => {
          store.setEquippedTitleId(id);
          setUnlockQueue((q) => q.slice(1));
        }}
        onDismiss={() => setUnlockQueue((q) => q.slice(1))}
      />

      <ShareCaptureSheet
        payload={splashPhase === 'done' ? sharedCapture : null}
        onClose={() => setSharedCapture(null)}
        onSavePhrase={(entry) => {
          store.addPhraseEntry({
            sentence: entry.sentence,
            meaning: entry.meaning,
            language: store.selectedLanguage,
            media: entry.media,
            sourceTitle: entry.sourceTitle,
            status: 'new',
          });
          showAppToast(STRINGS.navigation.shareCapture.savedToast, 'success');
        }}
        onStartTimer={(entry) => {
          store.setSessionTitle(entry.title);
          store.setSelectedMedia(entry.media);
          handleSelectTab('track', 'timer');
          if (!store.isTimerRunning) {
            store.toggleTimer();
          }
        }}
      />

      {appToast && (
        <view
          data-testid="app-toast"
          className={
            appToast.tone === 'danger'
              ? 'AppToast AppToast--danger'
              : 'AppToast AppToast--success'
          }
        >
          <text className="AppToast__text">{appToast.text}</text>
        </view>
      )}

      {splashPhase !== 'done' && <SplashScreen exiting={splashPhase === 'exiting'} />}
    </view>
  );
}
