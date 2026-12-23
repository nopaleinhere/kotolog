import { useEffect, useRef, useState } from '@lynx-js/react';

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
import {
  formatAudioSeconds,
  getDailyMissionProgress,
  type ImmersionMission,
} from '../services/missionsAndShadowing';
import { formatDuration } from '../services/analytics';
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
  const [hasMicPerm, setHasMicPerm] = useState(false);
  const [hasRecording, setHasRecording] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioMsg, setAudioMsg] = useState('');
  const [recordSeconds, setRecordSeconds] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (visible) {
      checkShadowingStatus();
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setRecordSeconds(0);
    }
  }, [visible]);

  useEffect(() => {
    if (isRecording) {
      setRecordSeconds(0);
      timerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isRecording]);

  useShadowingAudioListener((status) => {
    setHasMicPerm(status.hasMicPermission);
    setHasRecording(status.hasRecording);
    setIsRecording(status.isRecording);
    setIsPlaying(status.isPlaying);
    if (status.message) {
      setAudioMsg(status.message);
    }
  });

  if (!visible) return null;

  const progress = getDailyMissionProgress(
    dateKey,
    store.selectedLanguage,
    store.completedMissionsByDate,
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
    const ok = startShadowingRecord();
    if (!ok) {
      setAudioMsg('Perekam shadowing hanya tersedia di aplikasi Android.');
    }
  };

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
          <text className="SectionTitle">Misi Dunia Nyata & Voice Lab</text>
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
                  <text className="CardLabel">Progres Hari Ini</text>
                  <text className="AccentText">{`${progress.completedCount}/${progress.totalCount} Selesai`}</text>
                </view>
                <ProgressBar
                  percentage={progress.percent}
                  color={progress.percent >= 100 ? '#34D399' : '#38BDF8'}
                />
              </view>

              {progress.missions.map((mission) => {
                const done = progress.completedIds.includes(mission.id);
                return (
                  <view
                    key={mission.id}
                    className={done ? 'MissionCard MissionCard--done' : 'MissionCard'}
                  >
                    <view className="MissionCard__info">
                      <text className="MissionCard__title">{mission.title}</text>
                      <text className="MutedText">{mission.description}</text>
                      <text className="MissionCard__meta">
                        {`Estimasi: ${formatDuration(mission.durationMinutes)}`}
                      </text>
                    </view>
                    <view
                      data-testid={`mission-toggle-${mission.id}`}
                      className={
                        done ? 'SecondaryButton MissionCard__btn' : 'PrimaryButton MissionCard__btn'
                      }
                      bindtap={() => handleToggleMission(mission, done)}
                    >
                      <text className={done ? 'SecondaryButton__text' : 'PrimaryButton__text'}>
                        {done ? 'Batal' : 'Selesai & Catat'}
                      </text>
                    </view>
                  </view>
                );
              })}
            </view>
          ) : (
            <view className="MissionsSheet__content">
              <view className="ShadowingLabCard">
                <text className="CardLabel">Rekaman Lokal Shadowing</text>
                <text className="ShadowingTimer">{formatAudioSeconds(recordSeconds)}</text>
                <text className="MutedText">
                  {audioMsg ||
                    (isRecording
                      ? 'Sedang merekam suara kamu...'
                      : hasRecording
                        ? 'Rekaman siap diputar untuk dibandingkan dengan audio native.'
                        : 'Tekan Rekam Suara lalu tirukan dialog native yang sedang kamu pelajari.')}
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
                          : 'Rekam Suara'}
                    </text>
                  </view>

                  {hasRecording && !isRecording && (
                    <view className="ButtonRow">
                      <view
                        data-testid="shadowing-play-btn"
                        className="SecondaryButton ButtonFlex"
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
                  )}
                </view>
              </view>

              <view className="ShadowingGuideBox">
                <text className="CardLabel">Langkah Shadowing Cepat</text>
                <text className="MutedText">1. Dengar 1 kalimat pendek dari audio native.</text>
                <text className="MutedText">2. Rekam ulang intonasi & ritme kamu di sini.</text>
                <text className="MutedText">3. Putar ulang dan bandingkan pelafalannya.</text>
              </view>
            </view>
          )}
        </scroll-view>
      </view>
    </view>
  );
}
