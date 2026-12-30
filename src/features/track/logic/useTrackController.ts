import { useEffect, useRef, useState } from '@lynx-js/react';

import {
  checkMediaDetectPermission,
  openMediaDetectSettings,
  scanActiveMedia,
  useMediaDetectListener,
} from '../../../shared/hooks/useAndroidBackHandler';
import {
  mapDetectedMediaToImmersion,
  type DetectedMediaSession,
} from './mediaAutoDetect';
import { evaluateSmartAutoPause } from './smartAutoPause';
import { formatDuration } from '../../../shared/services/analytics';
import { formatString, STRINGS } from '../../../shared/locales';
import type { KotoLogStore } from '../../../state/useKotoLogStore';

export type TrackMode = 'timer' | 'quick';
export type ToastTone = 'success' | 'error';

export interface TrackToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

export interface UseTrackControllerOptions {
  store: KotoLogStore;
  initialMode?: TrackMode;
}

export function useTrackController({ store, initialMode = 'timer' }: UseTrackControllerOptions) {
  const [mode, setMode] = useState<TrackMode>(initialMode);
  const [quickMinutes, setQuickMinutes] = useState<number>(30);
  const [activityDropdownOpen, setActivityDropdownOpen] = useState(false);
  const [mediaPermGranted, setMediaPermGranted] = useState<boolean | null>(null);
  const [detectedMedia, setDetectedMedia] = useState<DetectedMediaSession | null>(null);
  const manualScanRef = useRef(false);
  const wasMediaPlayingRef = useRef(false);

  const [titleSyncKey, setTitleSyncKey] = useState(0);
  const [notesSyncKey, setNotesSyncKey] = useState(0);
  const localTitleRef = useRef(store.sessionTitle);
  const localNotesRef = useRef(store.sessionNotes);

  const [toast, setToast] = useState<TrackToastState | null>(null);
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

  const mediaAutoDetectEnabled = store.settings.mediaAutoDetectEnabled !== false;

  useEffect(() => {
    if (!mediaAutoDetectEnabled) {
      setDetectedMedia(null);
      manualScanRef.current = false;
      return;
    }
    manualScanRef.current = false;
    checkMediaDetectPermission();
  }, [mediaAutoDetectEnabled]);

  useMediaDetectListener({
    onPermission: (granted) => {
      if (!mediaAutoDetectEnabled) return;
      setMediaPermGranted(granted);
      if (granted) {
        manualScanRef.current = false;
        scanActiveMedia();
      }
    },
    onDetected: (session) => {
      if (!mediaAutoDetectEnabled) return;
      const decision = evaluateSmartAutoPause({
        enabled: store.settings.smartAutoPauseEnabled === true,
        timerRunning: store.isTimerRunning,
        mediaWasPlaying: wasMediaPlayingRef.current,
        mediaIsPlaying: session.active && session.isPlaying,
        inPhoneCall: false,
      });
      wasMediaPlayingRef.current = session.active && session.isPlaying;
      if (decision.shouldPause) {
        store.toggleTimer();
        showToast(
          decision.reason === 'phone_call'
            ? STRINGS.track.smartAutoPause.pausedByCall
            : STRINGS.track.smartAutoPause.pausedByMedia,
          'success',
        );
      }
      setDetectedMedia(session.active ? session : null);
      if (!session.active && manualScanRef.current) {
        showToast(STRINGS.track.toast.noActiveMedia, 'error');
      }
      manualScanRef.current = false;
    },
  });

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

  const handleApplyDetectedMedia = () => {
    if (!detectedMedia) return;
    const mapped = mapDetectedMediaToImmersion(detectedMedia);
    if (mapped.displayTitle) {
      handleTitleInput(mapped.displayTitle);
      setTitleSyncKey((k) => k + 1);
    }
    store.setSelectedCategory(mapped.category);
    store.setSelectedMedia(mapped.media);
    if (mode === 'quick' && mapped.suggestedMinutes > 0) {
      setQuickMinutes(mapped.suggestedMinutes);
    }
    showToast(formatString(STRINGS.track.toast.filledFromApp, { app: mapped.appLabel }), 'success');
  };

  const handleMediaDetectAction = () => {
    if (mediaPermGranted === false) {
      openMediaDetectSettings();
    } else {
      manualScanRef.current = true;
      const ok = scanActiveMedia();
      if (!ok) {
        manualScanRef.current = false;
        showToast(STRINGS.track.toast.autoDetectAndroidOnly, 'error');
      }
    }
  };

  const handleSaveTimer = () => {
    const saved = store.saveTimerSession();
    if (saved) {
      showToast(STRINGS.track.toast.timerSaved, 'success');
    } else {
      showToast(STRINGS.track.toast.startTimerFirst, 'error');
    }
  };

  const handleQuickLog = () => {
    store.addLog(store.selectedCategory, store.selectedMedia, quickMinutes);
    showToast(
      formatString(STRINGS.track.toast.quickLogged, { duration: formatDuration(quickMinutes) }),
      'success',
    );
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
    ? STRINGS.track.status.timeUpReady
    : store.isTimerRunning
      ? isCountdown
        ? STRINGS.track.status.countdownRunning
        : STRINGS.track.status.timerRunning
      : store.timerSeconds > 0
        ? STRINGS.track.status.timerPaused
        : STRINGS.track.status.readyToLog;

  return {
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
  };
}
