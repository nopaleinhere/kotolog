import { useEffect, useRef, useState } from '@lynx-js/react';

import {
  checkAnkiDroidStatus,
  openAnkiDroidApp,
  previewAnkiPronunciation,
  requestAnkiDroidPermission,
  sendToAnkiDroid,
  useAnkiMiningListener,
} from '../../../shared/hooks/useAndroidBackHandler';
import {
  type AnkiCardAccent,
  buildAnkiCardPayload,
  buildDefaultAnkiDeckName,
  extractMiningCandidates,
} from './ankiMining';
import { STRINGS } from '../../../shared/locales';
import type { ImmersionLog } from '../../../shared/types/immersion';

export interface AnkiSentSummary {
  front: string;
  deckName: string;
  withAudio: boolean;
  message: string;
}

export interface UseAnkiMiningControllerOptions {
  log: ImmersionLog | null;
  onSaveToPhrasebook?: (entry: {
    sentence: string;
    meaning: string;
    language: NonNullable<ImmersionLog['language']>;
    media: ImmersionLog['media'];
    sourceTitle?: string;
    autoAudio?: boolean;
    exportedToAnki?: boolean;
  }) => void;
}

export function useAnkiMiningController({
  log,
  onSaveToPhrasebook,
}: UseAnkiMiningControllerOptions) {
  const candidates = log ? extractMiningCandidates(log.notes, log.title) : [];
  const defaultFront = candidates[0] ?? '';
  const logLang = log?.language ?? 'ja';
  const defaultDeck = log ? buildDefaultAnkiDeckName(logLang) : 'KotoLog';

  const [front, setFront] = useState(defaultFront);
  const [back, setBack] = useState('');
  const [deckName, setDeckName] = useState(defaultDeck);
  const [deckKey, setDeckKey] = useState(0);
  const [customTags, setCustomTags] = useState('');
  const [tagsKey, setTagsKey] = useState(0);
  const [cardAccent, setCardAccent] = useState<AnkiCardAccent>('ocean');
  const [frontKey, setFrontKey] = useState(0);
  const [backKey, setBackKey] = useState(0);
  const [includeAudio, setIncludeAudio] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [ankiInstalled, setAnkiInstalled] = useState<boolean | null>(null);
  const [ankiPermitted, setAnkiPermitted] = useState<boolean>(false);
  const [busy, setBusy] = useState(false);
  const [isPlayingTts, setIsPlayingTts] = useState(false);
  const ttsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [sentResult, setSentResult] = useState<AnkiSentSummary | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  useEffect(() => {
    return () => {
      if (ttsTimerRef.current !== null) {
        clearTimeout(ttsTimerRef.current);
        ttsTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!log) return;
    if (ttsTimerRef.current !== null) {
      clearTimeout(ttsTimerRef.current);
      ttsTimerRef.current = null;
    }
    setIsPlayingTts(false);
    const nextCandidates = extractMiningCandidates(log.notes, log.title);
    setFront(nextCandidates[0] ?? '');
    setBack('');
    setDeckName(buildDefaultAnkiDeckName(log.language ?? 'ja'));
    setDeckKey((k) => k + 1);
    setCustomTags('');
    setTagsKey((k) => k + 1);
    setFrontKey((k) => k + 1);
    setBackKey((k) => k + 1);
    setShowAdvanced(false);
    setSentResult(null);
    setNotice(null);
    setBusy(false);
    checkAnkiDroidStatus();
  }, [log]);

  useAnkiMiningListener({
    onStatus: (installed, permitted) => {
      setAnkiInstalled(installed);
      setAnkiPermitted(permitted);
    },
    onResult: (ok, status, message) => {
      setBusy(false);
      if (status === 'permission_required') {
        setAnkiPermitted(false);
      }
      if (ok && (status === 'added' || status === 'added_with_audio')) {
        setSentResult({
          front: front.trim(),
          deckName: deckName.trim() || defaultDeck,
          withAudio: status === 'added_with_audio',
          message: message || STRINGS.history.anki.notice.addedSuccess,
        });
        setNotice(null);
        return;
      }
      setNotice({
        text:
          message ||
          (ok ? STRINGS.history.anki.notice.sentSuccess : STRINGS.history.anki.notice.sendFailed),
        tone: ok ? 'success' : 'error',
      });
    },
  });

  const needsPermission = ankiInstalled === true && !ankiPermitted;
  const statusReady = ankiInstalled === true && ankiPermitted;

  const handleSubmit = () => {
    if (!log || busy) return;
    if (needsPermission) {
      setNotice(null);
      requestAnkiDroidPermission();
      return;
    }

    const payload = buildAnkiCardPayload({
      front,
      back,
      deckName,
      language: log.language ?? 'ja',
      media: log.media,
      sourceTitle: log.title,
      customTags,
      accent: cardAccent,
    });

    if (!payload.ok) {
      setNotice({
        text: payload.error || STRINGS.history.anki.validation.invalidInput,
        tone: 'error',
      });
      return;
    }

    setBusy(true);
    setNotice(null);
    const launched = sendToAnkiDroid(
      payload.frontHtml,
      payload.backHtml,
      payload.deckName,
      payload.tagsCsv,
      log.language ?? 'ja',
      includeAudio,
      payload.front,
    );
    if (onSaveToPhrasebook && launched) {
      onSaveToPhrasebook({
        sentence: payload.front,
        meaning: back.trim(),
        language: log.language ?? 'ja',
        media: log.media,
        sourceTitle: log.title,
        autoAudio: includeAudio,
        exportedToAnki: true,
      });
    }
    if (!launched) {
      setBusy(false);
      setNotice({
        text: STRINGS.history.anki.notice.androidOnly,
        tone: 'error',
      });
    }
  };

  const handlePreviewAudio = () => {
    if (!log) return;
    const text = front.trim();
    if (!text) {
      setNotice({
        text: STRINGS.history.anki.notice.previewEmptyFront,
        tone: 'error',
      });
      return;
    }
    const launched = previewAnkiPronunciation(text, log.language ?? 'ja');
    if (launched) {
      if (ttsTimerRef.current !== null) {
        clearTimeout(ttsTimerRef.current);
      }
      setIsPlayingTts(true);
      const durationMs = Math.max(1400, Math.min(4500, text.length * 140));
      ttsTimerRef.current = setTimeout(() => {
        setIsPlayingTts(false);
        ttsTimerRef.current = null;
      }, durationMs);
    } else {
      setNotice({
        text: STRINGS.history.anki.notice.previewAndroidOnly,
        tone: 'error',
      });
    }
  };

  const handleResetForAnother = () => {
    setSentResult(null);
    setFront('');
    setBack('');
    setFrontKey((k) => k + 1);
    setBackKey((k) => k + 1);
    setNotice(null);
  };

  const handleOpenAnkiApp = () => {
    const ok = openAnkiDroidApp();
    if (!ok) {
      setNotice({
        text: STRINGS.history.anki.notice.openAppFailed,
        tone: 'error',
      });
    }
  };

  return {
    candidates,
    front,
    setFront,
    back,
    setBack,
    deckName,
    setDeckName,
    deckKey,
    customTags,
    setCustomTags,
    tagsKey,
    cardAccent,
    setCardAccent,
    frontKey,
    setFrontKey,
    backKey,
    includeAudio,
    setIncludeAudio,
    showAdvanced,
    setShowAdvanced,
    ankiInstalled,
    needsPermission,
    statusReady,
    busy,
    isPlayingTts,
    sentResult,
    notice,
    setNotice,
    handleSubmit,
    handlePreviewAudio,
    handleResetForAnother,
    handleOpenAnkiApp,
  };
}
