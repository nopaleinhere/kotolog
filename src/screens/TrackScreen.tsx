import { useEffect, useRef, useState } from '@lynx-js/react';

import { ProgressBar } from '../components/ProgressBar';
import {
  ACTIVITY_PRESETS,
  CATEGORIES,
  CATEGORY_MAP,
  COMPREHENSION_LEVELS,
  COUNTDOWN_INCREMENT_OPTIONS,
  COUNTDOWN_PRESETS,
  MEDIA_MAP,
  MEDIA_TYPES,
  QUICK_DURATION_PRESETS,
} from '../constants/immersion';
import { formatDuration, formatTimer } from '../services/analytics';
import type { KotoLogStore } from '../state/useKotoLogStore';

interface TrackScreenProps {
  store: KotoLogStore;
  initialMode?: 'timer' | 'quick';
  onEnterFocusMode?: () => void;
}

type TrackMode = 'timer' | 'quick';
type ToastTone = 'success' | 'error';

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

export function TrackScreen({ store, initialMode = 'timer', onEnterFocusMode }: TrackScreenProps) {
  const [mode, setMode] = useState<TrackMode>(initialMode);
  const [quickMinutes, setQuickMinutes] = useState<number>(30);
  const [activityDropdownOpen, setActivityDropdownOpen] = useState(false);
  const [metaPickerOpen, setMetaPickerOpen] = useState<'category' | 'media' | null>(null);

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

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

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

  const handleTitleInput = (val: string) => {
    localTitleRef.current = val;
    store.setSessionTitle(val);
  };

  const handleNotesInput = (val: string) => {
    localNotesRef.current = val;
    store.setSessionNotes(val);
  };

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

  const isCountdown = store.timerMode === 'countdown';
  const isTimerIdle = !store.isTimerRunning && store.timerSeconds === 0;
  const countdownTargetMinutes = Math.max(1, Math.round(store.countdownTargetSeconds / 60));
  const countdownProgress =
    store.countdownTargetSeconds > 0
      ? Math.min(100, Math.round((store.timerSeconds / store.countdownTargetSeconds) * 100))
      : 0;

  const timerStatusLabel = store.countdownCompleted
    ? 'Waktu habis • Siap disimpan'
    : store.isTimerRunning
      ? isCountdown
        ? 'Hitung mundur berjalan'
        : 'Timer sedang berjalan'
      : store.timerSeconds > 0
        ? 'Timer dijeda'
        : 'Siap mencatat';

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
                <text className="CardLabel TimerCard__status">{timerStatusLabel}</text>
                {onEnterFocusMode && (
                  <view className="FocusTriggerBtn" bindtap={onEnterFocusMode}>
                    <text className="FocusTriggerBtn__text">Mode Fokus</text>
                  </view>
                )}
              </view>

              <view className="SoftSegment TimerModeSegment">
                <view
                  data-testid="timer-mode-stopwatch"
                  className={
                    !isCountdown
                      ? 'SoftSegment__item SoftSegment__item--active'
                      : 'SoftSegment__item'
                  }
                  bindtap={() => store.setTimerMode('stopwatch')}
                >
                  <text
                    className={
                      !isCountdown
                        ? 'SoftSegment__text SoftSegment__text--active'
                        : 'SoftSegment__text'
                    }
                  >
                    Stopwatch
                  </text>
                </view>
                <view
                  data-testid="timer-mode-countdown"
                  className={
                    isCountdown
                      ? 'SoftSegment__item SoftSegment__item--active'
                      : 'SoftSegment__item'
                  }
                  bindtap={() => store.setTimerMode('countdown')}
                >
                  <text
                    className={
                      isCountdown
                        ? 'SoftSegment__text SoftSegment__text--active'
                        : 'SoftSegment__text'
                    }
                  >
                    Hitung Mundur
                  </text>
                </view>
              </view>

              {/* Title langsung berukuran besar tanpa garis bawah di atas timer */}
              <input
                key={`timer-title-${titleSyncKey}`}
                data-testid="session-title-input"
                className="InlineTitleInput"
                default-value={store.sessionTitle}
                placeholder="Judul Materi..."
                maxlength={80}
                bindinput={(e) => handleTitleInput(e.detail.value)}
              />

              <text className="TimerDisplay">
                {formatTimer(isCountdown ? store.countdownRemainingSeconds : store.timerSeconds)}
              </text>

              {isCountdown && (
                <view className="CountdownBlock">
                  {!isTimerIdle && (
                    <>
                      <ProgressBar
                        percentage={countdownProgress}
                        color={store.countdownCompleted ? '#34D399' : '#38BDF8'}
                      />
                      <view className="RowBetween">
                        <text className="MutedText">
                          {`Berjalan: ${formatDuration(Math.floor(store.timerSeconds / 60))}`}
                        </text>
                        <text className="AccentText">
                          {`Durasi: ${formatDuration(countdownTargetMinutes)}`}
                        </text>
                      </view>
                    </>
                  )}

                  {isTimerIdle ? (
                    <view className="CountdownSetup">
                      <view className="CountdownStepperRow">
                        <view
                          data-testid="countdown-minus-5"
                          className="StepButton StepButton--compact"
                          bindtap={() => store.setCountdownMinutes(countdownTargetMinutes - 5)}
                        >
                          <text className="StepButton__text">-5m</text>
                        </view>
                        <view
                          data-testid="countdown-minus-1"
                          className="StepButton StepButton--compact"
                          bindtap={() => store.setCountdownMinutes(countdownTargetMinutes - 1)}
                        >
                          <text className="StepButton__text">-1m</text>
                        </view>
                        <view className="CountdownStepperDivider" />
                        <view
                          data-testid="countdown-plus-1"
                          className="StepButton StepButton--compact"
                          bindtap={() => store.setCountdownMinutes(countdownTargetMinutes + 1)}
                        >
                          <text className="StepButton__text">+1m</text>
                        </view>
                        <view
                          data-testid="countdown-plus-5"
                          className="StepButton StepButton--compact"
                          bindtap={() => store.setCountdownMinutes(countdownTargetMinutes + 5)}
                        >
                          <text className="StepButton__text">+5m</text>
                        </view>
                      </view>

                      <view className="ChipGrid CountdownPresetRow">
                        {COUNTDOWN_PRESETS.map((preset) => {
                          const selected = countdownTargetMinutes === preset;
                          return (
                            <view
                              key={preset}
                              className={selected ? 'Chip Chip--active' : 'Chip'}
                              bindtap={() => store.setCountdownMinutes(preset)}
                            >
                              <text
                                className={selected ? 'Chip__text Chip__text--active' : 'Chip__text'}
                              >
                                {`${preset}m`}
                              </text>
                            </view>
                          );
                        })}
                      </view>
                    </view>
                  ) : (
                    <view className="CountdownIncrementBar">
                      <text className="MutedText">Tambah waktu:</text>
                      <view className="CountdownIncrementChips">
                        <view
                          data-testid="countdown-inc-1"
                          className="IncrementPill"
                          bindtap={() => {
                            store.incrementCountdownMinutes(1);
                            showToast('+1 menit ditambahkan', 'success');
                          }}
                        >
                          <text className="IncrementPill__text">+1m</text>
                        </view>
                        {COUNTDOWN_INCREMENT_OPTIONS.map((inc) => (
                          <view
                            key={inc}
                            data-testid={`countdown-inc-${inc}`}
                            className="IncrementPill"
                            bindtap={() => {
                              store.incrementCountdownMinutes(inc);
                              showToast(`+${inc} menit ditambahkan`, 'success');
                            }}
                          >
                            <text className="IncrementPill__text">{`+${inc}m`}</text>
                          </view>
                        ))}
                      </view>
                    </view>
                  )}
                </view>
              )}

              {/* Grouped Session Details Box */}
              <view className="SessionMetaBox">
                <view
                  data-testid="activity-dropdown-trigger"
                  className="InlineDropdownRow"
                  bindtap={() => setActivityDropdownOpen(true)}
                >
                  <text className="InlineDropdownRow__label">Aktivitas</text>
                  <view className="InlineDropdownRow__right">
                    <text
                      className={
                        store.sessionActivity
                          ? 'InlineDropdownRow__value InlineDropdownRow__value--selected'
                          : 'InlineDropdownRow__value'
                      }
                    >
                      {store.sessionActivity || 'Pilih aktivitas'}
                    </text>
                    <text className="InlineDropdownRow__chevron">▾</text>
                  </view>
                </view>

                <textarea
                  key={`timer-notes-${notesSyncKey}`}
                  data-testid="session-notes-input"
                  className="InlineNoteArea"
                  default-value={store.sessionNotes}
                  placeholder="Tulis catatan pemahaman, kosakata baru, atau kesan sesi..."
                  maxlength={320}
                  maxlines={4}
                  bindinput={(e) => handleNotesInput(e.detail.value)}
                />

                <view className="ComprehensionBlock">
                  <view className="RowBetween">
                    <text className="CardLabel">Pemahaman Sesi (Opsional)</text>
                    <text className="ComprehensionMetaText">
                      {store.sessionComprehension
                        ? `${store.sessionComprehension * 20}%`
                        : 'Belum dipilih'}
                    </text>
                  </view>
                  <view className="ComprehensionRow">
                    {COMPREHENSION_LEVELS.map((lvl) => {
                      const selected = store.sessionComprehension === lvl.score;
                      return (
                        <view
                          key={lvl.score}
                          data-testid={`comprehension-level-${lvl.score}`}
                          className={selected ? 'ComprehensionPill ComprehensionPill--active' : 'ComprehensionPill'}
                          style={
                            selected
                              ? {
                                  borderColor: lvl.color,
                                  backgroundColor: `${lvl.color}2A`,
                                }
                              : undefined
                          }
                          bindtap={() =>
                            store.setSessionComprehension(selected ? null : lvl.score)
                          }
                        >
                          <text
                            className="ComprehensionPill__text"
                            style={selected ? { color: lvl.color } : undefined}
                          >
                            {`${lvl.percent}%`}
                          </text>
                        </view>
                      );
                    })}
                  </view>
                </view>
              </view>

              {isTimerIdle ? (
                <view className="PrimaryButton" bindtap={store.toggleTimer}>
                  <text className="PrimaryButton__text">Mulai</text>
                </view>
              ) : (
                <>
                  <view className="ButtonRow">
                    <view className="PrimaryButton ButtonFlex" bindtap={store.toggleTimer}>
                      <text className="PrimaryButton__text">
                        {store.isTimerRunning
                          ? 'Jeda'
                          : store.countdownCompleted
                            ? 'Ulangi'
                            : 'Lanjutkan'}
                      </text>
                    </view>
                    <view className="SecondaryButton TimerResetBtn" bindtap={store.resetTimer}>
                      <text className="SecondaryButton__text">Reset</text>
                    </view>
                  </view>
                  <view className="SpacerMd" />
                  <view className="SuccessButton" bindtap={handleSaveTimer}>
                    <text className="SuccessButton__text">Simpan Sesi</text>
                  </view>
                </>
              )}
            </view>
          ) : (
            <view className="Card TimerCard">
              <view className="RowBetween TimerCard__header">
                <text className="CardLabel TimerCard__status">Catat Durasi Manual</text>
              </view>

              {/* Title langsung berukuran besar tanpa garis bawah di atas durasi */}
              <input
                key={`quick-title-${titleSyncKey}`}
                data-testid="session-title-input"
                className="InlineTitleInput"
                default-value={store.sessionTitle}
                placeholder="Judul Materi..."
                maxlength={80}
                bindinput={(e) => handleTitleInput(e.detail.value)}
              />

              {/* Quick Log Duration Hero */}
              <view className="QuickDurationHero">
                <view className="QuickDurationRow">
                  <view className="StepButton" bindtap={() => adjustQuickMinutes(-5)}>
                    <text className="StepButton__text">-5m</text>
                  </view>
                  <text className="QuickDurationValue">{formatDuration(quickMinutes)}</text>
                  <view className="StepButton" bindtap={() => adjustQuickMinutes(5)}>
                    <text className="StepButton__text">+5m</text>
                  </view>
                </view>

                <view className="QuickPresetRow">
                  {QUICK_DURATION_PRESETS.map((preset) => {
                    const selected = quickMinutes === preset;
                    return (
                      <view
                        key={preset}
                        className={selected ? 'QuickPresetPill QuickPresetPill--active' : 'QuickPresetPill'}
                        bindtap={() => {
                          setQuickMinutes(preset);
                          dismissToast();
                        }}
                      >
                        <text className={selected ? 'QuickPresetPill__text QuickPresetPill__text--active' : 'QuickPresetPill__text'}>
                          {formatDuration(preset)}
                        </text>
                      </view>
                    );
                  })}
                </view>
              </view>

              {/* Grouped Session Details Box */}
              <view className="SessionMetaBox">
                <view
                  data-testid="activity-dropdown-trigger"
                  className="InlineDropdownRow"
                  bindtap={() => setActivityDropdownOpen(true)}
                >
                  <text className="InlineDropdownRow__label">Aktivitas</text>
                  <view className="InlineDropdownRow__right">
                    <text
                      className={
                        store.sessionActivity
                          ? 'InlineDropdownRow__value InlineDropdownRow__value--selected'
                          : 'InlineDropdownRow__value'
                      }
                    >
                      {store.sessionActivity || 'Pilih aktivitas'}
                    </text>
                    <text className="InlineDropdownRow__chevron">▾</text>
                  </view>
                </view>

                <textarea
                  key={`quick-notes-${notesSyncKey}`}
                  data-testid="session-notes-input"
                  className="InlineNoteArea"
                  default-value={store.sessionNotes}
                  placeholder="Tulis catatan pemahaman, kosakata baru, atau kesan sesi..."
                  maxlength={320}
                  maxlines={4}
                  bindinput={(e) => handleNotesInput(e.detail.value)}
                />

                <view className="ComprehensionBlock">
                  <view className="RowBetween">
                    <text className="CardLabel">Pemahaman Sesi (Opsional)</text>
                    <text className="ComprehensionMetaText">
                      {store.sessionComprehension
                        ? `${store.sessionComprehension * 20}%`
                        : 'Belum dipilih'}
                    </text>
                  </view>
                  <view className="ComprehensionRow">
                    {COMPREHENSION_LEVELS.map((lvl) => {
                      const selected = store.sessionComprehension === lvl.score;
                      return (
                        <view
                          key={lvl.score}
                          data-testid={`comprehension-level-${lvl.score}`}
                          className={selected ? 'ComprehensionPill ComprehensionPill--active' : 'ComprehensionPill'}
                          style={
                            selected
                              ? {
                                  borderColor: lvl.color,
                                  backgroundColor: `${lvl.color}2A`,
                                }
                              : undefined
                          }
                          bindtap={() =>
                            store.setSessionComprehension(selected ? null : lvl.score)
                          }
                        >
                          <text
                            className="ComprehensionPill__text"
                            style={selected ? { color: lvl.color } : undefined}
                          >
                            {`${lvl.percent}%`}
                          </text>
                        </view>
                      );
                    })}
                  </view>
                </view>
              </view>

              <view className="PrimaryButton" bindtap={handleQuickLog}>
                <text className="PrimaryButton__text">Catat Imersi</text>
              </view>
            </view>
          )}

          {/* Klasifikasi Sesi (Bottom-Sheet Picker skalabel untuk banyak kategori & media) */}
          <view className="Card TrackPickerCard">
            <text className="CardLabel TrackPickerCard__title">Klasifikasi Sesi</text>
            <view
              data-testid="track-picker-category"
              className="TrackPickerRow"
              bindtap={() => setMetaPickerOpen('category')}
            >
              <text className="TrackPickerRow__label">Kategori Refold</text>
              <view className="TrackPickerRow__right">
                <view
                  className="Badge__dot"
                  style={{ backgroundColor: CATEGORY_MAP[store.selectedCategory]?.color ?? '#38BDF8' }}
                />
                <text className="TrackPickerRow__value">
                  {CATEGORY_MAP[store.selectedCategory]?.label ?? store.selectedCategory}
                </text>
                <text className="TrackPickerRow__chevron">▾</text>
              </view>
            </view>

            <view className="TrackPickerDivider" />

            <view
              data-testid="track-picker-media"
              className="TrackPickerRow"
              bindtap={() => setMetaPickerOpen('media')}
            >
              <text className="TrackPickerRow__label">Jenis Media</text>
              <view className="TrackPickerRow__right">
                <text className="TrackPickerRow__value">
                  {MEDIA_MAP[store.selectedMedia]?.label ?? store.selectedMedia}
                </text>
                <text className="TrackPickerRow__chevron">▾</text>
              </view>
            </view>
          </view>
        </view>
      </scroll-view>

      {metaPickerOpen && (
        <view
          className="ModalBackdrop ModalBackdrop--sheet"
          bindtap={() => setMetaPickerOpen(null)}
        >
          <view className="TrackPickerSheet ModalSheet--enter" catchtap={() => {}}>
            <view className="BottomSheetHandle" />
            <view className="RowBetween TrackPickerSheet__header">
              <text className="SectionTitle">
                {metaPickerOpen === 'category' ? 'Pilih Kategori Refold' : 'Pilih Jenis Media'}
              </text>
              <view className="FilterCloseIconBtn" bindtap={() => setMetaPickerOpen(null)}>
                <text className="FilterCloseIconBtn__text">✕</text>
              </view>
            </view>
            <scroll-view scroll-orientation="vertical" className="TrackPickerSheet__scroll">
              <view className="PickerDialog__list">
                {metaPickerOpen === 'category'
                  ? CATEGORIES.map((cat) => {
                      const selected = store.selectedCategory === cat.id;
                      return (
                        <view
                          key={cat.id}
                          className={selected ? 'PickerOption PickerOption--active' : 'PickerOption'}
                          style={
                            selected
                              ? { borderColor: cat.color, backgroundColor: cat.softBg }
                              : undefined
                          }
                          bindtap={() => {
                            store.setSelectedCategory(cat.id);
                            setMetaPickerOpen(null);
                          }}
                        >
                          <view className="TrackPickerOptionLeft">
                            <view className="Badge__dot" style={{ backgroundColor: cat.color }} />
                            <text
                              className={
                                selected ? 'PickerOption__text PickerOption__text--active' : 'PickerOption__text'
                              }
                              style={selected ? { color: cat.color } : undefined}
                            >
                              {cat.label}
                            </text>
                          </view>
                          {selected && (
                            <text className="PickerOption__check" style={{ color: cat.color }}>
                              ✓
                            </text>
                          )}
                        </view>
                      );
                    })
                  : MEDIA_TYPES.map((media) => {
                      const selected = store.selectedMedia === media.id;
                      return (
                        <view
                          key={media.id}
                          className={selected ? 'PickerOption PickerOption--active' : 'PickerOption'}
                          bindtap={() => {
                            store.setSelectedMedia(media.id);
                            setMetaPickerOpen(null);
                          }}
                        >
                          <text
                            className={
                              selected ? 'PickerOption__text PickerOption__text--active' : 'PickerOption__text'
                            }
                          >
                            {media.label}
                          </text>
                          {selected && <text className="PickerOption__check">✓</text>}
                        </view>
                      );
                    })}
              </view>
            </scroll-view>
          </view>
        </view>
      )}

      {activityDropdownOpen && (
        <view
          className="ModalBackdrop ModalBackdrop--center ModalBackdrop--enter"
          bindtap={() => setActivityDropdownOpen(false)}
        >
          <view className="PickerDialog ConfirmDialog--enter" catchtap={() => {}}>
            <view className="RowBetween">
              <text className="SectionTitle">Pilih Aktivitas</text>
              <view className="ModalCloseBtn" bindtap={() => setActivityDropdownOpen(false)}>
                <text className="ModalCloseBtn__text">Tutup</text>
              </view>
            </view>
            <scroll-view scroll-orientation="vertical" className="PickerDialog__scroll">
              <view className="PickerDialog__list">
                <view
                  data-testid="activity-option-none"
                  className={
                    store.sessionActivity === ''
                      ? 'PickerOption PickerOption--active'
                      : 'PickerOption'
                  }
                  bindtap={() => {
                    store.setSessionActivity('');
                    setActivityDropdownOpen(false);
                  }}
                >
                  <text
                    className={
                      store.sessionActivity === ''
                        ? 'PickerOption__text PickerOption__text--active'
                        : 'PickerOption__text'
                    }
                  >
                    Tanpa aktivitas khusus
                  </text>
                  {store.sessionActivity === '' && <text className="PickerOption__check">✓</text>}
                </view>

                {ACTIVITY_PRESETS.map((preset) => {
                  const selected = store.sessionActivity === preset;
                  return (
                    <view
                      key={preset}
                      data-testid={`activity-option-${preset}`}
                      className={selected ? 'PickerOption PickerOption--active' : 'PickerOption'}
                      bindtap={() => {
                        store.setSessionActivity(preset);
                        setActivityDropdownOpen(false);
                      }}
                    >
                      <text
                        className={
                          selected
                            ? 'PickerOption__text PickerOption__text--active'
                            : 'PickerOption__text'
                        }
                      >
                        {preset}
                      </text>
                      {selected && <text className="PickerOption__check">✓</text>}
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
    </view>
  );
}
