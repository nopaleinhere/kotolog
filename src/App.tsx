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
import {
  getInitialShortcutAction,
  type ProfileView,
  resolveBackStep,
  syncTimerNotification,
  useAndroidBackHandler,
  useShortcutActionListener,
  useSystemBars,
  useTimerNotificationActionListener,
} from './hooks/useAndroidBackHandler';
import { DashboardScreen } from './screens/DashboardScreen';
import { EditProfileScreen } from './screens/EditProfileScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { StatsScreen } from './screens/StatsScreen';
import { TrackScreen } from './screens/TrackScreen';
import { CATEGORY_MAP, MEDIA_MAP } from './constants/immersion';
import { evaluateAchievements, getActiveTitle, RARITY_META } from './services/achievements';
import { getCurrentStreak, getLocalDateKey } from './services/analytics';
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
}

export function App({ skipSplash = false }: AppProps) {
  const store = useKotoLogStore();
  const initialShortcutRef = useRef<string | null>(getInitialShortcutAction());
  const handledColdShortcutRef = useRef(false);
  const startFromShortcut = initialShortcutRef.current === 'start_timer';

  const [activeTab, setActiveTab] = useState<TabId>(startFromShortcut ? 'track' : 'dashboard');
  const [tabDirection, setTabDirection] = useState<'none' | 'forward' | 'backward'>('none');
  const [profileView, setProfileView] = useState<ProfileView>('none');
  const [splashPhase, setSplashPhase] = useState<'visible' | 'exiting' | 'done'>(
    skipSplash || startFromShortcut ? 'done' : 'visible',
  );
  const [onboardingStep, setOnboardingStep] = useState<'welcome' | 'goal' | 'done'>(() =>
    store.onboardingCompleted ? 'done' : 'welcome',
  );
  const [unlockQueue, setUnlockQueue] = useState<AchievementProgress[]>([]);
  const [focusMode, setFocusMode] = useState(false);

  const handleSelectTab = (nextTab: TabId) => {
    if (nextTab === activeTab) return;
    setTabDirection(TAB_ORDER[nextTab] > TAB_ORDER[activeTab] ? 'forward' : 'backward');
    setActiveTab(nextTab);
  };

  useEffect(() => {
    if (skipSplash || startFromShortcut) return;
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
  }, [skipSplash]);

  const canGoBack =
    profileView !== 'none' || activeTab !== 'dashboard' || unlockQueue.length > 0 || focusMode;

  useSystemBars(store.settings.theme);

  const hasTimerElapsed = store.timerSeconds > 0;
  useEffect(() => {
    const active = store.isTimerRunning || hasTimerElapsed;
    const label = `${CATEGORY_MAP[store.selectedCategory].label} • ${MEDIA_MAP[store.selectedMedia].label}`;
    syncTimerNotification(active, store.isTimerRunning, store.timerSeconds, label);
  }, [
    store.isTimerRunning,
    hasTimerElapsed,
    store.selectedCategory,
    store.selectedMedia,
    store.settings.notificationPermission,
  ]);

  useTimerNotificationActionListener((action, elapsedSeconds) => {
    if (action === 'toggle') {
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
    if (initialShortcutRef.current === 'start_timer' && store.onboardingCompleted && !store.isTimerRunning) {
      store.toggleTimer();
    }
  }, [store]);

  useShortcutActionListener((action) => {
    if (action !== 'start_timer') return;
    setSplashPhase('done');
    setProfileView('none');
    setActiveTab('track');
    if (onboardingStep === 'done' && !store.isTimerRunning) {
      store.toggleTimer();
    }
  });

  useAndroidBackHandler(canGoBack, () => {
    if (splashPhase !== 'done' || onboardingStep !== 'done') {
      return true;
    }
    if (unlockQueue.length > 0) {
      setUnlockQueue((q) => q.slice(1));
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
  const streak = getCurrentStreak(store.logs, todayKey);
  const prevStreakRef = useRef<number>(streak);
  const [streakBurstKey, setStreakBurstKey] = useState(0);
  const [isStreakIgniting, setIsStreakIgniting] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    if (streak > prevStreakRef.current) {
      setStreakBurstKey((k) => k + 1);
      setIsStreakIgniting(true);
      timer = setTimeout(() => {
        setIsStreakIgniting(false);
      }, 1050);
    }
    prevStreakRef.current = streak;
    return () => {
      if (timer !== null) clearTimeout(timer);
    };
  }, [streak]);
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

  const appContentClass =
    splashPhase === 'visible'
      ? 'AppContent AppContent--hidden'
      : !skipSplash
        ? 'AppContent AppContent--reveal'
        : 'AppContent';

  return (
    <view className={`AppShell AppShell--${store.settings.theme}`}>
      <view className={appContentClass}>
        <view className="TopHeader">
          <view className="ProfileHeader" bindtap={() => setProfileView('profile')}>
            <view className="ProfileAvatarFrame">
              <view className="ProfileAvatarWrap" style={{ borderColor: rarityMeta.color }}>
                <image src={avatarDefault} mode="aspectFill" className="ProfileAvatar" />
              </view>
              <view className="ProfileTierBadge" style={{ backgroundColor: rarityMeta.color }}>
                <text className="ProfileTierBadge__text">{rarityMeta.tierCode}</text>
              </view>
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
            className={
              isStreakIgniting
                ? 'StreakPill StreakPill--lit StreakPill--ignite'
                : streak > 0
                  ? 'StreakPill StreakPill--lit'
                  : 'StreakPill'
            }
          >
            <view className="StreakFlameWrap">
              {streak > 0 && (
                <view
                  className={
                    isStreakIgniting ? 'StreakFlameGlow StreakFlameGlow--ignite' : 'StreakFlameGlow'
                  }
                />
              )}
              <view
                key={`flame-${streakBurstKey}`}
                className={
                  isStreakIgniting
                    ? 'StreakFlameIcon StreakFlameIcon--ignite'
                    : streak > 0
                      ? 'StreakFlameIcon StreakFlameIcon--lit'
                      : 'StreakFlameIcon StreakFlameIcon--idle'
                }
              >
                <Icon name="flame" size={14} color={streak > 0 ? '#fbbf24' : '#94a3b8'} />
              </view>
              {isStreakIgniting && (
                <view key={`sparks-${streakBurstKey}`} className="StreakSparks">
                  <view className="StreakSpark StreakSpark--1" />
                  <view className="StreakSpark StreakSpark--2" />
                  <view className="StreakSpark StreakSpark--3" />
                </view>
              )}
            </view>
            <text
              key={`streak-txt-${streakBurstKey}`}
              className={
                isStreakIgniting ? 'StreakPill__text StreakPill__text--ignite' : 'StreakPill__text'
              }
            >
              {`${streak} hari`}
            </text>
            {isStreakIgniting && (
              <text key={`plus-${streakBurstKey}`} className="StreakPlusOne">
                +1
              </text>
            )}
          </view>
        </view>

        <view className="MainBody">
          <view
            key={activeTab}
            className={tabDirection === 'none' ? 'TabScene' : `TabScene TabScene--${tabDirection}`}
          >
            {activeTab === 'dashboard' && (
              <DashboardScreen store={store} onNavigate={handleSelectTab} />
            )}
            {activeTab === 'track' && (
              <TrackScreen store={store} onEnterFocusMode={() => setFocusMode(true)} />
            )}
            {activeTab === 'history' && (
              <HistoryScreen store={store} onNavigate={handleSelectTab} />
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

      <PageTransitionLayer visible={profileView !== 'none'} zIndex={20}>
        <ProfileScreen
          store={store}
          activeTitle={activeTitle}
          unlockedCount={unlockedCount}
          totalAchievements={achievements.length}
          onBack={() => setProfileView('none')}
          onOpenEditProfile={() => setProfileView('edit-profile')}
          onOpenAchievements={() => setProfileView('achievements')}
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

      {splashPhase === 'done' && onboardingStep !== 'done' && (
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

      {splashPhase !== 'done' && <SplashScreen exiting={splashPhase === 'exiting'} />}
    </view>
  );
}
