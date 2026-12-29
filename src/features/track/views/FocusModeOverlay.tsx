import { useEffect, useRef, useState } from '@lynx-js/react';

import { COUNTDOWN_INCREMENT_OPTIONS } from '../../../shared/constants/immersion';
import { resolveCategoryMeta, resolveMediaMeta } from '../../catalogs/logic/catalogManager';
import {
  type AmbientSoundType,
  hideSystemKeyboard,
  playSystemTimerSound,
  setSystemAmbientSound,
  setSystemFocusDnd,
  stopSystemAmbientSound,
} from '../../../shared/hooks/useAndroidBackHandler';
import { formatTimer } from '../../../shared/services/analytics';
import { useTimerStore } from '../../../state/timerStore';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import { Icon } from '../../../shared/components/Icon';
import {
  clampPomodoroBreakMinutes,
  clampPomodoroFocusMinutes,
  DEFAULT_POMODORO_CONFIG,
  getNextPomodoroState,
  POMODORO_PRESETS,
  type PomodoroConfig,
  type PomodoroPhase,
} from '../logic/pomodoro';
import { formatString, STRINGS } from '../../../shared/locales';

const AMBIENT_OPTIONS: readonly { id: AmbientSoundType; label: string; sub: string }[] = [
  { id: 'off', ...STRINGS.track.focus.ambient.off },
  { id: 'claude_fm', ...STRINGS.track.focus.ambient.claudeFm },
  { id: 'lofi', ...STRINGS.track.focus.ambient.lofi },
  { id: 'rain', ...STRINGS.track.focus.ambient.rain },
  { id: 'cafe', ...STRINGS.track.focus.ambient.cafe },
  { id: 'brown', ...STRINGS.track.focus.ambient.brown },
];

const LOCAL_AMBIENT_CARDS: readonly { id: AmbientSoundType; label: string; sub: string }[] = [
  { id: 'lofi', ...STRINGS.track.focus.ambient.lofi },
  { id: 'rain', ...STRINGS.track.focus.ambient.rain },
  { id: 'cafe', ...STRINGS.track.focus.ambient.cafe },
  { id: 'brown', ...STRINGS.track.focus.ambient.brown },
];

const POMODORO_PRESET_SUB: Record<string, string> = {
  classic: STRINGS.track.focus.pomodoroPresetSub.classic,
  deep: STRINGS.track.focus.pomodoroPresetSub.deep,
  immersion: STRINGS.track.focus.pomodoroPresetSub.immersion,
};

const VOLUME_OPTIONS: readonly number[] = [0.25, 0.5, 0.75, 1];

interface FocusModeOverlayProps {
  visible: boolean;
  store: KotoLogStore;
  isOnline?: boolean;
  onExit: () => void;
}

type ToastTone = 'success' | 'error';

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

export function FocusModeOverlay({
  visible,
  store: parentStore,
  isOnline = true,
  onExit,
}: FocusModeOverlayProps) {
  const liveTimer = useTimerStore((s) => s);
  const store: KotoLogStore = {
    ...parentStore,
    selectedCategory: liveTimer.selectedCategory,
    selectedMedia: liveTimer.selectedMedia,
    sessionTitle: liveTimer.sessionTitle,
    sessionActivity: liveTimer.sessionActivity,
    sessionNotes: liveTimer.sessionNotes,
    sessionComprehension: liveTimer.sessionComprehension,
    timerMode: liveTimer.timerMode,
    timerSeconds: liveTimer.timerSeconds,
    countdownTargetSeconds: liveTimer.countdownTargetSeconds,
    countdownRemainingSeconds: liveTimer.countdownRemainingSeconds,
    countdownCompleted: liveTimer.countdownCompleted,
    isTimerRunning: liveTimer.isTimerRunning,
  };
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [activeToolPanel, setActiveToolPanel] = useState<'none' | 'pomodoro' | 'ambient'>('none');
  const [pomodoro, setPomodoro] = useState<PomodoroConfig>(DEFAULT_POMODORO_CONFIG);
  const [pomodoroPhase, setPomodoroPhase] = useState<PomodoroPhase>('focus');
  const [pomodoroCycle, setPomodoroCycle] = useState(1);
  const [pomodoroRemaining, setPomodoroRemaining] = useState(
    DEFAULT_POMODORO_CONFIG.focusMinutes * 60,
  );
  const [ambientSound, setAmbientSound] = useState<AmbientSoundType>('off');
  const [ambientVolume, setAmbientVolume] = useState(0.5);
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
    if (visible) {
      hideSystemKeyboard();
    } else {
      setCategoryDropdownOpen(false);
      setActiveToolPanel('none');
      stopSystemAmbientSound();
      setAmbientSound('off');
      clearDimTimer();
      setIsDimmed(false);
      dismissToast();
    }
  }, [visible]);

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
    if (!visible || !pomodoro.enabled || !store.isTimerRunning) return;
    const id = setInterval(() => {
      setPomodoroRemaining((prev) => {
        if (prev > 1) return prev - 1;
        const next = getNextPomodoroState(pomodoroPhase, pomodoroCycle, pomodoro);
        setPomodoroPhase(next.phase);
        setPomodoroCycle(next.cycle);
        if (store.settings.timerSoundEnabled) {
          playSystemTimerSound('complete');
        }
        showToast(
          next.phase === 'break'
            ? formatString(STRINGS.track.focus.pomodoroToastBreak, {
                minutes: pomodoro.breakMinutes,
              })
            : formatString(STRINGS.track.focus.pomodoroToastFocus, {
                cycle: next.cycle,
              }),
          'success',
        );
        return next.remainingSeconds;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [
    visible,
    pomodoro,
    pomodoroPhase,
    pomodoroCycle,
    store.isTimerRunning,
    store.settings.timerSoundEnabled,
  ]);

  useEffect(() => {
    return () => {
      stopSystemAmbientSound();
      clearToastTimers();
      clearDimTimer();
    };
  }, []);

  if (!visible) {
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
    onExit();
  };

  const handleToggleTimer = () => {
    hideSystemKeyboard();
    store.toggleTimer();
  };

  const handleSave = () => {
    hideSystemKeyboard();
    const saved = store.saveTimerSession();
    if (saved) {
      showToast(STRINGS.track.toast.timerSaved, 'success');
    } else {
      showToast(STRINGS.track.toast.startTimerFirst, 'error');
    }
  };

  const category = resolveCategoryMeta(store.selectedCategory, store.refoldCategories);
  const mediaLabel = resolveMediaMeta(store.selectedMedia, store.mediaTypes).label;

  const overlayClass = [
    'SubScreen',
    'FocusOverlay',
    isDimmed ? 'FocusOverlay--dimmed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const dimClass = isDimmed ? 'FocusDimTarget FocusDimTarget--dimmed' : 'FocusDimTarget';

  return (
    <view className={overlayClass}>
      <view className={`FocusTopBar ${dimClass}`}>
        <view
          data-testid={pomodoro.enabled ? 'pomodoro-phase-badge' : undefined}
          className={
            pomodoro.enabled && pomodoroPhase === 'break'
              ? 'FocusStatusChip FocusStatusChip--break'
              : 'FocusStatusChip'
          }
        >
          <view
            className={
              pomodoro.enabled && pomodoroPhase === 'break'
                ? 'FocusStatusDot FocusStatusDot--break'
                : store.isTimerRunning
                  ? 'FocusStatusDot FocusStatusDot--running'
                  : 'FocusStatusDot'
            }
          />
          <text
            className={
              pomodoro.enabled && pomodoroPhase === 'break'
                ? 'FocusStatusChip__text FocusStatusChip__text--break'
                : 'FocusStatusChip__text'
            }
          >
            {pomodoro.enabled
              ? pomodoroPhase === 'break'
                ? formatString(STRINGS.track.focus.headerBreakCycle, { cycle: pomodoroCycle })
                : formatString(STRINGS.track.focus.headerFocusCycle, { cycle: pomodoroCycle })
              : isCountdown
                ? STRINGS.track.focus.headerCountdown
                : STRINGS.track.focus.headerFocus}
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
          {formatTimer(
            pomodoro.enabled
              ? pomodoroRemaining
              : isCountdown
                ? store.countdownRemainingSeconds
                : store.timerSeconds,
          )}
        </text>

        <text className={`FocusHint ${dimClass}`}>
          {store.countdownCompleted
            ? STRINGS.track.focus.hintCompleted
            : store.isTimerRunning
              ? STRINGS.track.focus.hintRunning
              : store.timerSeconds > 0
                ? STRINGS.track.focus.hintPaused
                : STRINGS.track.focus.hintIdle}
        </text>

        {isCountdown && !pomodoro.enabled && (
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

        {/* Pomodoro & Ambient Soundscape Tool Strip (KTL-032) */}
        <view className={`FocusToolStrip ${dimClass}`}>
          <view
            data-testid="focus-pomodoro-toggle"
            className={
              activeToolPanel === 'pomodoro' || pomodoro.enabled
                ? 'FocusToolChip FocusToolChip--active'
                : 'FocusToolChip'
            }
            bindtap={() => {
              setActiveToolPanel((prev) => (prev === 'pomodoro' ? 'none' : 'pomodoro'));
              if (store.isTimerRunning) scheduleDim(8000);
            }}
          >
            <text
              className={
                activeToolPanel === 'pomodoro' || pomodoro.enabled
                  ? 'FocusToolChip__text FocusToolChip__text--active'
                  : 'FocusToolChip__text'
              }
            >
              {pomodoro.enabled
                ? formatString(STRINGS.track.focus.chipPomodoroActive, {
                    focus: pomodoro.focusMinutes,
                    break: pomodoro.breakMinutes,
                  })
                : STRINGS.track.focus.chipPomodoro}
            </text>
          </view>

          <view
            data-testid="focus-ambient-toggle"
            className={
              activeToolPanel === 'ambient' || ambientSound !== 'off'
                ? 'FocusToolChip FocusToolChip--active'
                : 'FocusToolChip'
            }
            bindtap={() => {
              setActiveToolPanel((prev) => (prev === 'ambient' ? 'none' : 'ambient'));
              if (store.isTimerRunning) scheduleDim(8000);
            }}
          >
            <text
              className={
                activeToolPanel === 'ambient' || ambientSound !== 'off'
                  ? 'FocusToolChip__text FocusToolChip__text--active'
                  : 'FocusToolChip__text'
              }
            >
              {ambientSound === 'off'
                ? STRINGS.track.focus.chipAmbientOff
                : formatString(STRINGS.track.focus.chipAmbientActive, {
                    label: AMBIENT_OPTIONS.find((o) => o.id === ambientSound)?.label ?? ambientSound,
                  })}
            </text>
          </view>
        </view>

        {activeToolPanel === 'pomodoro' && (
          <view className={`FocusToolPanel ${dimClass}`} data-testid="focus-pomodoro-panel">
            <view className="RowBetween">
              <text className="FocusToolPanel__title">{STRINGS.track.ui.pomodoroImmersion}</text>
              <view
                data-testid="pomodoro-enable-btn"
                className={
                  pomodoro.enabled ? 'FocusMiniToggle FocusMiniToggle--on' : 'FocusMiniToggle'
                }
                bindtap={() => {
                  const nextEnabled = !pomodoro.enabled;
                  setPomodoro((prev) => ({ ...prev, enabled: nextEnabled }));
                  setPomodoroPhase('focus');
                  setPomodoroCycle(1);
                  setPomodoroRemaining(pomodoro.focusMinutes * 60);
                }}
              >
                <text className="FocusMiniToggle__text">
                  {pomodoro.enabled ? STRINGS.track.focus.enabled : STRINGS.track.focus.disabled}
                </text>
              </view>
            </view>

            <view className="FocusPresetRow">
              {POMODORO_PRESETS.map((preset) => {
                const active =
                  pomodoro.focusMinutes === preset.focusMinutes &&
                  pomodoro.breakMinutes === preset.breakMinutes;
                return (
                  <view
                    key={preset.id}
                    className={
                      active ? 'FocusPresetChip FocusPresetChip--active' : 'FocusPresetChip'
                    }
                    bindtap={() => {
                      setPomodoro((prev) => ({
                        ...prev,
                        enabled: true,
                        focusMinutes: preset.focusMinutes,
                        breakMinutes: preset.breakMinutes,
                      }));
                      setPomodoroPhase('focus');
                      setPomodoroCycle(1);
                      setPomodoroRemaining(preset.focusMinutes * 60);
                    }}
                  >
                    <text
                      className={
                        active
                          ? 'FocusPresetChip__text FocusPresetChip__text--active'
                          : 'FocusPresetChip__text'
                      }
                    >
                      {preset.label}
                    </text>
                    <text className="FocusPresetChip__sub">
                      {POMODORO_PRESET_SUB[preset.id] ?? STRINGS.track.focus.pomodoroPresetSub.custom}
                    </text>
                  </view>
                );
              })}
            </view>

            <view className="FocusAdjustRow">
              <view className="FocusStepperCard">
                <text className="FocusStepperCard__label">{STRINGS.track.ui.durasiFokus}</text>
                <view className="FocusStepperCard__row">
                  <view
                    className="FocusStepBtn"
                    bindtap={() => {
                      const next = clampPomodoroFocusMinutes(pomodoro.focusMinutes - 5);
                      setPomodoro((prev) => ({ ...prev, focusMinutes: next }));
                      if (pomodoroPhase === 'focus') setPomodoroRemaining(next * 60);
                    }}
                  >
                    <text className="FocusStepBtn__text">-</text>
                  </view>
                  <text className="FocusStepperCard__value">{`${pomodoro.focusMinutes}m`}</text>
                  <view
                    className="FocusStepBtn"
                    bindtap={() => {
                      const next = clampPomodoroFocusMinutes(pomodoro.focusMinutes + 5);
                      setPomodoro((prev) => ({ ...prev, focusMinutes: next }));
                      if (pomodoroPhase === 'focus') setPomodoroRemaining(next * 60);
                    }}
                  >
                    <text className="FocusStepBtn__text">+</text>
                  </view>
                </view>
              </view>

              <view className="FocusStepperCard">
                <text className="FocusStepperCard__label">{STRINGS.track.ui.istirahat}</text>
                <view className="FocusStepperCard__row">
                  <view
                    className="FocusStepBtn"
                    bindtap={() => {
                      const next = clampPomodoroBreakMinutes(pomodoro.breakMinutes - 1);
                      setPomodoro((prev) => ({ ...prev, breakMinutes: next }));
                      if (pomodoroPhase === 'break') setPomodoroRemaining(next * 60);
                    }}
                  >
                    <text className="FocusStepBtn__text">-</text>
                  </view>
                  <text className="FocusStepperCard__value">{`${pomodoro.breakMinutes}m`}</text>
                  <view
                    className="FocusStepBtn"
                    bindtap={() => {
                      const next = clampPomodoroBreakMinutes(pomodoro.breakMinutes + 1);
                      setPomodoro((prev) => ({ ...prev, breakMinutes: next }));
                      if (pomodoroPhase === 'break') setPomodoroRemaining(next * 60);
                    }}
                  >
                    <text className="FocusStepBtn__text">+</text>
                  </view>
                </view>
              </view>
            </view>

            {pomodoro.enabled && pomodoroPhase === 'break' && (
              <view
                className="FocusSkipBreakBtn"
                bindtap={() => {
                  const next = getNextPomodoroState('break', pomodoroCycle, pomodoro);
                  setPomodoroPhase(next.phase);
                  setPomodoroCycle(next.cycle);
                  setPomodoroRemaining(next.remainingSeconds);
                }}
              >
                <text className="FocusSkipBreakBtn__text">{STRINGS.track.ui.lewatiIstirahatMulaiFokus}</text>
              </view>
            )}
          </view>
        )}

        {activeToolPanel === 'ambient' && (
          <view className={`FocusToolPanel FocusAmbientPanel ${dimClass}`} data-testid="focus-ambient-panel">
            <view className="RowBetween">
              <view className="FocusAmbientHeader__titles">
                <text className="FocusToolPanel__title">{STRINGS.track.ui.suaraLatarFokus}</text>
                <text className="FocusAmbientHeader__sub">
                  {ambientSound === 'claude_fm'
                    ? isOnline
                      ? STRINGS.track.focus.ambientSubClaudeOnline
                      : STRINGS.track.focus.ambientSubClaudeOffline
                    : ambientSound === 'off'
                      ? STRINGS.track.focus.ambientSubOff
                      : `${AMBIENT_OPTIONS.find((o) => o.id === ambientSound)?.label ?? ambientSound} • ${AMBIENT_OPTIONS.find((o) => o.id === ambientSound)?.sub ?? ''}`}
                </text>
              </view>
              {ambientSound !== 'off' && (
                <view
                  data-testid="ambient-option-off"
                  className="FocusAmbientOffBtn"
                  bindtap={() => {
                    setAmbientSound('off');
                    stopSystemAmbientSound();
                  }}
                >
                  <text className="FocusAmbientOffBtn__text">{STRINGS.track.ui.matikan}</text>
                </view>
              )}
            </view>

            {/* Featured Claude FM Radio Card */}
            <view
              data-testid="ambient-option-claude_fm"
              className={
                ambientSound === 'claude_fm'
                  ? 'FocusRadioCard FocusRadioCard--active'
                  : 'FocusRadioCard'
              }
              bindtap={() => {
                setAmbientSound('claude_fm');
                setSystemAmbientSound('claude_fm', ambientVolume);
                if (!isOnline) {
                  showToast(STRINGS.track.toast.offlineFallbackLofi, 'success');
                }
              }}
            >
              <view className="FocusRadioCard__left">
                <text className="FocusRadioCard__title">{STRINGS.track.ui.claudeFm}</text>
                <text className="FocusRadioCard__sub">
                  {isOnline
                    ? STRINGS.track.focus.radioSubOnline
                    : STRINGS.track.focus.radioSubOffline}
                </text>
              </view>
              <view
                className={
                  isOnline ? 'FocusRadioBadge FocusRadioBadge--live' : 'FocusRadioBadge'
                }
              >
                {isOnline && <view className="FocusRadioBadge__dot" />}
                <text
                  className={
                    isOnline
                      ? 'FocusRadioBadge__text FocusRadioBadge__text--live'
                      : 'FocusRadioBadge__text'
                  }
                >
                  {isOnline ? STRINGS.track.focus.badgeLive : STRINGS.track.focus.badgeOffline}
                </text>
              </view>
            </view>

            {/* 2x2 Grid of Offline Ambient Soundscapes */}
            <view className="FocusAmbientGrid">
              {LOCAL_AMBIENT_CARDS.map((opt) => {
                const active = ambientSound === opt.id;
                return (
                  <view
                    key={opt.id}
                    data-testid={`ambient-option-${opt.id}`}
                    className={
                      active ? 'FocusAmbientTile FocusAmbientTile--active' : 'FocusAmbientTile'
                    }
                    bindtap={() => {
                      setAmbientSound(opt.id);
                      setSystemAmbientSound(opt.id, ambientVolume);
                    }}
                  >
                    <text
                      className={
                        active
                          ? 'FocusAmbientTile__title FocusAmbientTile__title--active'
                          : 'FocusAmbientTile__title'
                      }
                    >
                      {opt.label}
                    </text>
                    <text className="FocusAmbientTile__sub">{opt.sub}</text>
                  </view>
                );
              })}
            </view>

            {ambientSound !== 'off' && (
              <view className="FocusVolumeBlock">
                <view className="RowBetween">
                  <text className="FocusVolumeBlock__label">{STRINGS.track.ui.volume}</text>
                  <text className="FocusVolumeBlock__val">{`${Math.round(ambientVolume * 100)}%`}</text>
                </view>
                <view className="FocusPresetRow">
                  {VOLUME_OPTIONS.map((vol) => {
                    const active = Math.abs(ambientVolume - vol) < 0.01;
                    return (
                      <view
                        key={vol}
                        className={
                          active ? 'FocusVolChip FocusVolChip--active' : 'FocusVolChip'
                        }
                        bindtap={() => {
                          setAmbientVolume(vol);
                          setSystemAmbientSound(ambientSound, vol);
                        }}
                      >
                        <text
                          className={
                            active
                              ? 'FocusVolChip__text FocusVolChip__text--active'
                              : 'FocusVolChip__text'
                          }
                        >
                          {`${Math.round(vol * 100)}%`}
                        </text>
                      </view>
                    );
                  })}
                </view>
              </view>
            )}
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
          <text className="SuccessButton__text FocusSaveBtn__text">{STRINGS.track.ui.simpanSesi}</text>
        </view>
      </view>

      {categoryDropdownOpen && canChangeCategory && (
        <view className="FocusDropdownBackdrop" bindtap={() => setCategoryDropdownOpen(false)}>
          <view className="FocusDropdownSheet ConfirmDialog--enter" catchtap={() => {}}>
            <text className="FocusDropdownSheet__title">{STRINGS.track.ui.pilihKategori}</text>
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
