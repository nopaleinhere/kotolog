import { CategoryBadge } from '../../../shared/components/CategoryBadge';
import { ProgressBar } from '../../../shared/components/ProgressBar';
import { mapDetectedMediaToImmersion } from '../logic/mediaAutoDetect';
import { useTrackController } from '../logic/useTrackController';
import {
  ACTIVITY_PRESETS,
  COMPREHENSION_LEVELS,
  COUNTDOWN_INCREMENT_OPTIONS,
  COUNTDOWN_PRESETS,
  QUICK_DURATION_PRESETS,
} from '../../../shared/constants/immersion';
import { formatDuration, formatTimer } from '../../../shared/services/analytics';
import { resolveCategoryMeta, resolveMediaMeta } from '../../catalogs/logic/catalogManager';
import { useTimerStore } from '../../../state/timerStore';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import { formatString, STRINGS } from '../../../shared/locales';

interface TrackScreenProps {
  store: KotoLogStore;
  initialMode?: 'timer' | 'quick';
  onEnterFocusMode?: () => void;
  onOpenCategoryPicker?: (selectedId: string, onSelect: (id: string) => void) => void;
  onOpenMediaPicker?: (selectedId: string, onSelect: (id: string) => void) => void;
}

export function TrackScreen({
  store: parentStore,
  initialMode = 'timer',
  onEnterFocusMode,
  onOpenCategoryPicker,
  onOpenMediaPicker,
}: TrackScreenProps) {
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
  const {
    mode,
    setMode,
    quickMinutes,
    setQuickMinutes,
    activityDropdownOpen,
    setActivityDropdownOpen,
    mediaPermGranted,
    mediaAutoDetectEnabled,
    detectedMedia,
    titleSyncKey,
    notesSyncKey,
    toast,
    toastExiting,
    dismissToast,
    showToast,
    handleTitleInput,
    handleNotesInput,
    handleApplyDetectedMedia,
    handleMediaDetectAction,
    handleSaveTimer,
    handleQuickLog,
    adjustQuickMinutes,
    isCountdown,
    isTimerIdle,
    countdownTargetMinutes,
    countdownProgress,
    timerStatusLabel,
  } = useTrackController({ store, initialMode });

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
              >{STRINGS.track.ui.liveTimer}</text>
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
              >{STRINGS.track.ui.quickLog}</text>
            </view>
          </view>

          {/* Auto-Detect Media (KTL-023) */}
          {mediaAutoDetectEnabled && (
          <view className="MediaDetectBar" data-testid="media-detect-bar">
            {detectedMedia ? (() => {
              const mapped = mapDetectedMediaToImmersion(detectedMedia);
              return (
                <>
                  <view
                    className={
                      detectedMedia.isPlaying
                        ? 'MediaDetectBar__dot MediaDetectBar__dot--playing'
                        : 'MediaDetectBar__dot MediaDetectBar__dot--ready'
                    }
                  />
                  <view className="MediaDetectBar__info">
                    <text className="MediaDetectBar__label">
                      {`${mapped.appLabel.toUpperCase()} • ${detectedMedia.isPlaying ? STRINGS.track.mediaDetect.playing : STRINGS.track.mediaDetect.paused}`}
                    </text>
                    <text className="MediaDetectBar__title">
                      {mapped.displayTitle || STRINGS.track.mediaDetect.detectedFallback}
                    </text>
                  </view>
                  <view
                    data-testid="media-detect-apply-btn"
                    className="MediaDetectBar__btn MediaDetectBar__btn--apply"
                    bindtap={handleApplyDetectedMedia}
                  >
                    <text className="MediaDetectBar__btnText MediaDetectBar__btnText--apply">{STRINGS.track.ui.pakai}</text>
                  </view>
                </>
              );
            })() : (
              <>
                <view
                  className={
                    mediaPermGranted === false
                      ? 'MediaDetectBar__dot MediaDetectBar__dot--warn'
                      : 'MediaDetectBar__dot MediaDetectBar__dot--ready'
                  }
                />
                <view className="MediaDetectBar__info">
                  <text className="MediaDetectBar__label">{STRINGS.track.ui.autoDetectMedia}</text>
                  <text className="MediaDetectBar__hint">
                    {mediaPermGranted === false
                      ? STRINGS.track.mediaDetect.permissionHint
                      : STRINGS.track.mediaDetect.readyHint}
                  </text>
                </view>
                <view
                  data-testid="media-detect-action-btn"
                  className="MediaDetectBar__btn"
                  bindtap={handleMediaDetectAction}
                >
                  <text className="MediaDetectBar__btnText">
                    {mediaPermGranted === false
                      ? STRINGS.track.mediaDetect.enablePermission
                      : STRINGS.track.mediaDetect.detect}
                  </text>
                </view>
              </>
            )}
          </view>
          )}

          {mode === 'timer' ? (
            <view className="Card TimerCard">
              <view className="RowBetween TimerCard__header">
                <text className="CardLabel TimerCard__status">{timerStatusLabel}</text>
                {onEnterFocusMode && (
                  <view className="FocusTriggerBtn" bindtap={onEnterFocusMode}>
                    <text className="FocusTriggerBtn__text">{STRINGS.track.ui.modeFokus}</text>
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
                  >{STRINGS.track.ui.stopwatch}</text>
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
                  >{STRINGS.track.ui.hitungMundur}</text>
                </view>
              </view>

              {/* Title langsung berukuran besar tanpa garis bawah di atas timer */}
              <input
                key={`timer-title-${titleSyncKey}`}
                data-testid="session-title-input"
                className="InlineTitleInput"
                default-value={store.sessionTitle}
                placeholder={STRINGS.track.ui.judulMateri}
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
                          {formatString(STRINGS.track.labels.elapsed, {
                            duration: formatDuration(Math.floor(store.timerSeconds / 60)),
                          })}
                        </text>
                        <text className="AccentText">
                          {formatString(STRINGS.track.labels.duration, {
                            duration: formatDuration(countdownTargetMinutes),
                          })}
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
                      <text className="MutedText">{STRINGS.track.ui.tambahWaktu}</text>
                      <view className="CountdownIncrementChips">
                        <view
                          data-testid="countdown-inc-1"
                          className="IncrementPill"
                          bindtap={() => {
                            store.incrementCountdownMinutes(1);
                            showToast(STRINGS.track.toast.addedOneMinute, 'success');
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
                              showToast(
                                formatString(STRINGS.track.toast.addedMinutes, { minutes: inc }),
                                'success',
                              );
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
                  <text className="InlineDropdownRow__label">{STRINGS.track.ui.aktivitas}</text>
                  <view className="InlineDropdownRow__right">
                    <text
                      className={
                        store.sessionActivity
                          ? 'InlineDropdownRow__value InlineDropdownRow__value--selected'
                          : 'InlineDropdownRow__value'
                      }
                    >
                      {store.sessionActivity || STRINGS.track.labels.selectActivity}
                    </text>
                    <text className="InlineDropdownRow__chevron">▾</text>
                  </view>
                </view>

                <textarea
                  key={`timer-notes-${notesSyncKey}`}
                  data-testid="session-notes-input"
                  className="InlineNoteArea"
                  default-value={store.sessionNotes}
                  placeholder={STRINGS.track.ui.tulisCatatanPemahamanKosakata}
                  maxlength={320}
                  maxlines={4}
                  bindinput={(e) => handleNotesInput(e.detail.value)}
                />

                <view className="ComprehensionBlock">
                  <view className="RowBetween">
                    <text className="CardLabel">{STRINGS.track.ui.pemahamanSesiOpsional}</text>
                    <text className="ComprehensionMetaText">
                      {store.sessionComprehension
                        ? `${store.sessionComprehension * 20}%`
                        : STRINGS.track.labels.notSelected}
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
                  <text className="PrimaryButton__text">{STRINGS.track.ui.mulai}</text>
                </view>
              ) : (
                <>
                  <view className="ButtonRow">
                    <view className="PrimaryButton ButtonFlex" bindtap={store.toggleTimer}>
                      <text className="PrimaryButton__text">
                        {store.isTimerRunning
                          ? STRINGS.track.labels.pause
                          : store.countdownCompleted
                            ? STRINGS.track.labels.restart
                            : STRINGS.track.labels.resume}
                      </text>
                    </view>
                    <view className="SecondaryButton TimerResetBtn" bindtap={store.resetTimer}>
                      <text className="SecondaryButton__text">{STRINGS.track.ui.reset}</text>
                    </view>
                  </view>
                  <view className="SpacerMd" />
                  <view className="SuccessButton" bindtap={handleSaveTimer}>
                    <text className="SuccessButton__text">{STRINGS.track.ui.simpanSesi}</text>
                  </view>
                </>
              )}
            </view>
          ) : (
            <view className="Card TimerCard">
              <view className="RowBetween TimerCard__header">
                <text className="CardLabel TimerCard__status">{STRINGS.track.ui.catatDurasiManual}</text>
              </view>

              {/* Title langsung berukuran besar tanpa garis bawah di atas durasi */}
              <input
                key={`quick-title-${titleSyncKey}`}
                data-testid="session-title-input"
                className="InlineTitleInput"
                default-value={store.sessionTitle}
                placeholder={STRINGS.track.ui.judulMateri}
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
                  <text className="InlineDropdownRow__label">{STRINGS.track.ui.aktivitas}</text>
                  <view className="InlineDropdownRow__right">
                    <text
                      className={
                        store.sessionActivity
                          ? 'InlineDropdownRow__value InlineDropdownRow__value--selected'
                          : 'InlineDropdownRow__value'
                      }
                    >
                      {store.sessionActivity || STRINGS.track.labels.selectActivity}
                    </text>
                    <text className="InlineDropdownRow__chevron">▾</text>
                  </view>
                </view>

                <textarea
                  key={`quick-notes-${notesSyncKey}`}
                  data-testid="session-notes-input"
                  className="InlineNoteArea"
                  default-value={store.sessionNotes}
                  placeholder={STRINGS.track.ui.tulisCatatanPemahamanKosakata}
                  maxlength={320}
                  maxlines={4}
                  bindinput={(e) => handleNotesInput(e.detail.value)}
                />

                <view className="ComprehensionBlock">
                  <view className="RowBetween">
                    <text className="CardLabel">{STRINGS.track.ui.pemahamanSesiOpsional}</text>
                    <text className="ComprehensionMetaText">
                      {store.sessionComprehension
                        ? `${store.sessionComprehension * 20}%`
                        : STRINGS.track.labels.notSelected}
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
                <text className="PrimaryButton__text">{STRINGS.track.ui.catatImersi}</text>
              </view>
            </view>
          )}

          {/* Klasifikasi Sesi: Sama seperti Edit Sesi (Settings-List Rows) */}
          <view className="Card EditLogPickerCard">
            {(() => {
              const selectedCat = resolveCategoryMeta(store.selectedCategory, store.refoldCategories);
              const selectedMedia = resolveMediaMeta(store.selectedMedia, store.mediaTypes);
              return (
                <>
                  <view
                    data-testid="track-picker-category"
                    className="EditSelectorRow"
                    bindtap={() =>
                      onOpenCategoryPicker?.(store.selectedCategory, (id) =>
                        store.setSelectedCategory(id),
                      )
                    }
                  >
                    <view className="EditSelectorRow__left">
                      <text className="EditSelectorRow__label">{STRINGS.track.ui.kategoriRefold}</text>
                      <view className="EditSelectorRow__selected">
                        <CategoryBadge
                          category={store.selectedCategory}
                          categories={store.refoldCategories}
                          compact
                        />
                      </view>
                      {selectedCat.description ? (
                        <text className="EditSelectorRow__desc">{selectedCat.description}</text>
                      ) : null}
                    </view>
                    <view className="EditSelectorRow__right">
                      <text className="EditSelectorRow__chevron">›</text>
                    </view>
                  </view>

                  <view className="EditLogDivider" />

                  <view
                    data-testid="track-picker-media"
                    className="EditSelectorRow"
                    bindtap={() =>
                      onOpenMediaPicker?.(store.selectedMedia, (id) =>
                        store.setSelectedMedia(id),
                      )
                    }
                  >
                    <view className="EditSelectorRow__left">
                      <text className="EditSelectorRow__label">{STRINGS.track.ui.jenisMedia}</text>
                      <text className="EditSelectorRow__mediaValue">{selectedMedia.label}</text>
                      {selectedMedia.description ? (
                        <text className="EditSelectorRow__desc">{selectedMedia.description}</text>
                      ) : null}
                    </view>
                    <view className="EditSelectorRow__right">
                      <text className="EditSelectorRow__chevron">›</text>
                    </view>
                  </view>
                </>
              );
            })()}
          </view>
        </view>
      </scroll-view>

      {activityDropdownOpen && (
        <view
          className="ModalBackdrop ModalBackdrop--center ModalBackdrop--enter"
          bindtap={() => setActivityDropdownOpen(false)}
        >
          <view className="PickerDialog ConfirmDialog--enter" catchtap={() => {}}>
            <view className="RowBetween">
              <text className="SectionTitle">{STRINGS.track.ui.pilihAktivitas}</text>
              <view className="ModalCloseBtn" bindtap={() => setActivityDropdownOpen(false)}>
                <text className="ModalCloseBtn__text">{STRINGS.track.ui.tutup}</text>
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
                  >{STRINGS.track.ui.tanpaAktivitasKhusus}</text>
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
