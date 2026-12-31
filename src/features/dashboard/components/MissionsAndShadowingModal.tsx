import { useEffect, useRef, useState } from '@lynx-js/react';

import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { ExpandChevron } from '../../../shared/components/ExpandChevron';
import { IconButton } from '../../../shared/components/IconButton';
import { resolveCategoryMeta } from '../../catalogs/logic/catalogManager';
import {
  checkShadowingStatus,
  deleteShadowingFavoriteTake,
  deleteShadowingTake,
  playShadowingTakeWithOptions,
  requestShadowingMicPermission,
  saveShadowingFavoriteTake,
  startShadowingRecord,
  stopShadowingPlay,
  stopShadowingRecord,
  useShadowingAudioListener,
} from '../../../shared/hooks/useAndroidBackHandler';
import {
  getShadowingComparisonPair,
  normalizeShadowingTakeLabels,
} from '../logic/shadowingProgress';
import { formatDuration } from '../../../shared/services/analytics';
import {
  formatAudioSeconds,
  getDailyMissionProgress,
  type ImmersionMission,
} from '../logic/missionsAndShadowing';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import type { ShadowingTakeItem } from '../../../shared/types/immersion';
import { ProgressBar } from '../../../shared/components/ProgressBar';
import { STRINGS } from '../../../shared/locales';

interface MissionsAndShadowingModalProps {
  visible: boolean;
  store: KotoLogStore;
  dateKey: string;
  onClose: () => void;
}

export function MissionsAndShadowingModal({
  visible,
  store,
  dateKey,
  onClose,
}: MissionsAndShadowingModalProps) {
  const [tab, setTab] = useState<'missions' | 'shadowing'>('missions');
  const [rerollSeed, setRerollSeed] = useState(0);
  const [hasMicPerm, setHasMicPerm] = useState(false);
  const [hasRecording, setHasRecording] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioMsg, setAudioMsg] = useState('');
  const [recordedSeconds, setRecordedSeconds] = useState(0);
  const [displaySeconds, setDisplaySeconds] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [savedTakeId, setSavedTakeId] = useState<string | null>(null);
  const [starPopKey, setStarPopKey] = useState(0);
  const [compareSlotAId, setCompareSlotAId] = useState<string | null>(null);
  const [compareSlotBId, setCompareSlotBId] = useState<string | null>(null);
  const [activeCompareSlot, setActiveCompareSlot] = useState<'A' | 'B'>('A');
  const [playingTarget, setPlayingTarget] = useState<
    { kind: 'main' } | { kind: 'favorite'; takeId: string } | null
  >(null);
  const [favRemainingSeconds, setFavRemainingSeconds] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const favTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordedRef = useRef(0);
  recordedRef.current = recordedSeconds;

  const isPlayingMain = isPlaying && playingTarget?.kind === 'main';
  const activeFavoriteId =
    isPlaying && playingTarget?.kind === 'favorite' ? playingTarget.takeId : null;

  const clearAudioTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const clearFavTimer = () => {
    if (favTimerRef.current) {
      clearInterval(favTimerRef.current);
      favTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (visible) {
      checkShadowingStatus();
    } else {
      clearAudioTimer();
      clearFavTimer();
      setDisplaySeconds(recordedRef.current);
    }
  }, [visible]);

  useEffect(() => {
    clearAudioTimer();
    if (isRecording) {
      setSavedTakeId(null);
      setPlayingTarget(null);
      setRecordedSeconds(0);
      setDisplaySeconds(0);
      timerRef.current = setInterval(() => {
        setRecordedSeconds((prev) => prev + 1);
        setDisplaySeconds((prev) => prev + 1);
      }, 1000);
    } else if (isPlayingMain) {
      const startSec = recordedRef.current > 0 ? recordedRef.current : 0;
      setDisplaySeconds(startSec);
      timerRef.current = setInterval(() => {
        setDisplaySeconds((prev) => (prev > 0 ? prev - 1 : 0));
      }, Math.max(250, Math.round(1000 / playbackSpeed)));
    } else {
      setDisplaySeconds(hasRecording ? recordedRef.current : 0);
    }
    return () => {
      clearAudioTimer();
    };
  }, [isRecording, isPlayingMain, hasRecording, playbackSpeed]);

  useEffect(() => {
    clearFavTimer();
    if (activeFavoriteId) {
      favTimerRef.current = setInterval(() => {
        setFavRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      }, Math.max(250, Math.round(1000 / playbackSpeed)));
    }
    return () => {
      clearFavTimer();
    };
  }, [activeFavoriteId, playbackSpeed]);

  useShadowingAudioListener((status) => {
    setHasMicPerm(status.hasMicPermission);
    setHasRecording(status.hasRecording);
    setIsRecording(status.isRecording);
    setIsPlaying(status.isPlaying);
    setIsTranscribing(status.isTranscribing);
    if (!status.isPlaying) {
      setPlayingTarget(null);
    }
    if (!status.hasRecording && !status.isRecording) {
      setSavedTakeId(null);
      setRecordedSeconds(0);
      setDisplaySeconds(0);
      setTranscript('');
      setShowTranscript(false);
    } else if (!status.isRecording && !status.isPlaying && status.durationSeconds > 0) {
      setRecordedSeconds(status.durationSeconds);
      setDisplaySeconds(status.durationSeconds);
    }
    if (status.isRecording) {
      setShowTranscript(false);
    }
    if (status.transcript && status.transcript.trim().length > 0) {
      setTranscript(status.transcript);
    }
    if (status.message) {
      setAudioMsg(status.message);
    }
  });

  if (!visible) return null;

  const progress = getDailyMissionProgress(
    dateKey,
    store.selectedLanguage,
    store.completedMissionsByDate,
    rerollSeed,
  );

  const handleToggleMission = (mission: ImmersionMission, completed: boolean) => {
    if (completed) {
      store.toggleMissionCompleted(dateKey, mission.id);
    } else {
      store.completeMissionAndLog(dateKey, mission);
    }
  };

  const handleRecordTap = () => {
    if (isRecording) {
      stopShadowingRecord();
      return;
    }
    if (!hasMicPerm) {
      const ok = requestShadowingMicPermission();
      if (!ok) {
        setAudioMsg(STRINGS.dashboard.missions.recorderAndroidOnly);
      }
      return;
    }
    const ok = startShadowingRecord(store.selectedLanguage);
    if (!ok) {
      setAudioMsg(STRINGS.dashboard.missions.recorderAndroidOnly);
    }
  };

  const studioStatusLabel = isRecording
    ? 'SEDANG MEREKAM'
    : isPlayingMain
      ? STRINGS.dashboard.missions.remainingReplay
      : hasRecording
        ? 'DURASI REKAMAN'
        : 'SIAP MEREKAM';

  const studioStatusClass = isRecording
    ? 'ShadowingStatusDot ShadowingStatusDot--rec'
    : isPlayingMain
      ? 'ShadowingStatusDot ShadowingStatusDot--play'
      : hasRecording
        ? 'ShadowingStatusDot ShadowingStatusDot--ready'
        : 'ShadowingStatusDot';

  const deleteIconColor = store.settings.theme === 'light' ? '#dc2626' : '#f87171';
  const isMainSaved =
    savedTakeId !== null && store.shadowingTakes.some((t) => t.id === savedTakeId);

  const handleToggleSaveMainFavorite = () => {
    if (isMainSaved && savedTakeId) {
      const existing = store.shadowingTakes.find((t) => t.id === savedTakeId);
      if (existing) {
        deleteShadowingFavoriteTake(existing.fileName);
      }
      store.deleteShadowingTake(savedTakeId);
      setSavedTakeId(null);
      return;
    }
    const existingForLang = store.shadowingTakes.filter(
      (t) => t.language === store.selectedLanguage,
    );
    const maxTakeNum = existingForLang.reduce((max, t) => {
      const m = t.label.match(/^Take\s+(\d+)$/i);
      return m ? Math.max(max, Number(m[1])) : max;
    }, existingForLang.length);
    const created = store.addShadowingTake({
      label: `Take ${maxTakeNum + 1}`,
      language: store.selectedLanguage,
      durationSeconds: Math.max(1, recordedSeconds),
      transcript: transcript.trim() || undefined,
      dateKey,
    });
    saveShadowingFavoriteTake(created.fileName);
    setSavedTakeId(created.id);
    setStarPopKey((k) => k + 1);
    setAudioMsg(STRINGS.dashboard.missions.favoriteSavedToast);
  };

  const handleToggleFavoritePlay = (take: ShadowingTakeItem) => {
    if (activeFavoriteId === take.id) {
      stopShadowingPlay();
      setPlayingTarget(null);
      return;
    }
    setPlayingTarget({ kind: 'favorite', takeId: take.id });
    setFavRemainingSeconds(Math.max(1, take.durationSeconds));
    playShadowingTakeWithOptions(playbackSpeed, take.fileName);
  };

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={STRINGS.dashboard.ui.misiDuniaNyataVoice}
      subtitle={STRINGS.dashboard.ui.latihImersiNyataRekam}
      testId="missions-shadowing-modal"
      scrollable
    >
        <view className="StatsSegmentBar">
          <view
            data-testid="missions-tab-daily"
            className={
              tab === 'missions'
                ? 'StatsSegmentBar__item StatsSegmentBar__item--active'
                : 'StatsSegmentBar__item'
            }
            bindtap={() => setTab('missions')}
          >
            <text
              className={
                tab === 'missions'
                  ? 'StatsSegmentBar__text StatsSegmentBar__text--active'
                  : 'StatsSegmentBar__text'
              }
            >{STRINGS.dashboard.ui.misiHarian}</text>
          </view>
          <view
            data-testid="missions-tab-shadowing"
            className={
              tab === 'shadowing'
                ? 'StatsSegmentBar__item StatsSegmentBar__item--active'
                : 'StatsSegmentBar__item'
            }
            bindtap={() => setTab('shadowing')}
          >
            <text
              className={
                tab === 'shadowing'
                  ? 'StatsSegmentBar__text StatsSegmentBar__text--active'
                  : 'StatsSegmentBar__text'
              }
            >{STRINGS.dashboard.ui.shadowingLab}</text>
          </view>
        </view>

          {tab === 'missions' ? (
            <view className="MissionsSheet__content">
              <view className="MissionProgressBox">
                <view className="RowBetween">
                  <view className="MissionProgressBox__left">
                    <text className="CardLabel">{STRINGS.dashboard.ui.progresHariIni}</text>
                    <text className="MissionProgressBox__sub">
                      {`${progress.completedCount} dari ${progress.totalCount} misi selesai`}
                    </text>
                  </view>
                  <view
                    data-testid="missions-reroll-btn"
                    className="MissionRerollBtn"
                    bindtap={() => setRerollSeed((s) => s + 1)}
                  >
                    <text className="MissionRerollBtn__text">{STRINGS.dashboard.ui.acakMisi}</text>
                  </view>
                </view>
                <ProgressBar
                  percentage={progress.percent}
                  color={progress.percent >= 100 ? '#34D399' : '#38BDF8'}
                />
              </view>

              {progress.missions.map((mission) => {
                const done = progress.completedIds.includes(mission.id);
                const catMeta = resolveCategoryMeta(mission.category, store.refoldCategories);
                return (
                  <view
                    key={mission.id}
                    className={done ? 'MissionCard MissionCard--done' : 'MissionCard'}
                  >
                    <view className="RowBetween MissionCard__top">
                      <view className="MissionTagRow">
                        <view
                          className="MissionCategoryPill"
                          style={
                            catMeta
                              ? { backgroundColor: catMeta.softBg, borderColor: `${catMeta.color}55` }
                              : undefined
                          }
                        >
                          <text
                            className="MissionCategoryPill__text"
                            style={catMeta ? { color: catMeta.color } : undefined}
                          >
                            {catMeta?.shortLabel ?? mission.category}
                          </text>
                        </view>
                        <view className="MissionDurationPill">
                          <text className="MissionDurationPill__text">
                            {formatDuration(mission.durationMinutes)}
                          </text>
                        </view>
                      </view>
                      {done && (
                        <view className="MissionDoneBadge">
                          <text className="MissionDoneBadge__text">{STRINGS.dashboard.ui.selesai}</text>
                        </view>
                      )}
                    </view>

                    <view className="MissionCard__info">
                      <text className="MissionCard__title">{mission.title}</text>
                      <text className="MutedText">{mission.description}</text>
                    </view>

                    <AppButton
                      variant={done ? 'secondary' : 'primary'}
                      className="MissionCard__btn"
                      testId={`mission-toggle-${mission.id}`}
                      label={
                        done
                          ? STRINGS.dashboard.missions.cancelBtn
                          : STRINGS.dashboard.missions.completeBtn
                      }
                      onPress={() => handleToggleMission(mission, done)}
                    />
                  </view>
                );
              })}
            </view>
          ) : (
            <view className="MissionsSheet__content">
              <view className="ShadowingLabCard">
                <view className="ShadowingStatusRow">
                  <view className={studioStatusClass} />
                  <text className="ShadowingStatusText">{studioStatusLabel}</text>
                </view>

                <text className="ShadowingTimer">{formatAudioSeconds(displaySeconds)}</text>

                <text className="ShadowingHint">
                  {audioMsg ||
                    (isRecording
                      ? STRINGS.dashboard.missions.shadowingHintRecording
                      : isPlaying
                        ? STRINGS.dashboard.missions.shadowingHintPlaying
                        : hasRecording
                          ? STRINGS.dashboard.missions.shadowingHintHasRecording
                          : STRINGS.dashboard.missions.shadowingHintIdle)}
                </text>

                <view className="ShadowingBtnStack">
                  <AppButton
                    variant={isRecording ? 'danger' : 'primary'}
                    className="ShadowingBtn"
                    testId="shadowing-record-btn"
                    label={
                      isRecording
                        ? STRINGS.dashboard.missions.recordStop
                        : !hasMicPerm
                          ? STRINGS.dashboard.missions.recordAllowMic
                          : hasRecording
                            ? STRINGS.dashboard.missions.recordAgain
                            : STRINGS.dashboard.missions.recordStart
                    }
                    onPress={handleRecordTap}
                  />

                  {hasRecording && !isRecording && (
                    <>
                      <view className="ShadowingSpeedPill" data-testid="shadowing-speed-control">
                        {[0.75, 1, 1.25].map((spd) => {
                          const active = playbackSpeed === spd;
                          return (
                            <view
                              key={spd}
                              className={
                                active
                                  ? 'ShadowingSpeedPill__item ShadowingSpeedPill__item--active'
                                  : 'ShadowingSpeedPill__item'
                              }
                              bindtap={() => setPlaybackSpeed(spd)}
                            >
                              <text
                                className={
                                  active
                                    ? 'ShadowingSpeedPill__text ShadowingSpeedPill__text--active'
                                    : 'ShadowingSpeedPill__text'
                                }
                              >
                                {`${spd}x`}
                              </text>
                            </view>
                          );
                        })}
                      </view>

                      <view className="ButtonRow ShadowingActionRow">
                        <AppButton
                          variant={isPlayingMain ? 'primary' : 'secondary'}
                          flex
                          className={
                            isPlayingMain
                              ? 'ShadowingBtn ShadowingBtn--playing'
                              : 'ShadowingBtn'
                          }
                          testId="shadowing-play-btn"
                          label={
                            isPlayingMain
                              ? STRINGS.dashboard.missions.playStop
                              : STRINGS.dashboard.missions.playReplay
                          }
                          onPress={() => {
                            if (isPlayingMain) {
                              stopShadowingPlay();
                              setPlayingTarget(null);
                            } else {
                              setPlayingTarget({ kind: 'main' });
                              playShadowingTakeWithOptions(playbackSpeed);
                            }
                          }}
                        />

                        <view
                          key={`star-${starPopKey}`}
                          data-testid="shadowing-save-fav-btn"
                          className={
                            isMainSaved
                              ? 'ShadowingStarBtn ShadowingStarBtn--saved ShadowingStarBtn--pop'
                              : 'ShadowingStarBtn'
                          }
                          bindtap={handleToggleSaveMainFavorite}
                        >
                          <text
                            className={
                              isMainSaved
                                ? 'ShadowingStarBtn__icon ShadowingStarBtn__icon--saved'
                                : 'ShadowingStarBtn__icon'
                            }
                          >
                            {isMainSaved ? '★' : '☆'}
                          </text>
                        </view>

                        <IconButton
                          variant="delete"
                          icon="trash"
                          iconSize={16}
                          iconColor={deleteIconColor}
                          className="ShadowingDeleteIconBtn"
                          testId="shadowing-delete-btn"
                          onPress={() => {
                            setPlayingTarget(null);
                            setSavedTakeId(null);
                            deleteShadowingTake();
                          }}
                        />
                      </view>

                      <view
                        data-testid="shadowing-transcript-toggle"
                        className="ShadowingTranscriptToggle"
                        bindtap={() => setShowTranscript((v) => !v)}
                      >
                        <text className="ShadowingTranscriptToggle__text">
                          {isTranscribing
                            ? STRINGS.dashboard.missions.transcribing
                            : showTranscript
                              ? STRINGS.dashboard.missions.hideTranscript
                              : STRINGS.dashboard.missions.showTranscript}
                        </text>
                        {!isTranscribing && (
                          <ExpandChevron
                            expanded={showTranscript}
                            size={12}
                            color="#38bdf8"
                          />
                        )}
                      </view>

                      {showTranscript && (
                        <view className="ShadowingTranscriptBox">
                          <text className="CardLabel">{STRINGS.dashboard.ui.hasilTranskrip}</text>
                          {isTranscribing ? (
                            <view className="ShadowingTranscriptResult">
                              <text className="ShadowingTranscriptLoading">{STRINGS.dashboard.ui.sedangMemprosesTranskripSuara}</text>
                            </view>
                          ) : transcript.trim().length > 0 ? (
                            <view
                              className="ShadowingTranscriptResult"
                              data-testid="shadowing-transcript-text"
                            >
                              <text className="ShadowingTranscriptResult__text">
                                {transcript}
                              </text>
                            </view>
                          ) : (
                            <view
                              className="ShadowingTranscriptError"
                              data-testid="shadowing-transcript-error"
                            >
                              <text className="ShadowingTranscriptError__text">{STRINGS.dashboard.ui.transkripTidakTerdeteksiPastikan}</text>
                            </view>
                          )}
                        </view>
                      )}
                    </>
                  )}
                </view>
              </view>

              {(() => {
                const langTakes = normalizeShadowingTakeLabels(
                  store.shadowingTakes.filter(
                    (t) => t.language === store.selectedLanguage,
                  ),
                );
                const pair = getShadowingComparisonPair(langTakes, store.selectedLanguage);
                if (langTakes.length === 0) return null;
                const playIconColor = store.settings.theme === 'light' ? '#0284c7' : '#38bdf8';
                const pauseIconColor = store.settings.theme === 'light' ? '#059669' : '#34d399';
                const slotA =
                  langTakes.find((t) => t.id === compareSlotAId) ??
                  pair?.oldest ??
                  langTakes[0] ??
                  null;
                const slotB =
                  langTakes.length >= 2
                    ? langTakes.find((t) => t.id === compareSlotBId && t.id !== slotA?.id) ??
                      (pair?.latest && pair.latest.id !== slotA?.id ? pair.latest : null) ??
                      langTakes.find((t) => t.id !== slotA?.id) ??
                      null
                    : null;
                const slotAPlaying = slotA ? activeFavoriteId === slotA.id : false;
                const slotBPlaying = slotB ? activeFavoriteId === slotB.id : false;

                const assignTakeToCompare = (takeId: string) => {
                  if (activeCompareSlot === 'A') {
                    if (slotB && takeId === slotB.id && slotA) {
                      setCompareSlotBId(slotA.id);
                    }
                    setCompareSlotAId(takeId);
                  } else {
                    if (slotA && takeId === slotA.id && slotB) {
                      setCompareSlotAId(slotB.id);
                    }
                    setCompareSlotBId(takeId);
                  }
                };

                return (
                  <view className="ShadowingFavCard">
                    <view className="RowBetween">
                      <text className="CardLabel">
                        {STRINGS.dashboard.missions.favoritesTitle.replace(
                          '{count}',
                          String(langTakes.length),
                        )}
                      </text>
                      <text className="ShadowingFavCard__speedTag">{`${playbackSpeed}x`}</text>
                    </view>

                    {slotA && (
                      <view className="ShadowingCompareGrid">
                        <view
                          className={[
                            'ShadowingCompareTile',
                            'ShadowingCompareTile--slotA',
                            slotAPlaying ? 'ShadowingCompareTile--playing' : '',
                            activeCompareSlot === 'A' ? 'ShadowingCompareTile--targetA' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          bindtap={() => setActiveCompareSlot('A')}
                        >
                          <view className="ShadowingCompareTile__meta">
                            <text className="ShadowingCompareTile__tag ShadowingCompareTile__tag--slotA">
                              {`A • ${slotA.label}`}
                            </text>
                            <text
                              className={
                                slotAPlaying
                                  ? 'ShadowingCompareTile__dur ShadowingFavRow__dur--playing'
                                  : 'ShadowingCompareTile__dur'
                              }
                            >
                              {formatAudioSeconds(
                                slotAPlaying ? favRemainingSeconds : slotA.durationSeconds,
                              )}
                            </text>
                            <text className="MutedText">{slotA.dateKey.slice(5)}</text>
                          </view>
                          <IconButton
                            variant="tts"
                            active={slotAPlaying}
                            icon={slotAPlaying ? 'pause' : 'play'}
                            iconSize={13}
                            iconColor={slotAPlaying ? pauseIconColor : playIconColor}
                            stopPropagation
                            onPress={() => handleToggleFavoritePlay(slotA)}
                          />
                        </view>

                        {slotB && (
                          <view
                            className={[
                              'ShadowingCompareTile',
                              'ShadowingCompareTile--slotB',
                              slotBPlaying ? 'ShadowingCompareTile--playing' : '',
                              activeCompareSlot === 'B' ? 'ShadowingCompareTile--targetB' : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                            bindtap={() => setActiveCompareSlot('B')}
                          >
                            <view className="ShadowingCompareTile__meta">
                              <text className="ShadowingCompareTile__tag ShadowingCompareTile__tag--slotB">
                                {`B • ${slotB.label}`}
                              </text>
                              <text
                                className={
                                  slotBPlaying
                                    ? 'ShadowingCompareTile__dur ShadowingFavRow__dur--playing'
                                    : 'ShadowingCompareTile__dur'
                                }
                              >
                                {formatAudioSeconds(
                                  slotBPlaying ? favRemainingSeconds : slotB.durationSeconds,
                                )}
                              </text>
                              <text className="MutedText">{slotB.dateKey.slice(5)}</text>
                            </view>
                            <IconButton
                              variant="tts"
                              active={slotBPlaying}
                              icon={slotBPlaying ? 'pause' : 'play'}
                              iconSize={13}
                              iconColor={slotBPlaying ? pauseIconColor : '#a78bfa'}
                              stopPropagation
                              onPress={() => handleToggleFavoritePlay(slotB)}
                            />
                          </view>
                        )}
                      </view>
                    )}

                    <view className="ShadowingFavList">
                      {langTakes.slice(0, 6).map((take) => {
                        const selectedSlot =
                          slotA?.id === take.id ? 'A' : slotB?.id === take.id ? 'B' : null;
                        return (
                          <view
                            key={take.id}
                            className={
                              selectedSlot === 'A'
                                ? 'ShadowingFavRow ShadowingFavRow--slotA'
                                : selectedSlot === 'B'
                                  ? 'ShadowingFavRow ShadowingFavRow--slotB'
                                  : 'ShadowingFavRow'
                            }
                            bindtap={() => assignTakeToCompare(take.id)}
                          >
                            <view className="ShadowingFavRow__info">
                              <view className="ShadowingFavRow__titleRow">
                                <text className="ShadowingFavRow__title">{take.label}</text>
                                {selectedSlot && (
                                  <text
                                    className={
                                      selectedSlot === 'A'
                                        ? 'ShadowingFavSlotBadge ShadowingFavSlotBadge--slotA'
                                        : 'ShadowingFavSlotBadge ShadowingFavSlotBadge--slotB'
                                    }
                                  >
                                    {selectedSlot}
                                  </text>
                                )}
                              </view>
                              <text className="MutedText">
                                {`${take.dateKey} • ${formatAudioSeconds(take.durationSeconds)}`}
                              </text>
                            </view>
                            <IconButton
                              variant="delete"
                              icon="trash"
                              iconSize={14}
                              iconColor={deleteIconColor}
                              className="ShadowingDeleteIconBtn"
                              stopPropagation
                              onPress={() => {
                                if (activeFavoriteId === take.id) {
                                  stopShadowingPlay();
                                  setPlayingTarget(null);
                                }
                                if (savedTakeId === take.id) {
                                  setSavedTakeId(null);
                                }
                                if (compareSlotAId === take.id) {
                                  setCompareSlotAId(null);
                                }
                                if (compareSlotBId === take.id) {
                                  setCompareSlotBId(null);
                                }
                                deleteShadowingFavoriteTake(take.fileName);
                                store.deleteShadowingTake(take.id);
                              }}
                            />
                          </view>
                        );
                      })}
                    </view>
                  </view>
                );
              })()}

              <view className="ShadowingGuideBox">
                <text className="CardLabel">{STRINGS.dashboard.ui.panduanShadowing3Langkah}</text>
                <view className="ShadowingStepRow">
                  <view className="ShadowingStepNum">
                    <text className="ShadowingStepNum__text">1</text>
                  </view>
                  <text className="ShadowingStepText">{STRINGS.dashboard.ui.dengar1KalimatPendek}</text>
                </view>
                <view className="ShadowingStepRow">
                  <view className="ShadowingStepNum">
                    <text className="ShadowingStepNum__text">2</text>
                  </view>
                  <text className="ShadowingStepText">{STRINGS.dashboard.ui.rekamUlangIntonasiJeda}</text>
                </view>
                <view className="ShadowingStepRow">
                  <view className="ShadowingStepNum">
                    <text className="ShadowingStepNum__text">3</text>
                  </view>
                  <text className="ShadowingStepText">{STRINGS.dashboard.ui.putarUlangDanBandingkan}</text>
                </view>
              </view>
            </view>
          )}
    </BottomSheet>
  );
}
