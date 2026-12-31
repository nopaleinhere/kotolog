import { useEffect, useMemo, useState } from '@lynx-js/react';

import { AppButton } from '../../../shared/components/AppButton';
import { EmptyStateCard } from '../../../shared/components/EmptyStateCard';
import { Icon } from '../../../shared/components/Icon';
import { OptionChips } from '../../../shared/components/OptionChips';
import { SegmentedControl } from '../../../shared/components/SegmentedControl';
import { ToastBanner } from '../../../shared/components/ToastBanner';
import { ToggleSwitch } from '../../../shared/components/ToggleSwitch';
import { LANGUAGE_MAP, LANGUAGES } from '../../../shared/constants/immersion';
import {
  cloudAuthGetUser,
  communityFetchLeaderboard,
  communitySyncPublicProfile,
  useCloudSyncListeners,
  useCommunityListeners,
} from '../../../shared/hooks/useAndroidBackHandler';
import { formatString, STRINGS } from '../../../shared/locales';
import { formatDuration, getLocalDateKey } from '../../../shared/services/analytics';
import type { LanguageCode } from '../../../shared/types/immersion';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import { evaluateAchievements, getActiveTitle, RARITY_META } from '../../profile';
import {
  buildPublicProfilePayload,
  computeVerifiedCommunityStats,
  deriveAvatarInitials,
  type LeaderboardMode,
  type LeaderboardPeriod,
  type PublicProfileRecord,
  sanitizePublicProfile,
  sortLeaderboardEntries,
} from '../logic/communityStats';

interface CommunityScreenProps {
  store: KotoLogStore;
  isOnline: boolean;
  onOpenAuth: () => void;
}

export function CommunityScreen({ store, isOnline, onOpenAuth }: CommunityScreenProps) {
  const [cloudSignedIn, setCloudSignedIn] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [currentUid, setCurrentUid] = useState('');
  const [period, setPeriod] = useState<LeaderboardPeriod>('weekly');
  const [mode, setMode] = useState<LeaderboardMode>('consistency');
  const [languageFilter, setLanguageFilter] = useState<'all' | LanguageCode>('all');
  const [entries, setEntries] = useState<PublicProfileRecord[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [syncingProfile, setSyncingProfile] = useState(false);
  const [boardError, setBoardError] = useState('');
  const [toast, setToast] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const todayKey = getLocalDateKey(new Date(), store.settings.endOfDayHour);
  const isPublic = store.settings.communityPublicProfile === true;
  const isLight = store.settings.theme === 'light';

  const achievements = useMemo(
    () =>
      evaluateAchievements(
        store.logs,
        todayKey,
        store.dailyGoalMinutes,
      ),
    [store.logs, todayKey, store.dailyGoalMinutes],
  );
  const activeTitle = useMemo(
    () => getActiveTitle(achievements, store.equippedTitleId),
    [achievements, store.equippedTitleId],
  );
  const verifiedStats = useMemo(
    () =>
      computeVerifiedCommunityStats(store.logs, {
        todayKey,
        streakProtection: store.streakProtection,
      }),
    [store.logs, todayKey, store.streakProtection],
  );

  const showToast = (text: string, tone: 'success' | 'error') => {
    setToast({ text, tone });
    setTimeout(() => {
      setToast((prev) => (prev && prev.text === text ? null : prev));
    }, 3200);
  };

  useCloudSyncListeners({
    onAuthState: (signedIn) => {
      setCloudSignedIn(signedIn);
      setAuthChecked(true);
    },
    onPullResult: () => {},
    onPushResult: () => {},
  });

  useCommunityListeners({
    onProfileSyncResult: (ok, message) => {
      setSyncingProfile(false);
      if (ok) {
        showToast(
          isPublic
            ? STRINGS.community.syncSuccessToast
            : STRINGS.community.syncPrivateToast,
          'success',
        );
        if (cloudSignedIn && isOnline) {
          fetchBoard();
        }
      } else {
        showToast(message || STRINGS.community.syncFailedToast, 'error');
      }
    },
    onLeaderboardResult: (ok, entriesJson, uid, message) => {
      setLoadingBoard(false);
      if (uid) setCurrentUid(uid);
      if (!ok) {
        setBoardError(message || STRINGS.community.errorLoadLeaderboard);
        return;
      }
      setBoardError('');
      try {
        const parsed: unknown = JSON.parse(entriesJson);
        if (!Array.isArray(parsed)) {
          setEntries([]);
          return;
        }
        const cleaned = parsed
          .map((item) => sanitizePublicProfile(item))
          .filter((item): item is PublicProfileRecord => item !== null);
        setEntries(cleaned);
      } catch {
        setEntries([]);
      }
    },
  });

  const fetchBoard = () => {
    setLoadingBoard(true);
    setBoardError('');
    const ok = communityFetchLeaderboard(languageFilter, period, mode);
    if (!ok) {
      setLoadingBoard(false);
    }
  };

  useEffect(() => {
    const called = cloudAuthGetUser();
    if (!called) {
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    if (cloudSignedIn && isOnline) {
      fetchBoard();
    }
  }, [cloudSignedIn, isOnline]);

  const syncProfile = (nextPublic: boolean) => {
    const payload = buildPublicProfilePayload({
      userName: store.userName,
      titleId: activeTitle.id,
      titleName: activeTitle.title,
      titleRarity: activeTitle.rarity,
      primaryLanguage: store.selectedLanguage,
      stats: verifiedStats,
      isPublic: nextPublic,
    });
    if (!cloudSignedIn || !isOnline) return;
    setSyncingProfile(true);
    const ok = communitySyncPublicProfile(JSON.stringify(payload));
    if (!ok) {
      setSyncingProfile(false);
    }
  };

  const handleTogglePublic = (next: boolean) => {
    store.updateSettings({ communityPublicProfile: next });
    if (cloudSignedIn && isOnline) {
      syncProfile(next);
    }
  };

  const rankedEntries = useMemo(
    () =>
      sortLeaderboardEntries(entries, {
        period,
        mode,
        language: languageFilter,
      }),
    [entries, period, mode, languageFilter],
  );

  const languageOptions = useMemo(
    () => [
      { id: 'all' as const, label: STRINGS.common.scope.allLanguages },
      ...LANGUAGES.map((lang) => ({ id: lang.id, label: lang.label })),
    ],
    [],
  );

  const activeRarityMeta = RARITY_META[activeTitle.rarity];

  return (
    <scroll-view scroll-y className="ScreenScroll">
      <view className="ScreenContent">
        <view className="CommunityHeader">
          <text className="PageTitle">{STRINGS.community.title}</text>
          <text className="MutedText">{STRINGS.community.subtitle}</text>
        </view>

        <ToastBanner toast={toast} testId="community-toast" />

        <view className="Card CommunityProfileCard" data-testid="community-profile-card">
          <view className="RowBetween">
            <text className="SectionTitle">{STRINGS.community.myProfileTitle}</text>
            <view
              className={
                isPublic
                  ? 'CommunityStatusPill CommunityStatusPill--public'
                  : 'CommunityStatusPill'
              }
            >
              <text
                className={
                  isPublic
                    ? 'CommunityStatusPill__text CommunityStatusPill__text--public'
                    : 'CommunityStatusPill__text'
                }
              >
                {isPublic ? STRINGS.community.statusPublic : STRINGS.community.statusPrivate}
              </text>
            </view>
          </view>

          <view className="CommunityMyIdentity">
            <view
              className="CommunityAvatarCircle"
              style={{ borderColor: activeRarityMeta.color }}
            >
              <text className="CommunityAvatarCircle__text">
                {deriveAvatarInitials(store.userName)}
              </text>
            </view>
            <view className="CommunityMyIdentity__meta">
              <text className="CommunityMyIdentity__name">{store.userName}</text>
              <text
                className="CommunityMyIdentity__title"
                style={{ color: isLight ? activeRarityMeta.lightColor : activeRarityMeta.color }}
              >
                {activeTitle.title}
              </text>
            </view>
          </view>

          <view className="CommunityStatStrip">
            <view className="CommunityStatBox">
              <text className="CommunityStatBox__value">{`${verifiedStats.weeklyActiveDays}/7`}</text>
              <text className="CommunityStatBox__label">{STRINGS.community.statWeekDays}</text>
            </view>
            <view className="CommunityStatBox">
              <text className="CommunityStatBox__value">
                {formatDuration(verifiedStats.weeklyVerifiedMinutes)}
              </text>
              <text className="CommunityStatBox__label">{STRINGS.community.statWeekMinutes}</text>
            </view>
            <view className="CommunityStatBox">
              <text className="CommunityStatBox__value">{`${verifiedStats.currentStreak}`}</text>
              <text className="CommunityStatBox__label">{STRINGS.community.statStreak}</text>
            </view>
          </view>

          <ToggleSwitch
            testId="community-tab-privacy-switch"
            checked={isPublic}
            label={STRINGS.community.privacyToggleLabel}
            description={
              isPublic
                ? STRINGS.community.myProfileHintPublic
                : STRINGS.community.myProfileHintPrivate
            }
            onChange={handleTogglePublic}
          />

          {cloudSignedIn && isOnline && (
            <AppButton
              variant="secondary"
              testId="community-sync-btn"
              disabled={syncingProfile}
              label={
                syncingProfile
                  ? STRINGS.community.syncingBtn
                  : STRINGS.community.syncNowBtn
              }
              onPress={() => syncProfile(isPublic)}
            />
          )}
        </view>

        {!isOnline ? (
          <EmptyStateCard
            variant="card"
            title={STRINGS.community.offlineTitle}
            description={STRINGS.community.offlineDesc}
          />
        ) : authChecked && !cloudSignedIn ? (
          <view className="Card CommunityGateCard" data-testid="community-auth-gate">
            <EmptyStateCard
              variant="dashed"
              title={STRINGS.community.loginTitle}
              description={STRINGS.community.loginDesc}
            />
            <AppButton
              variant="primary"
              testId="community-open-auth-btn"
              label={STRINGS.community.loginBtn}
              onPress={onOpenAuth}
            />
          </view>
        ) : (
          <view className="Card CommunityBoardCard" data-testid="community-leaderboard-card">
            <view className="RowBetween">
              <text className="SectionTitle">{STRINGS.community.leaderboardTitle}</text>
              <AppButton
                variant="secondary"
                size="sm"
                testId="community-refresh-btn"
                disabled={loadingBoard}
                label={STRINGS.community.leaderboardRefresh}
                onPress={fetchBoard}
              />
            </view>

            <text className="MutedText">{STRINGS.community.leaderboardHint}</text>

            <SegmentedControl
              variant="status"
              value={period}
              onChange={(val) => setPeriod(val as LeaderboardPeriod)}
              options={[
                { id: 'weekly', label: STRINGS.community.periodWeekly },
                { id: 'monthly', label: STRINGS.community.periodMonthly },
              ]}
            />

            <SegmentedControl
              variant="chip"
              value={mode}
              onChange={(val) => setMode(val as LeaderboardMode)}
              options={[
                { id: 'consistency', label: STRINGS.community.modeConsistency },
                { id: 'minutes', label: STRINGS.community.modeMinutes },
              ]}
            />

            <OptionChips
              options={languageOptions}
              value={languageFilter}
              onChange={(val) => setLanguageFilter(val as 'all' | LanguageCode)}
            />

            {boardError ? (
              <text className="CommunityErrorText">{boardError}</text>
            ) : loadingBoard ? (
              <text className="MutedText CommunityLoadingText">
                {STRINGS.community.leaderboardLoading}
              </text>
            ) : rankedEntries.length === 0 ? (
              <EmptyStateCard
                variant="dashed"
                title={STRINGS.community.leaderboardEmptyTitle}
                description={STRINGS.community.leaderboardEmptyDesc}
              />
            ) : (
              <view className="CommunityBoardList">
                {rankedEntries.map((entry, idx) => {
                  const isMe = currentUid.length > 0 && entry.uid === currentUid;
                  const rank = idx + 1;
                  const rMeta = RARITY_META[entry.titleRarity] ?? RARITY_META.common;
                  const langMeta = LANGUAGE_MAP[entry.primaryLanguage];
                  const activeDays =
                    period === 'weekly' ? entry.weeklyActiveDays : entry.monthlyActiveDays;
                  const verifiedMinutes =
                    period === 'weekly'
                      ? entry.weeklyVerifiedMinutes
                      : entry.monthlyVerifiedMinutes;
                  return (
                    <view
                      key={entry.uid}
                      className={
                        isMe ? 'CommunityRow CommunityRow--me' : 'CommunityRow'
                      }
                    >
                      <view
                        className={
                          rank === 1
                            ? 'CommunityRankBadge CommunityRankBadge--gold'
                            : rank === 2
                              ? 'CommunityRankBadge CommunityRankBadge--silver'
                              : rank === 3
                                ? 'CommunityRankBadge CommunityRankBadge--bronze'
                                : 'CommunityRankBadge'
                        }
                      >
                        <text className="CommunityRankBadge__text">{`#${rank}`}</text>
                      </view>

                      <view
                        className="CommunityRow__avatar"
                        style={{ borderColor: rMeta.color }}
                      >
                        <text className="CommunityRow__avatarText">
                          {entry.avatarInitials}
                        </text>
                      </view>

                      <view className="CommunityRow__info">
                        <view className="CommunityRow__nameLine">
                          <text className="CommunityRow__name">{entry.displayName}</text>
                          {isMe && (
                            <view className="CommunityYouBadge">
                              <text className="CommunityYouBadge__text">
                                {STRINGS.community.youBadge}
                              </text>
                            </view>
                          )}
                        </view>
                        <view className="CommunityRow__subLine">
                          <text
                            className="CommunityRow__title"
                            style={{ color: isLight ? rMeta.lightColor : rMeta.color }}
                          >
                            {entry.titleName}
                          </text>
                          {langMeta && (
                            <text className="MutedText">{`• ${langMeta.label}`}</text>
                          )}
                        </view>
                      </view>

                      <view className="CommunityRow__stats">
                        <text className="CommunityRow__primaryStat">
                          {mode === 'consistency'
                            ? formatString(STRINGS.community.activeDaysValue, {
                                days: activeDays,
                              })
                            : formatDuration(verifiedMinutes)}
                        </text>
                        <view className="CommunityRow__secondaryLine">
                          <text className="MutedText">
                            {mode === 'consistency'
                              ? formatDuration(verifiedMinutes)
                              : formatString(STRINGS.community.activeDaysValue, {
                                  days: activeDays,
                                })}
                          </text>
                          <view className="CommunityStreakInline">
                            <Icon name="flame" size={11} color="#f59e0b" />
                            <text className="CommunityStreakInline__text">
                              {formatString(STRINGS.community.streakValue, {
                                days: entry.currentStreak,
                              })}
                            </text>
                          </view>
                        </view>
                      </view>
                    </view>
                  );
                })}
              </view>
            )}
          </view>
        )}
      </view>
    </scroll-view>
  );
}
