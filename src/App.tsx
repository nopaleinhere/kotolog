import { useEffect, useRef, useState } from '@lynx-js/react';

import './App.css';
import avatarDefault from './assets/avatar-default.png';
import { AchievementsModal } from './components/AchievementsModal';
import { BottomTabBar } from './components/BottomTabBar';
import { FocusModeOverlay } from './components/FocusModeOverlay';
import { Icon } from './components/Icon';
import { OnboardingDialogs } from './components/OnboardingDialogs';
import { PageTransitionLayer } from './components/PageTransitionLayer';
import { SplashScreen } from './components/SplashScreen';
import { TitleUnlockCelebration } from './components/TitleUnlockCelebration';
import { LANGUAGE_MAP, LANGUAGES } from './constants/immersion';
import { resolveCategoryMeta, resolveMediaMeta } from './services/catalogManager';
import {
  consumeTopBackOverlay,
  getInitialActiveLiveTimer,
  getInitialNetworkOnline,
  getInitialShortcutAction,
  type ProfileView,
  resolveBackStep,
  syncTimerNotification,
  useAndroidBackHandler,
  useHasBackOverlay,
  useNetworkStatusListener,
  useShortcutActionListener,
  useSystemBars,
  useTimerNotificationActionListener,
} from './hooks/useAndroidBackHandler';
import { DashboardScreen } from './screens/DashboardScreen';
import { AuthScreen } from './screens/AuthScreen';
import { EditProfileScreen } from './screens/EditProfileScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { MediaLibraryScreen } from './screens/MediaLibraryScreen';
import { MediaTypeListScreen } from './screens/MediaTypeListScreen';
import { PhrasebookScreen } from './screens/PhrasebookScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { RefoldCategoryListScreen } from './screens/RefoldCategoryListScreen';
import { StatsScreen } from './screens/StatsScreen';
import { TrackScreen } from './screens/TrackScreen';
import { evaluateAchievements, getActiveTitle, RARITY_META } from './services/achievements';
import { getLocalDateKey } from './services/analytics';
import { trackDatadogView, type DatadogView } from './services/datadogRum';
import { useKotoLogStore } from './state/useKotoLogStore';
import type { AchievementProgress, TabId } from './types/immersion';

const TAB_ORDER: Record<TabId, number> = {
  dashboard: 0,
  track: 1,
  history: 2,
  stats: 3,
};

interface AppProps {
  skipSplash?: boolean;
  skipAuth?: boolean;
}

export function App({ skipSplash = false, skipAuth = false }: AppProps) {
  const store = useKotoLogStore();
  const initialShortcutRef = useRef<string | null>(getInitialShortcutAction());
  const [resumedLiveTimer] = useState(() => getInitialActiveLiveTimer() !== null);
  const handledColdShortcutRef = useRef(false);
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
  const [languageModalOpen, setLanguageModalOpen] = useState(false);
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
      store.timerSeconds,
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
  const achievements = evaluateAchievements(store.logs, todayKey, store.dailyGoalMinutes);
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

  const activeTitle = getActiveTitle(achievements, store.equippedTitleId);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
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

  const appContentClass =
    splashPhase === 'visible'
      ? 'AppContent AppContent--hidden'
      : !skipSplash && !jumpDirectlyToTimer
        ? 'AppContent AppContent--reveal'
        : 'AppContent';

  return (
    <view className={`AppShell AppShell--${store.settings.theme}`}>
      <view className={appContentClass}>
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
                <view className="TitleCrestBadge">
                  <image
                    src={rarityMeta.crestImage}
                    mode="aspectFit"
                    className="TitleCrestBadge__bg"
                  />
                  <view className="TitleCrestBadge__content">
                    <Icon name={activeTitle.icon} size={12} color={rarityMeta.color} />
                  </view>
                </view>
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
            <text className="LanguagePill__chevron">▾</text>
          </view>
        </view>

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
            {activeTab === 'track' && (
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
          bindtap={() => setLanguageModalOpen(false)}
        >
          <view className="LanguageDialog ConfirmDialog--enter" catchtap={() => {}}>
            <view className="LanguageDialog__header">
              <view className="ModalHeader__titleWrap">
                <text className="SectionTitle">Pilih Bahasa</text>
                <text className="MutedText">
                  Beranda, Catat, dan Riwayat mengikuti bahasa ini
                </text>
              </view>
              <view className="ModalCloseBtn" bindtap={() => setLanguageModalOpen(false)}>
                <text className="ModalCloseBtn__text">Tutup</text>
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

      <PageTransitionLayer visible={catalogPicker?.screen === 'refold-categories'} zIndex={60}>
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

      <PageTransitionLayer visible={catalogPicker?.screen === 'media-types'} zIndex={60}>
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

      <FocusModeOverlay visible={focusMode} store={store} onExit={() => setFocusMode(false)} />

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
