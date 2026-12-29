import { useEffect, useRef, useState } from '@lynx-js/react';

import { BottomSheet } from '../../../shared/components/BottomSheet';
import { Icon } from '../../../shared/components/Icon';
import {
  checkAnkiDroidStatus,
  openAnkiDroidApp,
  previewAnkiPronunciation,
  requestAnkiDroidPermission,
  sendToAnkiDroid,
  useAnkiMiningListener,
} from '../../../shared/hooks/useAndroidBackHandler';
import {
  ANKI_CARD_ACCENTS,
  type AnkiCardAccent,
  buildAnkiCardPayload,
  buildDefaultAnkiDeckName,
  extractMiningCandidates,
} from '../logic/ankiMining';
import type { AppTheme, ImmersionLog } from '../../../shared/types/immersion';
import { formatString, STRINGS } from '../../../shared/locales';

interface AnkiMiningSheetProps {
  log: ImmersionLog | null;
  theme?: AppTheme;
  onClose: () => void;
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

interface SentSummary {
  front: string;
  deckName: string;
  withAudio: boolean;
  message: string;
}

export function AnkiMiningSheet({
  log,
  theme = 'dark',
  onClose,
  onSaveToPhrasebook,
}: AnkiMiningSheetProps) {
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
  const [sentResult, setSentResult] = useState<SentSummary | null>(null);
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

  if (!log) return null;

  const needsPermission = ankiInstalled === true && !ankiPermitted;
  const statusReady = ankiInstalled === true && ankiPermitted;

  const handleSubmit = () => {
    if (busy) return;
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

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={STRINGS.history.ui.kirimKeAnkidroid}
      subtitle={STRINGS.history.ui.simpanKalimatAtauKosakata}
      testId="anki-mining-sheet"
      closeTestId="anki-sheet-close-btn"
      scrollable={!sentResult}
      footer={
        sentResult ? (
          <>
            <view
              data-testid="anki-send-another-btn"
              className="SecondaryButton"
              bindtap={handleResetForAnother}
            >
              <text className="SecondaryButton__text">{STRINGS.history.ui.kirimKartuLain}</text>
            </view>
            <view
              data-testid="anki-open-app-btn"
              className="PrimaryButton"
              bindtap={() => {
                const ok = openAnkiDroidApp();
                if (!ok) {
                  setNotice({
                    text: STRINGS.history.anki.notice.openAppFailed,
                    tone: 'error',
                  });
                }
              }}
            >
              <text className="PrimaryButton__text">{STRINGS.history.ui.bukaAnkidroid}</text>
            </view>
          </>
        ) : (
          <view
            data-testid="anki-submit-btn"
            className="PrimaryButton"
            bindtap={handleSubmit}
          >
            <text className="PrimaryButton__text">
              {busy
                ? includeAudio
                  ? STRINGS.history.anki.submit.sendingWithAudio
                  : STRINGS.history.anki.submit.sending
                : needsPermission
                  ? STRINGS.history.anki.submit.allowAnki
                  : STRINGS.history.anki.submit.sendToAnki}
            </text>
          </view>
        )
      }
    >
        {sentResult ? (
          <view className="AnkiSuccessCard" data-testid="anki-success-card">
            <view className="AnkiSuccessIcon">
              <text className="AnkiSuccessIcon__text">✓</text>
            </view>
            <text className="AnkiSuccessTitle">{STRINGS.history.ui.berhasilDikirimKeAnki}</text>
            <view className="AnkiSuccessWordBox">
              <text className="AnkiSuccessWord">{sentResult.front}</text>
            </view>
            <view className="AnkiSuccessMetaRow">
              <view className="AnkiSuccessBadge">
                <text className="AnkiSuccessBadge__text">
                  {formatString(STRINGS.history.anki.success.deckLabel, {
                    deckName: sentResult.deckName,
                  })}
                </text>
              </view>
              {sentResult.withAudio && (
                <view className="AnkiSuccessBadge AnkiSuccessBadge--audio">
                  <text className="AnkiSuccessBadge__text AnkiSuccessBadge__text--audio">{STRINGS.history.ui.audioTtsAktif}</text>
                </view>
              )}
            </view>
            <text className="MutedText AnkiSuccessDesc">
              {sentResult.withAudio
                ? STRINGS.history.anki.success.descWithAudio
                : STRINGS.history.anki.success.descWithoutAudio}
            </text>
          </view>
        ) : (
          <>
            {ankiInstalled !== null && (
              <view
                className={
                  statusReady
                    ? 'AnkiStatusPill AnkiStatusPill--ok'
                    : 'AnkiStatusPill AnkiStatusPill--warn'
                }
              >
                <view
                  className={
                    statusReady
                      ? 'AnkiStatusDot AnkiStatusDot--ok'
                      : 'AnkiStatusDot AnkiStatusDot--warn'
                  }
                />
                <text className="AnkiStatusPill__text">
                  {statusReady
                    ? STRINGS.history.anki.status.ready
                    : ankiInstalled
                      ? STRINGS.history.anki.status.permissionRequired
                      : STRINGS.history.anki.status.notInstalled}
                </text>
              </view>
            )}

            <view className="AnkiSheet__content">
                {candidates.length > 0 && (
                  <view className="AnkiCardSection">
                    <text className="CardLabel">{STRINGS.history.ui.pilihCepatDariSesi}</text>
                    <view className="ChipGrid">
                      {candidates.map((cand) => {
                        const active = front.trim() === cand;
                        return (
                          <view
                            key={cand}
                            className={active ? 'Chip Chip--active' : 'Chip'}
                            bindtap={() => {
                              setFront(cand);
                              setFrontKey((k) => k + 1);
                              setNotice(null);
                            }}
                          >
                            <text className={active ? 'Chip__text Chip__text--active' : 'Chip__text'}>
                              {cand.length > 34 ? `${cand.slice(0, 34)}…` : cand}
                            </text>
                          </view>
                        );
                      })}
                    </view>
                  </view>
                )}

                <view className="AnkiCardSection">
                  <view className="AnkiField">
                    <text className="CardLabel">{STRINGS.history.ui.depanKalimatKosakata}</text>
                    <view className="InputWithSuffix">
                      <input
                        key={`anki-front-${log.id}-${frontKey}`}
                        data-testid="anki-front-input"
                        className="InputWithSuffix__input"
                        default-value={front}
                        placeholder={STRINGS.history.ui.contoh}
                        maxlength={240}
                        bindinput={(e) => setFront(e.detail.value)}
                      />
                      <view
                        data-testid="anki-preview-audio-btn"
                        className={
                          isPlayingTts
                            ? 'InputSuffixIconBtn TtsPlayBtn--playing'
                            : 'InputSuffixIconBtn'
                        }
                        bindtap={handlePreviewAudio}
                      >
                        <Icon
                          name={isPlayingTts ? 'pause' : 'play'}
                          size={14}
                          color={
                            isPlayingTts
                              ? theme === 'light'
                                ? '#059669'
                                : '#34d399'
                              : theme === 'light'
                                ? '#0284c7'
                                : '#38bdf8'
                          }
                        />
                      </view>
                    </view>
                  </view>

                  <view className="AnkiField">
                    <text className="CardLabel">{STRINGS.history.ui.belakangArtiCatatan}</text>
                    <textarea
                      key={`anki-back-${log.id}-${backKey}`}
                      data-testid="anki-back-input"
                      className="InlineNoteArea AnkiBackArea"
                      default-value={back}
                      placeholder={STRINGS.history.ui.tulisArtiCaraBaca}
                      maxlength={400}
                      maxlines={4}
                      bindinput={(e) => setBack(e.detail.value)}
                    />
                  </view>

                  <view
                    data-testid="anki-advanced-toggle"
                    className="AnkiAdvancedToggle"
                    bindtap={() => setShowAdvanced((v) => !v)}
                  >
                    <text className="AnkiAdvancedToggle__text">
                      {showAdvanced
                        ? STRINGS.history.anki.advanced.hide
                        : STRINGS.history.anki.advanced.show}
                    </text>
                  </view>

                  {showAdvanced && (
                    <view className="AnkiAdvancedBox">
                      <view className="AnkiField">
                        <text className="CardLabel">{STRINGS.history.ui.deckAnkidroid}</text>
                        <input
                          key={`anki-deck-${log.id}-${deckKey}`}
                          data-testid="anki-deck-input"
                          className="TextInput"
                          default-value={deckName}
                          placeholder={STRINGS.history.ui.kotologJepang}
                          maxlength={80}
                          bindinput={(e) => setDeckName(e.detail.value)}
                        />
                      </view>

                      <view className="AnkiField">
                        <text className="CardLabel">{STRINGS.history.ui.tagTambahanOpsional}</text>
                        <input
                          key={`anki-tags-${log.id}-${tagsKey}`}
                          data-testid="anki-tags-input"
                          className="TextInput"
                          default-value={customTags}
                          placeholder={STRINGS.history.ui.contohFavoritDialogN3}
                          maxlength={80}
                          bindinput={(e) => setCustomTags(e.detail.value)}
                        />
                      </view>

                      <view className="AnkiField">
                        <text className="CardLabel">{STRINGS.history.ui.warnaKartuDiAnki}</text>
                        <view className="AnkiAccentRow">
                          {ANKI_CARD_ACCENTS.map((item) => {
                            const active = cardAccent === item.id;
                            return (
                              <view
                                key={item.id}
                                data-testid={`anki-accent-${item.id}`}
                                className={active ? 'AnkiAccentPill AnkiAccentPill--active' : 'AnkiAccentPill'}
                                style={
                                  active
                                    ? { borderColor: item.color, backgroundColor: item.softBg }
                                    : undefined
                                }
                                bindtap={() => setCardAccent(item.id)}
                              >
                                <view className="AnkiAccentDot" style={{ backgroundColor: item.color }} />
                                <text
                                  className="AnkiAccentPill__text"
                                  style={active ? { color: item.color } : undefined}
                                >
                                  {item.label}
                                </text>
                              </view>
                            );
                          })}
                        </view>
                      </view>

                      <view
                        data-testid="anki-audio-toggle"
                        className="AnkiAudioRow"
                        bindtap={() => setIncludeAudio((v) => !v)}
                      >
                        <view className="AnkiAudioRow__info">
                          <text className="AnkiAudioRow__title">{STRINGS.history.ui.autoGenerateSuaraPengucapan}</text>
                          <text className="MutedText">{STRINGS.history.ui.otomatisSertakanAudioTts}</text>
                        </view>
                        <view className={includeAudio ? 'SwitchTrack SwitchTrack--on' : 'SwitchTrack'}>
                          <view className={includeAudio ? 'SwitchThumb SwitchThumb--on' : 'SwitchThumb'} />
                        </view>
                      </view>
                    </view>
                  )}
                </view>

                {notice && (
                  <text
                    data-testid="anki-notice"
                    className={
                      notice.tone === 'error'
                        ? 'BackupNotice BackupNotice--error'
                        : 'BackupNotice BackupNotice--success'
                    }
                  >
                    {notice.text}
                  </text>
                )}
              </view>
          </>
        )}
    </BottomSheet>
  );
}
