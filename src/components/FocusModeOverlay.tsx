import { useEffect, useRef, useState } from '@lynx-js/react';

import {
  CATEGORIES,
  CATEGORY_MAP,
  COUNTDOWN_INCREMENT_OPTIONS,
  MEDIA_TYPES,
} from '../constants/immersion';
import { hideSystemKeyboard, setSystemFocusDnd } from '../hooks/useAndroidBackHandler';
import { formatTimer } from '../services/analytics';
import type { KotoLogStore } from '../state/useKotoLogStore';
import { Icon } from './Icon';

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

const MEDIA_LABEL_MAP = Object.fromEntries(MEDIA_TYPES.map((m) => [m.id, m.label]));

export function FocusModeOverlay({ visible, store, onExit }: FocusModeOverlayProps) {
  const [mounted, setMounted] = useState(visible);
  const [closing, setClosing] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [isDimmed, setIsDimmed] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const dimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [titleSyncKey, setTitleSyncKey] = useState(0);
  const [notesSyncKey, setNotesSyncKey] = useState(0);
  const localTitleRef = useRef(store.sessionTitle);
  const localNotesRef = useRef(store.sessionNotes);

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
    if (store.sessionTitle !== localTitleRef.current) {
      localTitleRef.current = store.sessionTitle;
      setTitleSyncKey((k) => k + 1);
    }
  }, [store.sessionTitle]);

  useEffect(() => {
    if (store.sessionNotes !== localNotesRef.current) {
      localNotesRef.current = store.sessionNotes;
      setNotesSyncKey((k) => k + 1);
    }
  }, [store.sessionNotes]);

  useEffect(() => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    if (visible) {
      setClosing(false);
      setMounted(true);
      setInputFocused(false);
      hideSystemKeyboard();
      localTitleRef.current = store.sessionTitle;
      localNotesRef.current = store.sessionNotes;
      setTitleSyncKey((k) => k + 1);
      setNotesSyncKey((k) => k + 1);
    } else if (mounted) {
      setClosing(true);
      setCategoryDropdownOpen(false);
      setInputFocused(false);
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
    if (visible && store.isTimerRunning && !inputFocused) {
      setCategoryDropdownOpen(false);
      scheduleDim(600);
    } else {
      clearDimTimer();
      setIsDimmed(false);
    }

    return () => {
      clearDimTimer();
    };
  }, [visible, store.isTimerRunning, inputFocused]);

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
    setInputFocused(false);
    hideSystemKeyboard();
    if (store.isTimerRunning) {
      scheduleDim(5000);
    }
  };

  const handleExit = () => {
    setInputFocused(false);
    hideSystemKeyboard();
    if (!closing) {
      onExit();
    }
  };

  const handleToggleTimer = () => {
    setInputFocused(false);
    hideSystemKeyboard();
    store.toggleTimer();
  };

  const handleSave = () => {
    setInputFocused(false);
    hideSystemKeyboard();
    const saved = store.saveTimerSession();
    if (saved) {
      showToast('Sesi timer berhasil disimpan!', 'success');
    } else {
      showToast('Jalankan timer terlebih dahulu sebelum menyimpan.', 'error');
    }
  };

  const handleFocusTitleInput = (val: string) => {
    localTitleRef.current = val;
    store.setSessionTitle(val);
    if (store.isTimerRunning && !inputFocused) {
      scheduleDim(5000);
    }
  };

  const handleFocusNotesInput = (val: string) => {
    localNotesRef.current = val;
    store.setSessionNotes(val);
    if (store.isTimerRunning && !inputFocused) {
      scheduleDim(5000);
    }
  };

  const category = CATEGORY_MAP[store.selectedCategory];
  const mediaLabel = MEDIA_LABEL_MAP[store.selectedMedia] ?? store.selectedMedia;

  const overlayClass = [
    'FocusOverlay',
    closing ? 'FocusOverlay--exit' : 'FocusOverlay--enter',
    isDimmed ? 'FocusOverlay--dimmed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const dimClass = isDimmed ? 'FocusDimTarget FocusDimTarget--dimmed' : 'FocusDimTarget';

  return (
    <view
      className={overlayClass}
      bindtap={() => {
        if (inputFocused) {
          setInputFocused(false);
          hideSystemKeyboard();
        }
      }}
    >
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
        <view className="FocusExitBtn" bindtap={handleExit}>
          <text className="FocusExitBtn__text">Keluar</text>
        </view>
      </view>

      <view className="FocusCenter">
        <view className={`FocusCategoryWrap ${dimClass}`}>
          {/* Title berukuran besar tanpa garis bawah; read-only text saat timer berjalan */}
          {store.isTimerRunning ? (
            store.sessionTitle.trim().length > 0 ? (
              <text className="FocusStaticTitle">{store.sessionTitle.trim()}</text>
            ) : null
          ) : (
            <input
              key={`focus-title-${titleSyncKey}`}
              data-testid="focus-title-input"
              className="FocusInlineTitleInput"
              default-value={store.sessionTitle}
              placeholder="Judul Materi..."
              maxlength={80}
              bindfocus={() => {
                setInputFocused(true);
                clearDimTimer();
                setIsDimmed(false);
              }}
              bindblur={() => {
                setInputFocused(false);
              }}
              bindinput={(e) => handleFocusTitleInput(e.detail.value)}
            />
          )}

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
              setInputFocused(false);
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
        {store.isTimerRunning ? (
          store.sessionNotes.trim().length > 0 ? (
            <text className="FocusStaticNotes">{store.sessionNotes.trim()}</text>
          ) : null
        ) : (
          <textarea
            key={`focus-notes-${notesSyncKey}`}
            data-testid="focus-notes-input"
            className="FocusInlineNoteArea"
            default-value={store.sessionNotes}
            placeholder="Tulis catatan pemahaman, kosakata baru, atau kesan sesi..."
            maxlength={320}
            maxlines={4}
            bindfocus={() => {
              setInputFocused(true);
              clearDimTimer();
              setIsDimmed(false);
            }}
            bindblur={() => {
              setInputFocused(false);
            }}
            bindinput={(e) => handleFocusNotesInput(e.detail.value)}
          />
        )}
        <view className="SuccessButton" bindtap={handleSave}>
          <text className="SuccessButton__text">Simpan Sesi</text>
        </view>
      </view>

      {categoryDropdownOpen && canChangeCategory && (
        <view className="FocusDropdownBackdrop" bindtap={() => setCategoryDropdownOpen(false)}>
          <view className="FocusDropdownSheet ConfirmDialog--enter" catchtap={() => {}}>
            <text className="FocusDropdownSheet__title">Pilih Kategori</text>
            <scroll-view scroll-orientation="vertical" className="FocusDropdownSheet__scroll">
              <view className="FocusDropdownSheet__list">
                {CATEGORIES.map((cat) => {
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
                        <text className="FocusDropdown__text">{cat.label}</text>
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
