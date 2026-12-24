import { useMemo, useRef, useState } from '@lynx-js/react';

import { Icon } from '../components/Icon';
import { LANGUAGE_MAP } from '../constants/immersion';
import {
  exportSystemBackupFile,
  previewAnkiPronunciation,
  sendToAnkiDroid,
} from '../hooks/useAndroidBackHandler';
import {
  buildAnkiCardPayload,
  buildDefaultAnkiDeckName,
} from '../services/ankiMining';
import { resolveMediaMeta } from '../services/catalogManager';
import {
  exportPhrasebookToCsv,
  filterPhraseEntries,
  PHRASE_STATUS_LABELS,
} from '../services/phrasebook';
import type { KotoLogStore } from '../state/useKotoLogStore';
import type {
  MediaType,
  PhrasebookEntry,
  PhraseMasteryStatus,
} from '../types/immersion';

interface PhrasebookScreenProps {
  store: KotoLogStore;
  onBack: () => void;
}

const STATUS_FILTERS: readonly { id: 'all' | PhraseMasteryStatus; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'new', label: 'Baru' },
  { id: 'review', label: 'Review' },
  { id: 'mastered', label: 'Hafal' },
];

export function PhrasebookScreen({ store, onBack }: PhrasebookScreenProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | PhraseMasteryStatus>('all');
  const [scope, setScope] = useState<'active' | 'all'>('active');
  const [query, setQuery] = useState('');
  const [searchKey, setSearchKey] = useState(0);
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<PhrasebookEntry | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [sentence, setSentence] = useState('');
  const [meaning, setMeaning] = useState('');
  const [sourceTitle, setSourceTitle] = useState('');
  const [media, setMedia] = useState<MediaType>('anime');
  const [status, setStatus] = useState<PhraseMasteryStatus>('new');
  const [formError, setFormError] = useState('');

  const [pendingDelete, setPendingDelete] = useState<PhrasebookEntry | null>(null);

  const backIconColor = store.settings.theme === 'light' ? '#0f172a' : '#f8fafc';
  const activeMediaOptions = useMemo(
    () => store.mediaTypes.filter((m) => m.status === 'active').slice(0, 8),
    [store.mediaTypes],
  );

  const showNotice = (text: string, tone: 'success' | 'error' = 'success') => {
    if (noticeTimerRef.current !== null) {
      clearTimeout(noticeTimerRef.current);
    }
    setNotice({ text, tone });
    noticeTimerRef.current = setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, 2800);
  };

  const filtered = useMemo(
    () =>
      filterPhraseEntries(store.phrasebook, {
        query,
        language: scope === 'active' ? store.selectedLanguage : 'all',
        status: statusFilter,
      }),
    [store.phrasebook, query, scope, store.selectedLanguage, statusFilter],
  );

  const masteredCount = useMemo(
    () => store.phrasebook.filter((e) => e.status === 'mastered').length,
    [store.phrasebook],
  );

  const openAddForm = () => {
    setEditingEntry(null);
    setSentence('');
    setMeaning('');
    setSourceTitle('');
    setMedia(store.selectedMedia);
    setStatus('new');
    setFormError('');
    setFormKey((k) => k + 1);
    setFormOpen(true);
  };

  const openEditForm = (entry: PhrasebookEntry) => {
    setEditingEntry(entry);
    setSentence(entry.sentence);
    setMeaning(entry.meaning);
    setSourceTitle(entry.sourceTitle ?? '');
    setMedia(entry.media);
    setStatus(entry.status);
    setFormError('');
    setFormKey((k) => k + 1);
    setFormOpen(true);
  };

  const handleSave = () => {
    const cleanSentence = sentence.trim();
    if (!cleanSentence) {
      setFormError('Kalimat atau kosakata wajib diisi.');
      return;
    }
    if (editingEntry) {
      store.updatePhraseEntry(editingEntry.id, {
        sentence: cleanSentence,
        meaning,
        sourceTitle,
        media,
        status,
      });
    } else {
      store.addPhraseEntry({
        sentence: cleanSentence,
        meaning,
        language: store.selectedLanguage,
        media,
        sourceTitle,
        status,
      });
    }
    setFormOpen(false);
    setEditingEntry(null);
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      showNotice('Tidak ada kalimat untuk diekspor.', 'error');
      return;
    }
    const csv = exportPhrasebookToCsv(filtered);
    const ok = exportSystemBackupFile(
      `kotolog-phrasebook-${store.selectedLanguage}.csv`,
      'text/csv',
      csv,
    );
    showNotice(
      ok
        ? `Menyiapkan ekspor CSV (${filtered.length} kalimat)...`
        : 'Ekspor CSV tersedia di aplikasi Android.',
      ok ? 'success' : 'error',
    );
  };

  const handleBatchAnki = () => {
    const candidates = filtered.filter((e) => !e.exportedToAnki);
    const list = candidates.length > 0 ? candidates : filtered;
    if (list.length === 0) {
      showNotice('Tidak ada kalimat untuk dikirim ke AnkiDroid.', 'error');
      return;
    }
    let sentCount = 0;
    const sentIds: string[] = [];
    for (const entry of list.slice(0, 20)) {
      const payload = buildAnkiCardPayload({
        front: entry.sentence,
        back: entry.meaning,
        deckName: buildDefaultAnkiDeckName(entry.language),
        language: entry.language,
        media: entry.media,
        sourceTitle: entry.sourceTitle,
      });
      if (!payload.ok) continue;
      const ok = sendToAnkiDroid(
        payload.frontHtml,
        payload.backHtml,
        payload.deckName,
        payload.tagsCsv,
        entry.language,
        true,
        payload.front,
      );
      if (ok) {
        sentCount += 1;
        sentIds.push(entry.id);
      }
    }
    if (sentIds.length > 0) {
      store.markPhraseEntriesExported(sentIds);
      showNotice(`Mengirim ${sentCount} kartu ke AnkiDroid...`, 'success');
    } else {
      showNotice('Kirim batch AnkiDroid memerlukan aplikasi Android & izin AnkiDroid.', 'error');
    }
  };

  return (
    <view className="SubScreen CatalogScreen" data-testid="phrasebook-screen">
      <view className="SubHeader CatalogHeader">
        <view className="IconButton" data-testid="phrasebook-back-btn" bindtap={onBack}>
          <Icon name="back" size={22} color={backIconColor} />
        </view>
        <view className="SubPageHeader__titleWrap">
          <text className="SubPageHeader__title">Bank Kalimat</text>
          <text className="MutedText">{`${store.phrasebook.length} item • ${masteredCount} hafal`}</text>
        </view>
        <view data-testid="phrasebook-add-btn" className="CatalogAddBtn" bindtap={openAddForm}>
          <text className="CatalogAddBtn__plus">+</text>
          <text className="CatalogAddBtn__text">Tambah</text>
        </view>
      </view>

      <view className="CatalogControls">
        <view className="InputWithSuffix CatalogSearchWrap">
          <input
            key={`phr-search-${searchKey}`}
            data-testid="phrasebook-search-input"
            className="InputWithSuffix__input"
            default-value={query}
            placeholder="Cari kalimat, arti, atau sumber..."
            maxlength={60}
            bindinput={(e) => setQuery(e.detail.value)}
          />
          {query.length > 0 && (
            <view
              className="CatalogSearchClearBtn"
              bindtap={() => {
                setQuery('');
                setSearchKey((k) => k + 1);
              }}
            >
              <text className="CatalogSearchClearBtn__text">✕</text>
            </view>
          )}
        </view>

        <view className="CatalogFilterBar">
          {STATUS_FILTERS.map((opt) => (
            <view
              key={opt.id}
              data-testid={`phrasebook-filter-${opt.id}`}
              className={
                statusFilter === opt.id
                  ? 'CatalogFilterChip CatalogFilterChip--active'
                  : 'CatalogFilterChip'
              }
              bindtap={() => setStatusFilter(opt.id)}
            >
              <text
                className={
                  statusFilter === opt.id
                    ? 'CatalogFilterChip__text CatalogFilterChip__text--active'
                    : 'CatalogFilterChip__text'
                }
              >
                {opt.label}
              </text>
            </view>
          ))}
          <view
            className={
              scope === 'all'
                ? 'CatalogFilterChip CatalogFilterChip--active'
                : 'CatalogFilterChip'
            }
            bindtap={() => setScope((prev) => (prev === 'active' ? 'all' : 'active'))}
          >
            <text
              className={
                scope === 'all'
                  ? 'CatalogFilterChip__text CatalogFilterChip__text--active'
                  : 'CatalogFilterChip__text'
              }
            >
              {scope === 'all' ? 'Semua Bahasa' : LANGUAGE_MAP[store.selectedLanguage].label}
            </text>
          </view>
        </view>

        <view className="ButtonRow PhraseBatchBar">
          <view
            data-testid="phrasebook-export-csv-btn"
            className="SecondaryButton ButtonFlex PhraseBatchBtn"
            bindtap={handleExportCsv}
          >
            <text className="SecondaryButton__text">Ekspor CSV</text>
          </view>
          <view
            data-testid="phrasebook-batch-anki-btn"
            className="PrimaryButton ButtonFlex PhraseBatchBtn"
            bindtap={handleBatchAnki}
          >
            <text className="PrimaryButton__text">Batch Anki</text>
          </view>
        </view>
      </view>

      <scroll-view scroll-orientation="vertical" className="CatalogListScroll">
        <view className="CatalogList">
          {filtered.length === 0 ? (
            <view className="CatalogEmptyCard">
              <view className="CatalogEmptyIcon">
                <text className="CatalogEmptyIcon__text">Aa</text>
              </view>
              <text className="CatalogEmptyTitle">Bank kalimat masih kosong</text>
              <text className="CatalogEmptyDesc">
                Simpan kosakata atau kalimat i+1 hasil mining langsung di KotoLog, dengarkan pelafalan TTS, dan ekspor massal ke AnkiDroid atau CSV.
              </text>
              <view className="CatalogEmptyBtn" bindtap={openAddForm}>
                <text className="CatalogEmptyBtn__text">+ Tambah Kalimat</text>
              </view>
            </view>
          ) : (
            filtered.map((entry) => {
              const mediaMeta = resolveMediaMeta(entry.media, store.mediaTypes);
              const statusClass =
                entry.status === 'mastered'
                  ? 'PhraseStatusPill PhraseStatusPill--mastered'
                  : entry.status === 'review'
                    ? 'PhraseStatusPill PhraseStatusPill--review'
                    : 'PhraseStatusPill PhraseStatusPill--new';

              return (
                <view key={entry.id} className="LibraryCardWrap">
                  <view className="CatalogCard PhraseCard">
                    <view className="RowBetween">
                      <text className="PhraseCard__sentence">{entry.sentence}</text>
                      <view
                        data-testid={`phrase-tts-${entry.id}`}
                        className="CatalogIconBtn PhraseTtsBtn"
                        bindtap={() => previewAnkiPronunciation(entry.sentence, entry.language)}
                      >
                        <text className="PhraseTtsBtn__text">▶</text>
                      </view>
                    </view>

                    {entry.meaning.length > 0 && (
                      <text className="PhraseCard__meaning">{entry.meaning}</text>
                    )}

                    <view className="PhraseCard__meta">
                      <text className="MutedText">
                        {`${LANGUAGE_MAP[entry.language].label} • ${mediaMeta.label}${entry.sourceTitle ? ` • ${entry.sourceTitle}` : ''}`}
                      </text>
                      {entry.exportedToAnki && (
                        <view className="PhraseAnkiBadge">
                          <text className="PhraseAnkiBadge__text">Anki ✓</text>
                        </view>
                      )}
                    </view>

                    <view className="PhraseCard__footer">
                      <view
                        data-testid={`phrase-status-${entry.id}`}
                        className={statusClass}
                        bindtap={() => store.cyclePhraseEntryStatus(entry.id)}
                      >
                        <text className="PhraseStatusPill__text">
                          {PHRASE_STATUS_LABELS[entry.status]}
                        </text>
                      </view>
                      <view className="CatalogCardTrailing">
                        <view
                          data-testid={`phrase-edit-${entry.id}`}
                          className="CatalogIconBtn"
                          bindtap={() => openEditForm(entry)}
                        >
                          <text className="CatalogIconBtn__text">✎</text>
                        </view>
                        <view
                          data-testid={`phrase-delete-${entry.id}`}
                          className="CatalogIconBtn"
                          bindtap={() => setPendingDelete(entry)}
                        >
                          <text className="CatalogIconBtn__text LibraryDeleteIcon">✕</text>
                        </view>
                      </view>
                    </view>
                  </view>
                </view>
              );
            })
          )}
        </view>
      </scroll-view>

      {formOpen && (
        <view
          className="ModalBackdrop ModalBackdrop--sheet ModalBackdrop--catalog ModalBackdrop--enter"
          bindtap={() => setFormOpen(false)}
        >
          <view
            className="CatalogFormSheet ModalSheet--enter"
            data-testid="phrasebook-form-sheet"
            catchtap={() => {}}
          >
            <view className="BottomSheetHandle" />
            <view className="RowBetween">
              <view className="CatalogFormSheet__headerText">
                <text className="SectionTitle">
                  {editingEntry ? 'Ubah Kalimat' : 'Tambah Kalimat'}
                </text>
                <text className="MutedText">Simpan frasa & putar pelafalan audio TTS</text>
              </view>
              <view className="FilterCloseIconBtn" bindtap={() => setFormOpen(false)}>
                <text className="FilterCloseIconBtn__text">✕</text>
              </view>
            </view>

            <scroll-view scroll-orientation="vertical" className="PaceSheetScroll">
              <view className="CatalogFormFields">
                <view className="EditLogField">
                  <text className="CardLabel">Kalimat / Kosakata</text>
                  <view className="InputWithSuffix">
                    <input
                      key={`phr-sentence-${formKey}`}
                      data-testid="phrasebook-form-sentence"
                      className="InputWithSuffix__input"
                      default-value={sentence}
                      placeholder="Contoh: 一石二鳥"
                      maxlength={180}
                      bindinput={(e) => {
                        setSentence(e.detail.value);
                        if (formError) setFormError('');
                      }}
                    />
                    <view
                      className="InputSuffixIconBtn"
                      bindtap={() =>
                        previewAnkiPronunciation(sentence, editingEntry?.language ?? store.selectedLanguage)
                      }
                    >
                      <text className="PhraseTtsBtn__text">▶</text>
                    </view>
                  </view>
                </view>

                <view className="EditLogField">
                  <text className="CardLabel">Arti / Catatan</text>
                  <textarea
                    key={`phr-meaning-${formKey}`}
                    data-testid="phrasebook-form-meaning"
                    className="InlineNoteArea CatalogFormDescArea"
                    default-value={meaning}
                    placeholder="Tulis arti, nuansa, atau bacaan..."
                    maxlength={220}
                    maxlines={3}
                    bindinput={(e) => setMeaning(e.detail.value)}
                  />
                </view>

                <view className="EditLogField">
                  <text className="CardLabel">Sumber (Opsional)</text>
                  <input
                    key={`phr-source-${formKey}`}
                    className="TextInput"
                    default-value={sourceTitle}
                    placeholder="Contoh: Frieren Ep 3"
                    maxlength={60}
                    bindinput={(e) => setSourceTitle(e.detail.value)}
                  />
                </view>

                <view className="EditLogField">
                  <text className="CardLabel">Status Hafalan</text>
                  <view className="CatalogStatusToggle">
                    {(['new', 'review', 'mastered'] as const).map((st) => (
                      <view
                        key={st}
                        className={
                          status === st
                            ? 'CatalogStatusOption CatalogStatusOption--active'
                            : 'CatalogStatusOption'
                        }
                        bindtap={() => setStatus(st)}
                      >
                        <text
                          className={
                            status === st
                              ? 'CatalogStatusOption__text CatalogStatusOption__text--active'
                              : 'CatalogStatusOption__text'
                          }
                        >
                          {PHRASE_STATUS_LABELS[st]}
                        </text>
                      </view>
                    ))}
                  </view>
                </view>

                <view className="EditLogField">
                  <text className="CardLabel">Jenis Media</text>
                  <view className="CatalogFilterBar">
                    {activeMediaOptions.map((m) => (
                      <view
                        key={m.id}
                        className={
                          media === m.id
                            ? 'CatalogFilterChip CatalogFilterChip--active'
                            : 'CatalogFilterChip'
                        }
                        bindtap={() => setMedia(m.id)}
                      >
                        <text
                          className={
                            media === m.id
                              ? 'CatalogFilterChip__text CatalogFilterChip__text--active'
                              : 'CatalogFilterChip__text'
                          }
                        >
                          {m.title}
                        </text>
                      </view>
                    ))}
                  </view>
                </view>

                {formError.length > 0 && (
                  <text className="AuthFieldError">{formError}</text>
                )}
              </view>
            </scroll-view>

            <view className="ButtonRow CatalogFormActions">
              <view className="SecondaryButton ButtonFlex" bindtap={() => setFormOpen(false)}>
                <text className="SecondaryButton__text">Batal</text>
              </view>
              <view
                data-testid="phrasebook-form-save"
                className="PrimaryButton ButtonFlex"
                bindtap={handleSave}
              >
                <text className="PrimaryButton__text">
                  {editingEntry ? 'Simpan' : 'Tambahkan'}
                </text>
              </view>
            </view>
          </view>
        </view>
      )}

      {pendingDelete && (
        <view
          className="ModalBackdrop ModalBackdrop--center ModalBackdrop--catalog ModalBackdrop--enter"
          bindtap={() => setPendingDelete(null)}
        >
          <view className="CatalogDeleteDialog ConfirmDialog--enter" catchtap={() => {}}>
            <view className="CatalogDeleteDialog__iconWrap">
              <text className="CatalogDeleteDialog__icon">!</text>
            </view>
            <text className="CatalogDeleteDialog__title">Hapus Kalimat?</text>
            <text className="CatalogDeleteDialog__desc">
              {`"${pendingDelete.sentence}" akan dihapus dari Bank Kalimat.`}
            </text>
            <view className="ButtonRow CatalogDeleteDialog__actions">
              <view
                className="SecondaryButton ButtonFlex"
                bindtap={() => setPendingDelete(null)}
              >
                <text className="SecondaryButton__text">Batal</text>
              </view>
              <view
                data-testid="phrasebook-confirm-delete"
                className="DangerButton ButtonFlex"
                bindtap={() => {
                  store.deletePhraseEntry(pendingDelete.id);
                  setPendingDelete(null);
                }}
              >
                <text className="DangerButton__text">Hapus</text>
              </view>
            </view>
          </view>
        </view>
      )}

      {notice && (
        <view
          className={
            notice.tone === 'error' ? 'AppToast AppToast--danger' : 'AppToast AppToast--success'
          }
        >
          <text className="AppToast__text">{notice.text}</text>
        </view>
      )}
    </view>
  );
}
