import { useEffect, useRef, useState } from '@lynx-js/react';

import { resolveCategoryMeta } from '../services/catalogManager';
import {
  checkShadowingStatus,
  deleteShadowingTake,
  playShadowingTake,
  requestShadowingMicPermission,
  startShadowingRecord,
  stopShadowingPlay,
  stopShadowingRecord,
  useShadowingAudioListener,
} from '../hooks/useAndroidBackHandler';
import { formatDuration } from '../services/analytics';
import {
  formatAudioSeconds,
  getDailyMissionProgress,
  type ImmersionMission,
} from '../services/missionsAndShadowing';
import type { KotoLogStore } from '../state/useKotoLogStore';
import { ProgressBar } from './ProgressBar';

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
    <view className="ModalBackdrop ModalBackdrop--sheet ModalBackdrop--enter">
      <view className="BottomSheetDismissArea" bindtap={onClose} />
      <view
        className="MissionsSheet ModalSheet--enter"
        data-testid="missions-shadowing-modal"
        catchtap={() => {}}
      >
        <view className="BottomSheetHandle" />

        <view className="RowBetween MissionsSheet__header">
          <view className="MissionsSheet__titleWrap">
            <text className="SectionTitle">Misi Dunia Nyata & Voice Lab</text>
            <text className="MutedText">Latih imersi nyata & rekam pelafalanmu</text>
          </view>
          <view className="FilterCloseIconBtn" bindtap={onClose}>
            <text className="FilterCloseIconBtn__text">✕</text>
          </view>
        </view>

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
            >
              Misi Harian
            </text>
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
            >
              Shadowing Lab
            </text>
          </view>
        </view>

        <scroll-view scroll-orientation="vertical" className="MissionsSheet__scroll">
          {tab === 'missions' ? (
            <view className="MissionsSheet__content">
              <view className="MissionProgressBox">
                <view className="RowBetween">
                  <view className="MissionProgressBox__left">
                    <text className="CardLabel">Progres Hari Ini</text>
                    <text className="MissionProgressBox__sub">
                      {`${progress.completedCount} dari ${progress.totalCount} misi selesai`}
                    </text>
                  </view>
                  <view
                    data-testid="missions-reroll-btn"
                    className="MissionRerollBtn"
                    bindtap={() => setRerollSeed((s) => s + 1)}
                  >
                    <text className="MissionRerollBtn__text">↻ Acak Misi</text>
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
                          <text className="MissionDoneBadge__text">✓ Selesai</text>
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
                        {done ? 'Batalkan' : 'Selesai & Catat'}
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
                      ? 'Ucapkan kalimat native dengan jelas...'
                      : isPlaying
                        ? 'Sedang memutar ulang rekaman kamu...'
                        : hasRecording
                          ? 'Tekan Putar Ulang untuk mendengar & mengevaluasi pelafalanmu.'
                          : 'Tekan Rekam Suara lalu tirukan dialog native yang sedang dipelajari.')}
                </text>

                <view className="ShadowingBtnStack">
                  <view
                    data-testid="shadowing-record-btn"
                    className={isRecording ? 'DangerButton ShadowingBtn' : 'PrimaryButton ShadowingBtn'}
                    bindtap={handleRecordTap}
                  >
                    <text className={isRecording ? 'DangerButton__text' : 'PrimaryButton__text'}>
                      {isRecording
                        ? 'Berhenti Rekam'
                        : !hasMicPerm
                          ? 'Izinkan Mikrofon'
                          : hasRecording
                            ? 'Rekam Ulang'
                            : 'Rekam Suara'}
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
                            {isPlaying ? 'Hentikan' : 'Putar Ulang'}
                          </text>
                        </view>
                        <view
                          data-testid="shadowing-delete-btn"
                          className="DangerButton ShadowingDeleteBtn"
                          bindtap={deleteShadowingTake}
                        >
                          <text className="DangerButton__text">Hapus</text>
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
                          <text className="CardLabel">Hasil Transkrip</text>
                          {isTranscribing ? (
                            <view className="ShadowingTranscriptResult">
                              <text className="ShadowingTranscriptLoading">
                                Sedang memproses transkrip suara...
                              </text>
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
                              <text className="ShadowingTranscriptError__text">
                                Transkrip tidak terdeteksi. Pastikan suara jelas dan layanan
                                pengenalan suara aktif di perangkat, lalu coba rekam ulang.
                              </text>
                            </view>
                          )}
                        </view>
                      )}
                    </>
                  )}
                </view>
              </view>

              <view className="ShadowingGuideBox">
                <text className="CardLabel">Panduan Shadowing 3 Langkah</text>
                <view className="ShadowingStepRow">
                  <view className="ShadowingStepNum">
                    <text className="ShadowingStepNum__text">1</text>
                  </view>
                  <text className="ShadowingStepText">
                    Dengar 1 kalimat pendek dari audio native.
                  </text>
                </view>
                <view className="ShadowingStepRow">
                  <view className="ShadowingStepNum">
                    <text className="ShadowingStepNum__text">2</text>
                  </view>
                  <text className="ShadowingStepText">
                    Rekam ulang intonasi, jeda, dan tempo kamu di sini.
                  </text>
                </view>
                <view className="ShadowingStepRow">
                  <view className="ShadowingStepNum">
                    <text className="ShadowingStepNum__text">3</text>
                  </view>
                  <text className="ShadowingStepText">
                    Putar ulang dan bandingkan langsung dengan audio asli.
                  </text>
                </view>
              </view>
            </view>
          )}
        </scroll-view>
      </view>
    </view>
  );
}
