import { useEffect, useMemo, useRef, useState } from '@lynx-js/react';

import { BottomSheet } from '../../../shared/components/BottomSheet';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { ToastBanner } from '../../../shared/components/ToastBanner';
import { formatString, STRINGS } from '../../../shared/locales';
import { Icon } from '../../../shared/components/Icon';
import { VirtualizedList, type VirtualListEntry } from '../../../shared/components/VirtualizedList';
import { LANGUAGE_MAP } from '../../../shared/constants/immersion';
import {
  exportSystemBackupFile,
  previewAnkiPronunciation,
  sendToAnkiDroid,
  useBackDismissable,
} from '../../../shared/hooks/useAndroidBackHandler';
import {
  buildAnkiCardPayload,
  buildDefaultAnkiDeckName,
} from '../../history/logic/ankiMining';
import { resolveMediaMeta } from '../../catalogs/logic/catalogManager';
import { DictionaryLookupSheet } from '../components/DictionaryLookupSheet';
import { FlashcardReviewSheet } from '../components/FlashcardReviewSheet';
import {
  exportPhrasebookToCsv,
  filterPhraseEntries,
  PHRASE_STATUS_LABELS,
} from '../logic/phrasebook';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import type {
  MediaType,
  PhrasebookEntry,
  PhraseMasteryStatus,
} from '../../../shared/types/immersion';

interface PhrasebookScreenProps {
  store: KotoLogStore;
  onBack: () => void;
}

const STATUS_FILTERS: readonly { id: 'all' | PhraseMasteryStatus; label: string }[] = [
  { id: 'all', label: STRINGS.phrasebook.screen.filters.all },
  { id: 'new', label: STRINGS.phrasebook.screen.filters.new },
  { id: 'review', label: STRINGS.phrasebook.screen.filters.review },
  { id: 'mastered', label: STRINGS.phrasebook.screen.filters.mastered },
];

export function PhrasebookScreen({ store, onBack }: PhrasebookScreenProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | PhraseMasteryStatus>('all');
  const [mediaFilter, setMediaFilter] = useState<'all' | MediaType>('all');
  const [scope, setScope] = useState<'active' | 'all'>('active');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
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
  const [autoAudio, setAutoAudio] = useState(true);
  const [formError, setFormError] = useState('');

  const [playingTtsKey, setPlayingTtsKey] = useState<string | null>(null);
  const ttsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [pendingDelete, setPendingDelete] = useState<PhrasebookEntry | null>(null);
  const [lookupTarget, setLookupTarget] = useState<PhrasebookEntry | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  useBackDismissable(Boolean(pendingDelete), () => setPendingDelete(null));

  const backIconColor = store.settings.theme === 'light' ? '#0f172a' : '#f8fafc';
  const editIconColor = store.settings.theme === 'light' ? '#475569' : '#cbd5e1';
  const deleteIconColor = store.settings.theme === 'light' ? '#dc2626' : '#f87171';
  const ttsIdleColor = store.settings.theme === 'light' ? '#0284c7' : '#38bdf8';
  const ttsPlayingColor = store.settings.theme === 'light' ? '#059669' : '#34d399';

  useEffect(() => {
    return () => {
      if (ttsTimerRef.current !== null) {
        clearTimeout(ttsTimerRef.current);
        ttsTimerRef.current = null;
      }
      if (noticeTimerRef.current !== null) {
        clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
    };
  }, []);

  const triggerTtsPreview = (
    key: string,
    text: string,
    language: PhrasebookEntry['language'],
  ) => {
    const clean = text.trim();
    if (!clean) {
      showNotice(STRINGS.phrasebook.screen.emptySentenceTts, 'error');
      return;
    }
    const launched = previewAnkiPronunciation(clean, language);
    if (launched) {
      if (ttsTimerRef.current !== null) {
        clearTimeout(ttsTimerRef.current);
      }
      setPlayingTtsKey(key);
      const durationMs = Math.max(1400, Math.min(4500, clean.length * 140));
      ttsTimerRef.current = setTimeout(() => {
        setPlayingTtsKey(null);
        ttsTimerRef.current = null;
      }, durationMs);
    } else {
      showNotice(STRINGS.phrasebook.screen.ttsAndroidOnly, 'error');
    }
  };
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
        media: mediaFilter,
        status: statusFilter,
      }),
    [store.phrasebook, query, scope, mediaFilter, store.selectedLanguage, statusFilter],
  );

  const activeFilterLabels: string[] = [];
  if (statusFilter !== 'all') activeFilterLabels.push(PHRASE_STATUS_LABELS[statusFilter]);
  if (scope === 'all') activeFilterLabels.push(STRINGS.phrasebook.screen.allLanguages);
  if (mediaFilter !== 'all') {
    activeFilterLabels.push(resolveMediaMeta(mediaFilter, store.mediaTypes).label);
  }
  const activeFilterCount = activeFilterLabels.length;
  const hasActiveFilter = activeFilterCount > 0;

  const resetAllFilters = () => {
    setStatusFilter('all');
    setMediaFilter('all');
    setScope('active');
  };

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
    setAutoAudio(true);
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
    setAutoAudio(entry.autoAudio !== false);
    setFormError('');
    setFormKey((k) => k + 1);
    setFormOpen(true);
  };

  const handleSave = () => {
    const cleanSentence = sentence.trim();
    if (!cleanSentence) {
      setFormError(STRINGS.phrasebook.screen.sentenceRequired);
      return;
    }
    if (editingEntry) {
      store.updatePhraseEntry(editingEntry.id, {
        sentence: cleanSentence,
        meaning,
        sourceTitle,
        media,
        status,
        autoAudio,
      });
    } else {
      store.addPhraseEntry({
        sentence: cleanSentence,
        meaning,
        language: store.selectedLanguage,
        media,
        sourceTitle,
        status,
        autoAudio,
      });
    }
    setFormOpen(false);
    setEditingEntry(null);
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      showNotice(STRINGS.phrasebook.screen.exportEmpty, 'error');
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
        ? formatString(STRINGS.phrasebook.screen.exportPreparing, { count: filtered.length })
        : STRINGS.phrasebook.screen.exportAndroidOnly,
      ok ? 'success' : 'error',
    );
  };

  const handleBatchAnki = () => {
    const candidates = filtered.filter((e) => !e.exportedToAnki);
    const list = candidates.length > 0 ? candidates : filtered;
    if (list.length === 0) {
      showNotice(STRINGS.phrasebook.screen.batchEmpty, 'error');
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
        entry.autoAudio !== false,
        payload.front,
      );
      if (ok) {
        sentCount += 1;
        sentIds.push(entry.id);
      }
    }
    if (sentIds.length > 0) {
      store.markPhraseEntriesExported(sentIds);
      showNotice(
        formatString(STRINGS.phrasebook.screen.batchSending, { count: sentCount }),
        'success',
      );
    } else {
      showNotice(STRINGS.phrasebook.screen.batchAndroidOnly, 'error');
    }
  };

  return (
    <view className="SubScreen CatalogScreen" data-testid="phrasebook-screen">
      <view className="SubHeader CatalogHeader">
        <view className="IconButton" data-testid="phrasebook-back-btn" bindtap={onBack}>
          <Icon name="back" size={22} color={backIconColor} />
        </view>
        <view className="SubPageHeader__titleWrap">
          <text className="SubPageHeader__title">{STRINGS.phrasebook.screen.title}</text>
          <text className="MutedText">
            {formatString(STRINGS.phrasebook.screen.subtitle, {
              count: store.phrasebook.length,
              mastered: masteredCount,
            })}
          </text>
        </view>
        <view data-testid="phrasebook-add-btn" className="CatalogAddBtn" bindtap={openAddForm}>
          <text className="CatalogAddBtn__plus">+</text>
          <text className="CatalogAddBtn__text">{STRINGS.phrasebook.screen.addBtn}</text>
        </view>
      </view>

      <view className="CatalogControls">
        <view className="CatalogSearchFilterRow">
          <view className="InputWithSuffix CatalogSearchWrap">
            <input
              key={`phr-search-${searchKey}`}
              data-testid="phrasebook-search-input"
              className="InputWithSuffix__input"
              default-value={query}
              placeholder={STRINGS.phrasebook.screen.searchPlaceholder}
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

          <view
            data-testid="phrasebook-filter-open-btn"
            className={
              hasActiveFilter
                ? 'FilterTriggerButton FilterTriggerButton--active'
                : 'FilterTriggerButton'
            }
            bindtap={() => setFilterSheetOpen(true)}
          >
            <text
              className={
                hasActiveFilter
                  ? 'FilterTriggerButton__text FilterTriggerButton__text--active'
                  : 'FilterTriggerButton__text'
              }
            >
              {hasActiveFilter
                ? formatString(STRINGS.phrasebook.screen.filterBtnActive, {
                    count: activeFilterCount,
                  })
                : STRINGS.phrasebook.screen.filterBtn}
            </text>
          </view>
        </view>

        {hasActiveFilter && (
          <view className="ActiveFilterBar">
            <view className="ActiveFilterBar__tags">
              {activeFilterLabels.map((lbl) => (
                <view key={lbl} className="ActiveFilterTag">
                  <text className="ActiveFilterTag__text">{lbl}</text>
                </view>
              ))}
            </view>
            <view data-testid="phrasebook-filter-reset" bindtap={resetAllFilters}>
              <text className="LinkText">{STRINGS.phrasebook.ui.reset}</text>
            </view>
          </view>
        )}

        <view className="PhraseBatchBar">
          <view
            data-testid="phrasebook-review-btn"
            className="PrimaryButton PhraseBatchBtn PhraseBatchBtn--full"
            bindtap={() => setReviewOpen(true)}
          >
            <text className="PrimaryButton__text PhraseBatchBtn__text">
              {STRINGS.phrasebook.screen.reviewBtn}
            </text>
          </view>
          <view className="PhraseBatchBar__row">
            <view
              data-testid="phrasebook-export-csv-btn"
              className="SecondaryButton ButtonFlex PhraseBatchBtn"
              bindtap={handleExportCsv}
            >
              <text className="SecondaryButton__text PhraseBatchBtn__text">
                {STRINGS.phrasebook.screen.exportCsvBtn}
              </text>
            </view>
            <view
              data-testid="phrasebook-batch-anki-btn"
              className="SecondaryButton ButtonFlex PhraseBatchBtn"
              bindtap={handleBatchAnki}
            >
              <text className="SecondaryButton__text PhraseBatchBtn__text">
                {STRINGS.phrasebook.ui.batchAnki}
              </text>
            </view>
          </view>
        </view>
      </view>

      {filtered.length === 0 ? (
        <scroll-view scroll-orientation="vertical" className="CatalogListScroll">
          <view className="CatalogList">
            <view className="CatalogEmptyCard">
              <view className="CatalogEmptyIcon">
                <text className="CatalogEmptyIcon__text">{STRINGS.phrasebook.ui.aa}</text>
              </view>
              <text className="CatalogEmptyTitle">{STRINGS.phrasebook.ui.bankKalimatMasihKosong}</text>
              <text className="CatalogEmptyDesc">{STRINGS.phrasebook.ui.simpanKosakataAtauKalimat}</text>
              <view className="CatalogEmptyBtn" bindtap={openAddForm}>
                <text className="CatalogEmptyBtn__text">{STRINGS.phrasebook.ui.tambahKalimat}</text>
              </view>
            </view>
          </view>
        </scroll-view>
      ) : (
        <VirtualizedList
          className="VirtualList VirtualList--catalog"
          items={[
            ...filtered.map<VirtualListEntry>((entry, idx) => {
              const mediaMeta = resolveMediaMeta(entry.media, store.mediaTypes);
              const statusClass =
                entry.status === 'mastered'
                  ? 'PhraseStatusPill PhraseStatusPill--mastered'
                  : entry.status === 'review'
                    ? 'PhraseStatusPill PhraseStatusPill--review'
                    : 'PhraseStatusPill PhraseStatusPill--new';

              return {
                key: entry.id,
                className:
                  idx === 0 ? 'VirtualListItem VirtualListItem--catalogFirst' : 'VirtualListItem',
                node: (
                  <view className="LibraryCardWrap">
                    <view className="CatalogCard PhraseCard">
                      <view className="PhraseCard__hero">
                        <text className="PhraseCard__sentence">{entry.sentence}</text>
                        <view
                          data-testid={`phrase-tts-${entry.id}`}
                          className={
                            playingTtsKey === entry.id
                              ? 'CatalogIconBtn PhraseTtsBtn TtsPlayBtn--playing'
                              : 'CatalogIconBtn PhraseTtsBtn'
                          }
                          bindtap={() => triggerTtsPreview(entry.id, entry.sentence, entry.language)}
                        >
                          <Icon
                            name={playingTtsKey === entry.id ? 'pause' : 'play'}
                            size={14}
                            color={playingTtsKey === entry.id ? ttsPlayingColor : ttsIdleColor}
                          />
                        </view>
                      </view>

                      {entry.meaning.length > 0 && (
                        <text className="PhraseCard__meaning">{entry.meaning}</text>
                      )}

                      <view className="PhraseCard__meta">
                        <text className="MutedText">
                          {`${LANGUAGE_MAP[entry.language].label} • ${mediaMeta.label}${entry.sourceTitle ? ` • ${entry.sourceTitle}` : ''}`}
                        </text>
                      </view>

                      <view className="PhraseCard__footer">
                        <view className="PhraseCard__badges">
                          <view
                            data-testid={`phrase-status-${entry.id}`}
                            className={statusClass}
                            bindtap={() => store.cyclePhraseEntryStatus(entry.id)}
                          >
                            <text className="PhraseStatusPill__text">
                              {PHRASE_STATUS_LABELS[entry.status]}
                            </text>
                          </view>
                          {entry.exportedToAnki && (
                            <view className="PhraseAnkiBadge">
                              <text className="PhraseAnkiBadge__text">{STRINGS.phrasebook.ui.anki}</text>
                            </view>
                          )}
                        </view>
                        <view className="CatalogCardTrailing">
                          <view
                            data-testid={`phrase-lookup-${entry.id}`}
                            className="PhraseLookupBtn"
                            bindtap={() => setLookupTarget(entry)}
                          >
                            <text className="PhraseLookupBtn__text">
                              {STRINGS.phrasebook.screen.lookupBtn}
                            </text>
                          </view>
                          <view
                            data-testid={`phrase-edit-${entry.id}`}
                            className="CatalogIconBtn"
                            bindtap={() => openEditForm(entry)}
                          >
                            <Icon name="edit" size={15} color={editIconColor} />
                          </view>
                          <view
                            data-testid={`phrase-delete-${entry.id}`}
                            className="CatalogIconBtn"
                            bindtap={() => setPendingDelete(entry)}
                          >
                            <Icon name="trash" size={15} color={deleteIconColor} />
                          </view>
                        </view>
                      </view>
                    </view>
                  </view>
                ),
              };
            }),
            { key: '__bottom__', className: 'VirtualListSpacer--catalog', node: null },
          ]}
        />
      )}

      {/* Bottom Sheet Filter Bank Kalimat */}
      <BottomSheet
        visible={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title={STRINGS.phrasebook.ui.filterBankKalimat}
        testId="phrasebook-filter-sheet"
        elevated
        scrollable
        headerRight={
          <view className="FilterBottomSheet__headerRight">
            {hasActiveFilter && (
              <view className="FilterResetPill" bindtap={resetAllFilters}>
                <text className="FilterResetPill__text">{STRINGS.phrasebook.ui.reset}</text>
              </view>
            )}
            <view className="FilterCloseIconBtn" bindtap={() => setFilterSheetOpen(false)}>
              <text className="FilterCloseIconBtn__text">✕</text>
            </view>
          </view>
        }
        footer={
          <view
            data-testid="phrasebook-filter-apply-btn"
            className="PrimaryButton"
            bindtap={() => setFilterSheetOpen(false)}
          >
            <text className="PrimaryButton__text">
              {formatString(STRINGS.phrasebook.screen.applyFilterCount, {
                count: filtered.length,
              })}
            </text>
          </view>
        }
      >
        <view className="FilterBottomSheet__content">
          <view className="FilterSection FilterGroupCard">
            <text className="FilterSection__title">{STRINGS.phrasebook.ui.statusHafalan}</text>
            <view className="ChipGrid">
              {STATUS_FILTERS.map((opt) => (
                <view
                  key={opt.id}
                  data-testid={`phrasebook-filter-${opt.id}`}
                  className={statusFilter === opt.id ? 'Chip Chip--active' : 'Chip'}
                  bindtap={() => setStatusFilter(opt.id)}
                >
                  <text
                    className={
                      statusFilter === opt.id ? 'Chip__text Chip__text--active' : 'Chip__text'
                    }
                  >
                    {opt.label}
                  </text>
                </view>
              ))}
            </view>
          </view>

          <view className="FilterSection FilterGroupCard">
            <text className="FilterSection__title">{STRINGS.phrasebook.ui.cakupanBahasa}</text>
            <view className="ChipGrid">
              <view
                className={scope === 'active' ? 'Chip Chip--active' : 'Chip'}
                bindtap={() => setScope('active')}
              >
                <text
                  className={scope === 'active' ? 'Chip__text Chip__text--active' : 'Chip__text'}
                >
                  {LANGUAGE_MAP[store.selectedLanguage].label}
                </text>
              </view>
              <view
                className={scope === 'all' ? 'Chip Chip--active' : 'Chip'}
                bindtap={() => setScope('all')}
              >
                <text
                  className={scope === 'all' ? 'Chip__text Chip__text--active' : 'Chip__text'}
                >{STRINGS.phrasebook.ui.semuaBahasa}</text>
              </view>
            </view>
          </view>

          <view className="FilterSection FilterGroupCard">
            <text className="FilterSection__title">{STRINGS.phrasebook.ui.jenisMedia}</text>
            <view className="ChipGrid">
              <view
                className={mediaFilter === 'all' ? 'Chip Chip--active' : 'Chip'}
                bindtap={() => setMediaFilter('all')}
              >
                <text
                  className={
                    mediaFilter === 'all' ? 'Chip__text Chip__text--active' : 'Chip__text'
                  }
                >{STRINGS.phrasebook.ui.semua}</text>
              </view>
              {activeMediaOptions.map((m) => (
                <view
                  key={m.id}
                  className={mediaFilter === m.id ? 'Chip Chip--active' : 'Chip'}
                  bindtap={() => setMediaFilter(m.id)}
                >
                  <text
                    className={
                      mediaFilter === m.id ? 'Chip__text Chip__text--active' : 'Chip__text'
                    }
                  >
                    {m.title}
                  </text>
                </view>
              ))}
            </view>
          </view>
        </view>
      </BottomSheet>

      <BottomSheet
        visible={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingEntry ? STRINGS.phrasebook.screen.editTitle : STRINGS.phrasebook.screen.addTitle}
        subtitle={STRINGS.phrasebook.ui.simpanFrasaPutarPelafalan}
        testId="phrasebook-form-sheet"
        elevated
        scrollable
        footer={
          <>
            <view className="SecondaryButton" bindtap={() => setFormOpen(false)}>
              <text className="SecondaryButton__text">{STRINGS.phrasebook.ui.batal}</text>
            </view>
            <view
              data-testid="phrasebook-form-save"
              className="PrimaryButton"
              bindtap={handleSave}
            >
              <text className="PrimaryButton__text">
                {editingEntry ? STRINGS.phrasebook.screen.saveEdit : STRINGS.phrasebook.screen.saveAdd}
              </text>
            </view>
          </>
        }
      >
        <view className="EditLogSheet__content">
          {/* Card 1: Kalimat & Arti */}
          <view className="EditLogCard">
            <view className="EditLogField">
              <text className="CardLabel">{STRINGS.phrasebook.ui.kalimatKosakata}</text>
              <view className="InputWithSuffix">
                <input
                  key={`phr-sentence-${formKey}`}
                  data-testid="phrasebook-form-sentence"
                  className="InputWithSuffix__input"
                  default-value={sentence}
                  placeholder={STRINGS.phrasebook.ui.contoh}
                  maxlength={180}
                  bindinput={(e) => {
                    setSentence(e.detail.value);
                    if (formError) setFormError('');
                  }}
                />
                <view
                  data-testid="phrasebook-form-tts-btn"
                  className={
                    playingTtsKey === '__form__'
                      ? 'InputSuffixIconBtn TtsPlayBtn--playing'
                      : 'InputSuffixIconBtn'
                  }
                  bindtap={() =>
                    triggerTtsPreview(
                      '__form__',
                      sentence,
                      editingEntry?.language ?? store.selectedLanguage,
                    )
                  }
                >
                  <Icon
                    name={playingTtsKey === '__form__' ? 'pause' : 'play'}
                    size={14}
                    color={playingTtsKey === '__form__' ? ttsPlayingColor : ttsIdleColor}
                  />
                </view>
              </view>
            </view>

            <view className="EditLogDivider" />

            <view className="EditLogField">
              <text className="CardLabel">{STRINGS.phrasebook.ui.artiCatatan}</text>
              <textarea
                key={`phr-meaning-${formKey}`}
                data-testid="phrasebook-form-meaning"
                className="InlineNoteArea CatalogFormDescArea"
                default-value={meaning}
                placeholder={STRINGS.phrasebook.ui.tulisArtiNuansaAtau}
                maxlength={220}
                maxlines={3}
                bindinput={(e) => setMeaning(e.detail.value)}
              />
            </view>
          </view>

          {/* Card 2: Status Hafalan */}
          <view className="EditLogCard">
            <view className="EditLogField">
              <text className="CardLabel">{STRINGS.phrasebook.ui.statusHafalan}</text>
              <view className="FormStatusRow">
                {([
                  { id: 'new', tone: 'slate' },
                  { id: 'review', tone: 'amber' },
                  { id: 'mastered', tone: 'emerald' },
                ] as const).map((opt) => (
                  <view
                    key={opt.id}
                    className={
                      status === opt.id
                        ? `FormStatusPill FormStatusPill--${opt.tone}`
                        : 'FormStatusPill'
                    }
                    bindtap={() => setStatus(opt.id)}
                  >
                    <text className="FormStatusPill__text">
                      {PHRASE_STATUS_LABELS[opt.id]}
                    </text>
                  </view>
                ))}
              </view>
            </view>
          </view>

          {/* Card 3: Sumber & Jenis Media */}
          <view className="EditLogCard">
            <view className="EditLogField">
              <text className="CardLabel">{STRINGS.phrasebook.ui.sumberOpsional}</text>
              <input
                key={`phr-source-${formKey}`}
                className="TextInput"
                default-value={sourceTitle}
                placeholder={STRINGS.phrasebook.ui.contohFrierenEp3}
                maxlength={60}
                bindinput={(e) => setSourceTitle(e.detail.value)}
              />
            </view>

            <view className="EditLogDivider" />

            <view className="EditLogField">
              <text className="CardLabel">{STRINGS.phrasebook.ui.jenisMedia}</text>
              <view className="ChipGrid">
                {activeMediaOptions.map((m) => (
                  <view
                    key={m.id}
                    className={media === m.id ? 'Chip Chip--active' : 'Chip'}
                    bindtap={() => setMedia(m.id)}
                  >
                    <text
                      className={media === m.id ? 'Chip__text Chip__text--active' : 'Chip__text'}
                    >
                      {m.title}
                    </text>
                  </view>
                ))}
              </view>
            </view>
          </view>

          {/* Card 4: Auto Audio TTS (Paling Bawah) */}
          <view className="EditLogCard">
            <view
              data-testid="phrasebook-auto-audio-toggle"
              className="AnkiAudioRow AnkiAudioRow--card"
              bindtap={() => setAutoAudio((v) => !v)}
            >
              <view className="AnkiAudioRow__info">
                <text className="AnkiAudioRow__title">{STRINGS.phrasebook.ui.autoGenerateSuaraPengucapan}</text>
                <text className="MutedText">{STRINGS.phrasebook.ui.otomatisSertakanAudioTts}</text>
              </view>
              <view className={autoAudio ? 'SwitchTrack SwitchTrack--on' : 'SwitchTrack'}>
                <view className={autoAudio ? 'SwitchThumb SwitchThumb--on' : 'SwitchThumb'} />
              </view>
            </view>
          </view>

          {formError.length > 0 && (
            <text className="AuthFieldError">{formError}</text>
          )}
        </view>
      </BottomSheet>

      <ConfirmDialog
        visible={Boolean(pendingDelete)}
        title={STRINGS.phrasebook.screen.deleteDialogTitle}
        description={
          pendingDelete
            ? formatString(STRINGS.phrasebook.screen.deleteDialogDesc, {
                sentence: pendingDelete.sentence,
              })
            : ''
        }
        confirmLabel={STRINGS.common.actions.delete}
        cancelLabel={STRINGS.common.actions.cancel}
        tone="danger"
        confirmTestId="phrasebook-confirm-delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            store.deletePhraseEntry(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
      />

      <FlashcardReviewSheet
        visible={reviewOpen}
        entries={store.phrasebook}
        language={scope === 'active' ? store.selectedLanguage : undefined}
        theme={store.settings.theme}
        onRateEntry={(id, nextStatus) => store.updatePhraseEntry(id, { status: nextStatus })}
        onClose={() => setReviewOpen(false)}
      />

      <DictionaryLookupSheet
        visible={Boolean(lookupTarget)}
        initialQuery={lookupTarget?.sentence ?? ''}
        language={lookupTarget?.language ?? store.selectedLanguage}
        onClose={() => setLookupTarget(null)}
      />

      <ToastBanner toast={notice} />
    </view>
  );
}
