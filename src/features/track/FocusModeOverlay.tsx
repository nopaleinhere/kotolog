import { useEffect, useRef, useState } from '@lynx-js/react';

import { COUNTDOWN_INCREMENT_OPTIONS } from '../../shared/constants/immersion';
import { resolveCategoryMeta, resolveMediaMeta } from '../catalogs/catalogManager';
import { hideSystemKeyboard, setSystemFocusDnd } from '../../shared/hooks/useAndroidBackHandler';
import { formatTimer } from '../../shared/services/analytics';
import type { KotoLogStore } from '../../state/useKotoLogStore';
import { Icon } from '../../shared/components/Icon';

const EXIT_MS = 220;

interface FocusModeOverlayProps {
  visible: boolean;
  store: KotoLogStore;
  onExit: () => void;
}

type ToastTone = 'success' | 'error';

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

export function FocusModeOverlay({ visible, store, onExit }: FocusModeOverlayProps) {
  const [mounted, setMounted] = useState(visible);
  const [closing, setClosing] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [isDimmed, setIsDimmed] = useState(false);
  const dimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const [toastExiting, setToastExiting] = useState(false);
  const toastTimersRef = useRef<{
    exit?: ReturnType<typeof setTimeout>;
    hide?: ReturnType<typeof setTimeout>;
  }>({});

  const clearDimTimer = () => {
    if (dimTimerRef.current !== null) {
      clearTimeout(dimTimerRef.current);
      dimTimerRef.current = null;
    }
  };

  const scheduleDim = (delayMs: number) => {
    clearDimTimer();
    dimTimerRef.current = setTimeout(() => {
      setIsDimmed(true);
      dimTimerRef.current = null;
    }, delayMs);
  };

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
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    if (visible) {
      setClosing(false);
      setMounted(true);
      hideSystemKeyboard();
    } else if (mounted) {
      setClosing(true);
      setCategoryDropdownOpen(false);
      clearDimTimer();
      setIsDimmed(false);
      dismissToast();
      closeTimerRef.current = setTimeout(() => {
        setMounted(false);
        setClosing(false);
        closeTimerRef.current = null;
      }, EXIT_MS);
    }

    return () => {
      if (closeTimerRef.current !== null) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [visible, mounted]);

  useEffect(() => {
    if (visible && store.isTimerRunning) {
      setCategoryDropdownOpen(false);
      scheduleDim(600);
    } else {
      clearDimTimer();
      setIsDimmed(false);
    }

    return () => {
      clearDimTimer();
    };
  }, [visible, store.isTimerRunning]);

  useEffect(() => {
    if (isDimmed) {
      hideSystemKeyboard();
    }
  }, [isDimmed]);

  useEffect(() => {
    const shouldDnd = visible && store.settings.focusDndEnabled;
    setSystemFocusDnd(shouldDnd);
    return () => {
      if (shouldDnd) {
        setSystemFocusDnd(false);
      }
    };
  }, [visible, store.settings.focusDndEnabled]);

  useEffect(() => {
    return () => {
      clearToastTimers();
      clearDimTimer();
    };
  }, []);

  if (!mounted) {
    return null;
  }

  const canChangeCategory = !store.isTimerRunning && store.timerSeconds === 0;
  const isCountdown = store.timerMode === 'countdown';

  const handleWakeFromDim = () => {
    setIsDimmed(false);
    if (store.isTimerRunning) {
      scheduleDim(5000);
    }
  };

  const handleExit = () => {
    hideSystemKeyboard();
    if (!closing) {
      onExit();
    }
  };

  const handleToggleTimer = () => {
    hideSystemKeyboard();
    store.toggleTimer();
  };

  const handleSave = () => {
    hideSystemKeyboard();
    const saved = store.saveTimerSession();
    if (saved) {
      showToast('Sesi timer berhasil disimpan!', 'success');
    } else {
      showToast('Jalankan timer terlebih dahulu sebelum menyimpan.', 'error');
    }
  };

  const category = resolveCategoryMeta(store.selectedCategory, store.refoldCategories);
  const mediaLabel = resolveMediaMeta(store.selectedMedia, store.mediaTypes).label;

  const overlayClass = [
    'FocusOverlay',
    closing ? 'FocusOverlay--exit' : 'FocusOverlay--enter',
    isDimmed ? 'FocusOverlay--dimmed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const dimClass = isDimmed ? 'FocusDimTarget FocusDimTarget--dimmed' : 'FocusDimTarget';

  return (
    <view className={overlayClass}>
      <view className={`FocusTopBar ${dimClass}`}>
        <view className="FocusStatusChip">
          <view
            className={
              store.isTimerRunning ? 'FocusStatusDot FocusStatusDot--running' : 'FocusStatusDot'
            }
          />
          <text className="FocusStatusChip__text">
            {isCountdown ? 'Mode Fokus • Hitung Mundur' : 'Mode Fokus'}
          </text>
        </view>
        <view
          data-testid="focus-exit-btn"
          className="FocusExitBtn FocusExitBtn--icon"
          bindtap={handleExit}
        >
          <text className="FocusExitBtn__icon">✕</text>
        </view>
      </view>

      <view className="FocusCenter">
        <view className={`FocusCategoryWrap ${dimClass}`}>
          <view
            className={
              canChangeCategory ? 'FocusMetaPill FocusMetaPill--interactive' : 'FocusMetaPill'
            }
            bindtap={() => {
              if (canChangeCategory) {
                setCategoryDropdownOpen((prev) => !prev);
              }
            }}
          >
            <view className="Badge__dot" style={{ backgroundColor: category.color }} />
            <text className="FocusMetaPill__text">{`${category.label} • ${mediaLabel}`}</text>
            {canChangeCategory && (
              <text className="FocusMetaPill__chevron">{categoryDropdownOpen ? '▴' : '▾'}</text>
            )}
          </view>
        </view>

        <text className={isDimmed ? 'FocusTimerDigits FocusTimerDigits--dimmed' : 'FocusTimerDigits'}>
          {formatTimer(isCountdown ? store.countdownRemainingSeconds : store.timerSeconds)}
        </text>

        <text className={`FocusHint ${dimClass}`}>
          {store.countdownCompleted
            ? 'Waktu selesai! Simpan sesi atau tambah waktu di bawah'
            : store.isTimerRunning
              ? 'Ketuk layar kapan saja untuk menampilkan kontrol'
              : store.timerSeconds > 0
                ? 'Timer dijeda • Tekan play untuk melanjutkan'
                : 'Tekan tombol mulai untuk fokus imersi'}
        </text>

        {isCountdown && (
          <view className={`CountdownIncrementChips ${dimClass}`}>
            <view
              className="IncrementPill"
              bindtap={() => {
                store.incrementCountdownMinutes(1);
                if (store.isTimerRunning) scheduleDim(5000);
              }}
            >
              <text className="IncrementPill__text">+1m</text>
            </view>
            {COUNTDOWN_INCREMENT_OPTIONS.map((inc) => (
              <view
                key={inc}
                className="IncrementPill"
                bindtap={() => {
                  store.incrementCountdownMinutes(inc);
                  if (store.isTimerRunning) scheduleDim(5000);
                }}
              >
                <text className="IncrementPill__text">{`+${inc}m`}</text>
              </view>
            ))}
          </view>
        )}

        <view className={`FocusIconControls ${dimClass}`}>
          <view className="FocusPlayBtn" bindtap={handleToggleTimer}>
            <Icon name={store.isTimerRunning ? 'pause' : 'play'} size={24} color="#082f49" />
          </view>
          <view
            className="FocusResetBtn"
            bindtap={() => {
              hideSystemKeyboard();
              store.resetTimer();
              dismissToast();
            }}
          >
            <Icon name="reset" size={22} color="#f87171" />
          </view>
        </view>
      </view>

      <view className={`FocusBottomBar ${dimClass}`}>
        <view className="SuccessButton FocusSaveBtn" bindtap={handleSave}>
          <text className="SuccessButton__text FocusSaveBtn__text">Simpan Sesi</text>
        </view>
      </view>

      {categoryDropdownOpen && canChangeCategory && (
        <view className="FocusDropdownBackdrop" bindtap={() => setCategoryDropdownOpen(false)}>
          <view className="FocusDropdownSheet ConfirmDialog--enter" catchtap={() => {}}>
            <text className="FocusDropdownSheet__title">Pilih Kategori</text>
            <scroll-view scroll-orientation="vertical" className="FocusDropdownSheet__scroll">
              <view className="FocusDropdownSheet__list">
                {store.refoldCategories
                  .filter((cat) => cat.status === 'active')
                  .map((cat) => {
                  const selected = store.selectedCategory === cat.id;
                  return (
                    <view
                      key={cat.id}
                      className={
                        selected
                          ? 'FocusDropdown__item FocusDropdown__item--active'
                          : 'FocusDropdown__item'
                      }
                      bindtap={() => {
                        store.setSelectedCategory(cat.id);
                        setCategoryDropdownOpen(false);
                      }}
                    >
                      <view className="FocusDropdown__left">
                        <view className="Badge__dot" style={{ backgroundColor: cat.color }} />
                        <text className="FocusDropdown__text">{cat.title}</text>
                      </view>
                      {selected && <text className="FocusDropdown__check">✓</text>}
                    </view>
                  );
                })}
              </view>
            </scroll-view>
          </view>
        </view>
      )}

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

      {isDimmed && <view className="FocusWakeShield" catchtap={handleWakeFromDim} />}
    </view>
  );
}
