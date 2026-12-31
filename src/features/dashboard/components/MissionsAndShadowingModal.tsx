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
import { getShadowingComparisonPair } from '../logic/shadowingProgress';
import { formatDuration } from '../../../shared/services/analytics';
import {
  formatAudioSeconds,
  getDailyMissionProgress,
  type ImmersionMission,
} from '../logic/missionsAndShadowing';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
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
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordedRef = useRef(0);
  recordedRef.current = recordedSeconds;

  const clearAudioTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    if (visible) {
      checkShadowingStatus();
    } else {
      clearAudioTimer();
      setDisplaySeconds(recordedRef.current);
    }
  }, [visible]);

  useEffect(() => {
    clearAudioTimer();
    if (isRecording) {
      setRecordedSeconds(0);
      setDisplaySeconds(0);
      timerRef.current = setInterval(() => {
        setRecordedSeconds((prev) => prev + 1);
        setDisplaySeconds((prev) => prev + 1);
      }, 1000);
    } else if (isPlaying) {
      const startSec = recordedRef.current > 0 ? recordedRef.current : 0;
      setDisplaySeconds(startSec);
      timerRef.current = setInterval(() => {
        setDisplaySeconds((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    } else {
      setDisplaySeconds(hasRecording ? recordedRef.current : 0);
    }
    return () => {
      clearAudioTimer();
    };
  }, [isRecording, isPlaying, hasRecording]);

  useShadowingAudioListener((status) => {
    setHasMicPerm(status.hasMicPermission);
    setHasRecording(status.hasRecording);
    setIsRecording(status.isRecording);
    setIsPlaying(status.isPlaying);
    setIsTranscribing(status.isTranscribing);
    if (!status.hasRecording && !status.isRecording) {
      setRecordedSeconds(0);
      setDisplaySeconds(0);
      setTranscript('');
      setShowTranscript(false);
    } else if (!status.isRecording && status.durationSeconds > 0) {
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
    : isPlaying
      ? STRINGS.dashboard.missions.remainingReplay
      : hasRecording
        ? 'DURASI REKAMAN'
        : 'SIAP MEREKAM';

  const studioStatusClass = isRecording
    ? 'ShadowingStatusDot ShadowingStatusDot--rec'
    : isPlaying
      ? 'ShadowingStatusDot ShadowingStatusDot--play'
      : hasRecording
        ? 'ShadowingStatusDot ShadowingStatusDot--ready'
        : 'ShadowingStatusDot';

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

                      <view className="ButtonRow">
                        <AppButton
                          variant="secondary"
                          flex
                          className="ShadowingBtn"
                          testId="shadowing-play-btn"
                          label={
                            isPlaying
                              ? STRINGS.dashboard.missions.playStop
                              : STRINGS.dashboard.missions.playReplay
                          }
                          onPress={() =>
                            isPlaying
                              ? stopShadowingPlay()
                              : playShadowingTakeWithOptions(playbackSpeed)
                          }
                        />
                        <AppButton
                          variant="danger"
                          className="ShadowingDeleteBtn"
                          testId="shadowing-delete-btn"
                          label={STRINGS.dashboard.ui.hapus}
                          onPress={deleteShadowingTake}
                        />
                      </view>

                      <AppButton
                        variant="secondary"
                        size="sm"
                        className="ShadowingSaveFavBtn"
                        testId="shadowing-save-fav-btn"
                        label={`★ ${STRINGS.dashboard.missions.saveFavoriteBtn}`}
                        onPress={() => {
                          const created = store.addShadowingTake({
                            label: `Take ${dateKey.slice(5)}`,
                            language: store.selectedLanguage,
                            durationSeconds: Math.max(1, recordedSeconds),
                            transcript: transcript.trim() || undefined,
                            dateKey,
                          });
                          saveShadowingFavoriteTake(created.fileName);
                          setAudioMsg(STRINGS.dashboard.missions.favoriteSavedToast);
                        }}
                      />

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
                const langTakes = store.shadowingTakes.filter(
                  (t) => t.language === store.selectedLanguage,
                );
                const pair = getShadowingComparisonPair(store.shadowingTakes, store.selectedLanguage);
                if (langTakes.length === 0) return null;
                const playIconColor = store.settings.theme === 'light' ? '#0284c7' : '#38bdf8';
                const deleteIconColor = store.settings.theme === 'light' ? '#dc2626' : '#f87171';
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

                    {pair && (
                      <view className="ShadowingCompareGrid">
                        <view
                          className="ShadowingCompareTile"
                          bindtap={() =>
                            playShadowingTakeWithOptions(playbackSpeed, pair.oldest.fileName)
                          }
                        >
                          <view className="ShadowingCompareTile__meta">
                            <text className="ShadowingCompareTile__tag">
                              {STRINGS.dashboard.missions.compareOld.toUpperCase()}
                            </text>
                            <text className="ShadowingCompareTile__dur">
                              {formatAudioSeconds(pair.oldest.durationSeconds)}
                            </text>
                            <text className="MutedText">{pair.oldest.dateKey.slice(5)}</text>
                          </view>
                          <IconButton
                            variant="tts"
                            icon="play"
                            iconSize={13}
                            iconColor={playIconColor}
                            stopPropagation
                            onPress={() =>
                              playShadowingTakeWithOptions(playbackSpeed, pair.oldest.fileName)
                            }
                          />
                        </view>

                        <view
                          className="ShadowingCompareTile ShadowingCompareTile--latest"
                          bindtap={() =>
                            playShadowingTakeWithOptions(playbackSpeed, pair.latest.fileName)
                          }
                        >
                          <view className="ShadowingCompareTile__meta">
                            <text className="ShadowingCompareTile__tag ShadowingCompareTile__tag--latest">
                              {STRINGS.dashboard.missions.compareNew.toUpperCase()}
                            </text>
                            <text className="ShadowingCompareTile__dur">
                              {formatAudioSeconds(pair.latest.durationSeconds)}
                            </text>
                            <text className="MutedText">{pair.latest.dateKey.slice(5)}</text>
                          </view>
                          <IconButton
                            variant="tts"
                            icon="play"
                            iconSize={13}
                            iconColor={playIconColor}
                            stopPropagation
                            onPress={() =>
                              playShadowingTakeWithOptions(playbackSpeed, pair.latest.fileName)
                            }
                          />
                        </view>
                      </view>
                    )}

                    <view className="ShadowingFavList">
                      {langTakes.slice(0, 6).map((take) => (
                        <view key={take.id} className="ShadowingFavRow">
                          <view className="ShadowingFavRow__info">
                            <text className="ShadowingFavRow__title">{take.label}</text>
                            <text className="MutedText">
                              {`${take.dateKey} • ${formatAudioSeconds(take.durationSeconds)}`}
                            </text>
                          </view>
                          <view className="ShadowingFavRow__actions">
                            <IconButton
                              variant="tts"
                              icon="play"
                              iconSize={13}
                              iconColor={playIconColor}
                              stopPropagation
                              onPress={() =>
                                playShadowingTakeWithOptions(playbackSpeed, take.fileName)
                              }
                            />
                            <IconButton
                              variant="delete"
                              icon="trash"
                              iconSize={13}
                              iconColor={deleteIconColor}
                              stopPropagation
                              onPress={() => {
                                deleteShadowingFavoriteTake(take.fileName);
                                store.deleteShadowingTake(take.id);
                              }}
                            />
                          </view>
                        </view>
                      ))}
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
