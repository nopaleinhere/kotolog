import { useEffect, useState } from '@lynx-js/react';

import {
  checkAnkiDroidStatus,
  openAnkiDroidApp,
  previewAnkiPronunciation,
  requestAnkiDroidPermission,
  sendToAnkiDroid,
  useAnkiMiningListener,
} from '../hooks/useAndroidBackHandler';
import {
  ANKI_CARD_ACCENTS,
  type AnkiCardAccent,
  buildAnkiCardPayload,
  buildAnkiDeckPresets,
  buildDefaultAnkiDeckName,
  extractMiningCandidates,
} from '../services/ankiMining';
import type { ImmersionLog } from '../types/immersion';

interface AnkiMiningSheetProps {
  log: ImmersionLog | null;
  onClose: () => void;
}

interface SentSummary {
  front: string;
  deckName: string;
  withAudio: boolean;
  message: string;
}

export function AnkiMiningSheet({ log, onClose }: AnkiMiningSheetProps) {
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
  const [sentResult, setSentResult] = useState<SentSummary | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (!log) return;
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
          message: message || 'Kartu berhasil ditambahkan ke AnkiDroid!',
        });
        setNotice(null);
        return;
      }
      setNotice({
        text: message || (ok ? 'Kartu berhasil dikirim.' : 'Gagal mengirim kartu.'),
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
      setNotice({ text: payload.error || 'Input tidak valid.', tone: 'error' });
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
    if (!launched) {
      setBusy(false);
      setNotice({
        text: 'Integrasi AnkiDroid hanya tersedia pada aplikasi Android.',
        tone: 'error',
      });
    }
  };

  const handlePreviewAudio = () => {
    const text = front.trim();
    if (!text) {
      setNotice({
        text: 'Isi kalimat atau kosakata terlebih dahulu untuk mendengar preview.',
        tone: 'error',
      });
      return;
    }
    const launched = previewAnkiPronunciation(text, log.language ?? 'ja');
    if (!launched) {
      setNotice({
        text: 'Preview suara pengucapan hanya tersedia di aplikasi Android.',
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
    <view className="ModalBackdrop ModalBackdrop--sheet ModalBackdrop--enter">
      <view className="BottomSheetDismissArea" bindtap={onClose} />
      <view className="AnkiSheet ModalSheet--enter" data-testid="anki-mining-sheet" catchtap={() => {}}>
        <view className="BottomSheetHandle" />

        <view className="RowBetween AnkiSheet__header">
          <view className="AnkiSheet__titleWrap">
            <text className="SectionTitle">Kirim ke AnkiDroid</text>
            <text className="MutedText">Simpan kalimat atau kosakata dari sesi ini</text>
          </view>
          <view className="FilterCloseIconBtn" data-testid="anki-sheet-close-btn" bindtap={onClose}>
            <text className="FilterCloseIconBtn__text">✕</text>
          </view>
        </view>

        {sentResult ? (
          <view className="AnkiSuccessCard" data-testid="anki-success-card">
            <view className="AnkiSuccessIcon">
              <text className="AnkiSuccessIcon__text">✓</text>
            </view>
            <text className="AnkiSuccessTitle">Berhasil Dikirim ke Anki!</text>
            <view className="AnkiSuccessWordBox">
              <text className="AnkiSuccessWord">{sentResult.front}</text>
            </view>
            <view className="AnkiSuccessMetaRow">
              <view className="AnkiSuccessBadge">
                <text className="AnkiSuccessBadge__text">{`Deck: ${sentResult.deckName}`}</text>
              </view>
              {sentResult.withAudio && (
                <view className="AnkiSuccessBadge AnkiSuccessBadge--audio">
                  <text className="AnkiSuccessBadge__text AnkiSuccessBadge__text--audio">
                    Audio TTS Aktif
                  </text>
                </view>
              )}
            </view>
            <text className="MutedText AnkiSuccessDesc">
              {sentResult.withAudio
                ? 'Kartumu sudah masuk ke deck beserta audio pengucapannya. Siap langsung direview kapan aja di AnkiDroid!'
                : 'Kartumu sudah tersimpan rapi di deck AnkiDroid. Buka Anki sekarang atau lanjut kirim kosakata lain.'}
            </text>

            <view className="AnkiSuccessActions">
              <view
                data-testid="anki-open-app-btn"
                className="PrimaryButton AnkiSuccessBtn"
                bindtap={() => {
                  const ok = openAnkiDroidApp();
                  if (!ok) {
                    setNotice({
                      text: 'Tidak dapat membuka aplikasi AnkiDroid.',
                      tone: 'error',
                    });
                  }
                }}
              >
                <text className="PrimaryButton__text">Buka AnkiDroid</text>
              </view>
              <view
                data-testid="anki-send-another-btn"
                className="SecondaryButton AnkiSuccessBtn"
                bindtap={handleResetForAnother}
              >
                <text className="SecondaryButton__text">Kirim Kartu Lain</text>
              </view>
            </view>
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
                    ? 'AnkiDroid terhubung • Langsung masuk ke deck'
                    : ankiInstalled
                      ? 'Izin database AnkiDroid diperlukan'
                      : 'AnkiDroid belum terpasang • Mode Bagikan'}
                </text>
              </view>
            )}

            <scroll-view scroll-orientation="vertical" className="AnkiSheet__scroll">
              <view className="AnkiSheet__content">
                {candidates.length > 0 && (
                  <view className="AnkiCardSection">
                    <text className="CardLabel">Pilih Cepat dari Sesi</text>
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
                    <view className="RowBetween">
                      <text className="CardLabel">Depan (Kalimat / Kosakata)</text>
                      <view
                        data-testid="anki-preview-audio-btn"
                        className="AnkiPreviewBtn"
                        bindtap={handlePreviewAudio}
                      >
                        <text className="AnkiPreviewBtn__text">▶ Dengar</text>
                      </view>
                    </view>
                    <input
                      key={`anki-front-${log.id}-${frontKey}`}
                      data-testid="anki-front-input"
                      className="TextInput"
                      default-value={front}
                      placeholder="Contoh: 諦めないで"
                      maxlength={240}
                      bindinput={(e) => setFront(e.detail.value)}
                    />
                  </view>

                  <view className="AnkiField">
                    <text className="CardLabel">Belakang (Arti / Catatan)</text>
                    <textarea
                      key={`anki-back-${log.id}-${backKey}`}
                      data-testid="anki-back-input"
                      className="InlineNoteArea AnkiBackArea"
                      default-value={back}
                      placeholder="Tulis arti, cara baca, atau konteks kalimat..."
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
                      {showAdvanced ? 'Sembunyikan Opsi Lanjutan ▴' : 'Opsi Lanjutan (Deck & Audio) ▾'}
                    </text>
                  </view>

                  {showAdvanced && (
                    <view className="AnkiAdvancedBox">
                      <view className="AnkiField">
                        <text className="CardLabel">Deck AnkiDroid</text>
                        <input
                          key={`anki-deck-${log.id}-${deckKey}`}
                          data-testid="anki-deck-input"
                          className="TextInput"
                          default-value={deckName}
                          placeholder="KotoLog::Jepang"
                          maxlength={80}
                          bindinput={(e) => setDeckName(e.detail.value)}
                        />
                        <view className="ChipGrid">
                          {buildAnkiDeckPresets(logLang, log.media).map((preset) => {
                            const active = deckName.trim() === preset.deckName;
                            return (
                              <view
                                key={preset.deckName}
                                className={active ? 'Chip Chip--active' : 'Chip'}
                                bindtap={() => {
                                  setDeckName(preset.deckName);
                                  setDeckKey((k) => k + 1);
                                }}
                              >
                                <text className={active ? 'Chip__text Chip__text--active' : 'Chip__text'}>
                                  {preset.label}
                                </text>
                              </view>
                            );
                          })}
                        </view>
                      </view>

                      <view className="AnkiField">
                        <text className="CardLabel">Tag Tambahan (Opsional)</text>
                        <input
                          key={`anki-tags-${log.id}-${tagsKey}`}
                          data-testid="anki-tags-input"
                          className="TextInput"
                          default-value={customTags}
                          placeholder="Contoh: favorit, dialog, n3"
                          maxlength={80}
                          bindinput={(e) => setCustomTags(e.detail.value)}
                        />
                      </view>

                      <view className="AnkiField">
                        <text className="CardLabel">Warna Kartu di Anki</text>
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
                          <text className="AnkiAudioRow__title">Auto-Generate Suara Pengucapan</text>
                          <text className="MutedText">
                            Otomatis sertakan audio TTS lokal ke dalam kartu Anki
                          </text>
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
            </scroll-view>

            <view
              data-testid="anki-submit-btn"
              className="PrimaryButton AnkiSubmitBtn"
              bindtap={handleSubmit}
            >
              <text className="PrimaryButton__text">
                {busy
                  ? includeAudio
                    ? 'Membuat audio & mengirim...'
                    : 'Mengirim...'
                  : needsPermission
                    ? 'Izinkan AnkiDroid'
                    : 'Kirim ke AnkiDroid'}
              </text>
            </view>
          </>
        )}
      </view>
    </view>
  );
}
