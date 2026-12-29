import { useEffect, useRef, useState } from '@lynx-js/react';

import { BottomSheet } from '../../../shared/components/BottomSheet';
import { resolveCategoryMeta } from '../../catalogs/logic/catalogManager';
import {
  checkShadowingStatus,
  deleteShadowingTake,
  playShadowingTake,
  requestShadowingMicPermission,
  startShadowingRecord,
  stopShadowingPlay,
  stopShadowingRecord,
  useShadowingAudioListener,
} from '../../../shared/hooks/useAndroidBackHandler';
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
        setAudioMsg('Perekam shadowing hanya tersedia di aplikasi Android.');
      }
      return;
    }
    const ok = startShadowingRecord(store.selectedLanguage);
    if (!ok) {
      setAudioMsg('Perekam shadowing hanya tersedia di aplikasi Android.');
    }
  };

  const studioStatusLabel = isRecording
    ? 'SEDANG MEREKAM'
    : isPlaying
      ? 'SISA PUTAR ULANG'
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

                    <view
                      data-testid={`mission-toggle-${mission.id}`}
                      className={
                        done ? 'SecondaryButton MissionCard__btn' : 'PrimaryButton MissionCard__btn'
                      }
                      bindtap={() => handleToggleMission(mission, done)}
                    >
                      <text className={done ? 'SecondaryButton__text' : 'PrimaryButton__text'}>
                        {done
                          ? STRINGS.dashboard.missions.cancelBtn
                          : STRINGS.dashboard.missions.completeBtn}
                      </text>
                    </view>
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
                  <view
                    data-testid="shadowing-record-btn"
                    className={isRecording ? 'DangerButton ShadowingBtn' : 'PrimaryButton ShadowingBtn'}
                    bindtap={handleRecordTap}
                  >
                    <text className={isRecording ? 'DangerButton__text' : 'PrimaryButton__text'}>
                      {isRecording
                        ? STRINGS.dashboard.missions.recordStop
                        : !hasMicPerm
                          ? STRINGS.dashboard.missions.recordAllowMic
                          : hasRecording
                            ? STRINGS.dashboard.missions.recordAgain
                            : STRINGS.dashboard.missions.recordStart}
                    </text>
                  </view>

                  {hasRecording && !isRecording && (
                    <>
                      <view className="ButtonRow">
                        <view
                          data-testid="shadowing-play-btn"
                          className="SecondaryButton ButtonFlex ShadowingBtn"
                          bindtap={() => (isPlaying ? stopShadowingPlay() : playShadowingTake())}
                        >
                          <text className="SecondaryButton__text">
                            {isPlaying
                              ? STRINGS.dashboard.missions.playStop
                              : STRINGS.dashboard.missions.playReplay}
                          </text>
                        </view>
                        <view
                          data-testid="shadowing-delete-btn"
                          className="DangerButton ShadowingDeleteBtn"
                          bindtap={deleteShadowingTake}
                        >
                          <text className="DangerButton__text">{STRINGS.dashboard.ui.hapus}</text>
                        </view>
                      </view>

                      <view
                        data-testid="shadowing-transcript-toggle"
                        className="ShadowingTranscriptToggle"
                        bindtap={() => setShowTranscript((v) => !v)}
                      >
                        <text className="ShadowingTranscriptToggle__text">
                          {isTranscribing
                            ? 'Mentranskrip suara...'
                            : showTranscript
                              ? 'Sembunyikan Transkrip ▴'
                              : 'Lihat Transkrip Suara ▾'}
                        </text>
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
