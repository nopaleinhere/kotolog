import { useEffect, useState } from '@lynx-js/react';

import {
  checkAnkiDroidStatus,
  requestAnkiDroidPermission,
  sendToAnkiDroid,
  useAnkiMiningListener,
} from '../hooks/useAndroidBackHandler';
import {
  buildAnkiCardPayload,
  buildDefaultAnkiDeckName,
  extractMiningCandidates,
} from '../services/ankiMining';
import type { ImmersionLog } from '../types/immersion';

interface AnkiMiningSheetProps {
  log: ImmersionLog | null;
  onClose: () => void;
}

export function AnkiMiningSheet({ log, onClose }: AnkiMiningSheetProps) {
  const candidates = log ? extractMiningCandidates(log.notes, log.title) : [];
  const defaultFront = candidates[0] ?? '';
  const logLang = log?.language ?? 'ja';
  const defaultDeck = log ? buildDefaultAnkiDeckName(logLang) : 'KotoLog';

  const [front, setFront] = useState(defaultFront);
  const [back, setBack] = useState('');
  const [deckName, setDeckName] = useState(defaultDeck);
  const [frontKey, setFrontKey] = useState(0);
  const [ankiInstalled, setAnkiInstalled] = useState<boolean | null>(null);
  const [ankiPermitted, setAnkiPermitted] = useState<boolean>(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (!log) return;
    const nextCandidates = extractMiningCandidates(log.notes, log.title);
    setFront(nextCandidates[0] ?? '');
    setBack('');
    setDeckName(buildDefaultAnkiDeckName(log.language ?? 'ja'));
    setFrontKey((k) => k + 1);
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
    });

    if (!payload.ok) {
      setNotice({ text: payload.error || 'Input tidak valid.', tone: 'error' });
      return;
    }

    setBusy(true);
    setNotice(null);
    const launched = sendToAnkiDroid(
      payload.front,
      payload.back,
      payload.deckName,
      payload.tagsCsv,
    );
    if (!launched) {
      setBusy(false);
      setNotice({
        text: 'Integrasi AnkiDroid hanya tersedia pada aplikasi Android.',
        tone: 'error',
      });
    }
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
                statusReady ? 'AnkiStatusDot AnkiStatusDot--ok' : 'AnkiStatusDot AnkiStatusDot--warn'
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
                <text className="CardLabel">Depan (Kalimat / Kosakata)</text>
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
                  key={`anki-back-${log.id}`}
                  data-testid="anki-back-input"
                  className="InlineNoteArea AnkiBackArea"
                  default-value={back}
                  placeholder="Tulis arti, cara baca, atau konteks kalimat..."
                  maxlength={400}
                  maxlines={4}
                  bindinput={(e) => setBack(e.detail.value)}
                />
              </view>

              <view className="AnkiField">
                <text className="CardLabel">Deck AnkiDroid</text>
                <input
                  key={`anki-deck-${log.id}`}
                  data-testid="anki-deck-input"
                  className="TextInput"
                  default-value={deckName}
                  placeholder="KotoLog::Jepang"
                  maxlength={80}
                  bindinput={(e) => setDeckName(e.detail.value)}
                />
              </view>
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
              ? 'Mengirim...'
              : needsPermission
                ? 'Izinkan AnkiDroid'
                : 'Kirim ke AnkiDroid'}
          </text>
        </view>
      </view>
    </view>
  );
}
