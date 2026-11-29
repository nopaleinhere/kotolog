import { useEffect, useRef, useState } from '@lynx-js/react';

import { CATEGORIES, MEDIA_TYPES, QUICK_DURATION_PRESETS } from '../constants/immersion';
import { formatDuration, formatTimer } from '../services/analytics';
import type { KotoLogStore } from '../state/useKotoLogStore';

interface TrackScreenProps {
  store: KotoLogStore;
  onEnterFocusMode?: () => void;
}

type TrackMode = 'timer' | 'quick';
type ToastTone = 'success' | 'error';

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

export function TrackScreen({ store, onEnterFocusMode }: TrackScreenProps) {
  const [mode, setMode] = useState<TrackMode>('timer');
  const [quickMinutes, setQuickMinutes] = useState<number>(30);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [toastExiting, setToastExiting] = useState(false);
  const toastTimersRef = useRef<{
    exit?: ReturnType<typeof setTimeout>;
    hide?: ReturnType<typeof setTimeout>;
  }>({});

  const clearToastTimers = () => {
    if (toastTimersRef.current.exit !== undefined) {
      clearTimeout(toastTimersRef.current.exit);
    }
    if (toastTimersRef.current.hide !== undefined) {
      clearTimeout(toastTimersRef.current.hide);
    }
    toastTimersRef.current = {};
  };

  const dismissToast = () => {
    clearToastTimers();
    setToast(null);
    setToastExiting(false);
  };

  const showToast = (message: string, tone: ToastTone) => {
    clearToastTimers();
    setToastExiting(false);
    setToast({ id: Date.now(), message, tone });
    toastTimersRef.current.exit = setTimeout(() => {
      setToastExiting(true);
    }, 2600);
    toastTimersRef.current.hide = setTimeout(() => {
      setToast(null);
      setToastExiting(false);
      toastTimersRef.current = {};
    }, 2820);
  };

  useEffect(() => {
    return () => {
      clearToastTimers();
    };
  }, []);

  const handleSaveTimer = () => {
    const saved = store.saveTimerSession();
    if (saved) {
      showToast('Sesi timer berhasil disimpan!', 'success');
    } else {
      showToast('Jalankan timer terlebih dahulu sebelum menyimpan.', 'error');
    }
  };

  const handleQuickLog = () => {
    store.addLog(store.selectedCategory, store.selectedMedia, quickMinutes);
    showToast(`Tercatat ${formatDuration(quickMinutes)} ke riwayat imersi!`, 'success');
  };

  const adjustQuickMinutes = (delta: number) => {
    setQuickMinutes((prev) => Math.max(5, Math.min(480, prev + delta)));
    dismissToast();
  };

  return (
    <view className="TrackScreenWrap">
      <scroll-view scroll-orientation="vertical" className="ScreenScroll">
        <view className="ScreenContent">
          <view className="Segmented">
            <view
              className={
                mode === 'timer' ? 'Segmented__item Segmented__item--active' : 'Segmented__item'
              }
              bindtap={() => {
                setMode('timer');
                dismissToast();
              }}
            >
              <text
                className={
                  mode === 'timer' ? 'Segmented__text Segmented__text--active' : 'Segmented__text'
                }
              >
                Live Timer
              </text>
            </view>
            <view
              className={
                mode === 'quick' ? 'Segmented__item Segmented__item--active' : 'Segmented__item'
              }
              bindtap={() => {
                setMode('quick');
                dismissToast();
              }}
            >
              <text
                className={
                  mode === 'quick' ? 'Segmented__text Segmented__text--active' : 'Segmented__text'
                }
              >
                Quick Log
              </text>
            </view>
          </view>

          {mode === 'timer' ? (
            <view className="Card TimerCard">
              <view className="RowBetween TimerCard__header">
                <text className="CardLabel">
                  {store.isTimerRunning ? 'Sesi Sedang Berjalan' : 'Siap Mencatat'}
                </text>
                {onEnterFocusMode && (
                  <view className="FocusTriggerBtn" bindtap={onEnterFocusMode}>
                    <text className="FocusTriggerBtn__text">Mode Fokus</text>
                  </view>
                )}
              </view>
              <text className="TimerDisplay">{formatTimer(store.timerSeconds)}</text>
              <view className="ButtonRow">
                <view className="PrimaryButton ButtonFlex" bindtap={store.toggleTimer}>
                  <text className="PrimaryButton__text">
                    {store.isTimerRunning ? 'Jeda' : store.timerSeconds > 0 ? 'Lanjut' : 'Mulai'}
                  </text>
                </view>
                <view className="SecondaryButton" bindtap={store.resetTimer}>
                  <text className="SecondaryButton__text">Reset</text>
                </view>
              </view>
              <view className="SpacerMd" />
              <view className="SuccessButton" bindtap={handleSaveTimer}>
                <text className="SuccessButton__text">Simpan Sesi</text>
              </view>
            </view>
          ) : (
            <view className="Card">
              <text className="CardLabel">Durasi Imersi</text>
              <view className="QuickDurationRow">
                <view className="StepButton" bindtap={() => adjustQuickMinutes(-5)}>
                  <text className="StepButton__text">-5m</text>
                </view>
                <text className="QuickDurationValue">{formatDuration(quickMinutes)}</text>
                <view className="StepButton" bindtap={() => adjustQuickMinutes(5)}>
                  <text className="StepButton__text">+5m</text>
                </view>
              </view>
              <view className="ChipGrid">
                {QUICK_DURATION_PRESETS.map((preset) => {
                  const selected = quickMinutes === preset;
                  return (
                    <view
                      key={preset}
                      className={selected ? 'Chip Chip--active' : 'Chip'}
                      bindtap={() => {
                        setQuickMinutes(preset);
                        dismissToast();
                      }}
                    >
                      <text className={selected ? 'Chip__text Chip__text--active' : 'Chip__text'}>
                        {`${preset}m`}
                      </text>
                    </view>
                  );
                })}
              </view>
              <view className="SpacerMd" />
              <view className="PrimaryButton" bindtap={handleQuickLog}>
                <text className="PrimaryButton__text">Catat Imersi</text>
              </view>
            </view>
          )}

          <view className="Card">
            <text className="CardLabel">Kategori Refold</text>
            <view className="ChipGrid">
              {CATEGORIES.map((cat) => {
                const selected = store.selectedCategory === cat.id;
                return (
                  <view
                    key={cat.id}
                    className={selected ? 'Chip Chip--active' : 'Chip'}
                    style={
                      selected ? { borderColor: cat.color, backgroundColor: cat.softBg } : undefined
                    }
                    bindtap={() => store.setSelectedCategory(cat.id)}
                  >
                    <view className="Badge__dot" style={{ backgroundColor: cat.color }} />
                    <text
                      className={selected ? 'Chip__text Chip__text--active' : 'Chip__text'}
                      style={selected ? { color: cat.color } : undefined}
                    >
                      {cat.label}
                    </text>
                  </view>
                );
              })}
            </view>
          </view>

          <view className="Card">
            <text className="CardLabel">Jenis Media</text>
            <view className="ChipGrid">
              {MEDIA_TYPES.map((media) => {
                const selected = store.selectedMedia === media.id;
                return (
                  <view
                    key={media.id}
                    className={selected ? 'Chip Chip--active' : 'Chip'}
                    bindtap={() => store.setSelectedMedia(media.id)}
                  >
                    <text className={selected ? 'Chip__text Chip__text--active' : 'Chip__text'}>
                      {media.label}
                    </text>
                  </view>
                );
              })}
            </view>
          </view>
        </view>
      </scroll-view>

      {toast && (
        <view
          key={toast.id}
          className={`BottomToast BottomToast--${toast.tone} ${
            toastExiting ? 'BottomToast--exit' : 'BottomToast--enter'
          }`}
          bindtap={dismissToast}
        >
          <view className={`BottomToast__dot BottomToast__dot--${toast.tone}`} />
          <text className={`BottomToast__text BottomToast__text--${toast.tone}`}>
            {toast.message}
          </text>
        </view>
      )}
    </view>
  );
}
