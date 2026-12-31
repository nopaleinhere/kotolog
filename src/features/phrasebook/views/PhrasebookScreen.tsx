import { useState } from '@lynx-js/react';

import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { ExpandChevron } from '../../../shared/components/ExpandChevron';
import { FormScreen } from '../../../shared/components/FormScreen';
import { IconButton } from '../../../shared/components/IconButton';
import { ToastBanner } from '../../../shared/components/ToastBanner';
import { ToggleSwitch } from '../../../shared/components/ToggleSwitch';
import { formatString, STRINGS } from '../../../shared/locales';
import { Icon } from '../../../shared/components/Icon';
import { VirtualizedList, type VirtualListEntry } from '../../../shared/components/VirtualizedList';
import { LANGUAGE_MAP } from '../../../shared/constants/immersion';
import { resolveMediaMeta } from '../../catalogs/logic/catalogManager';
import { DictionaryLookupSheet } from '../components/DictionaryLookupSheet';
import { FlashcardReviewSheet } from '../components/FlashcardReviewSheet';
import { SubtitleImportSheet } from '../components/SubtitleImportSheet';
import { getDuePhraseCount } from '../logic/flashcardReview';
import { getLocalDateKey } from '../../../shared/services/analytics';
import { PHRASE_STATUS_LABELS } from '../logic/phrasebook';
import { usePhrasebookController } from '../logic/usePhrasebookController';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import type { PhraseMasteryStatus } from '../../../shared/types/immersion';

interface PhrasebookScreenProps {
  store: KotoLogStore;
  onBack: () => void;
}

export function PhrasebookScreen({ store, onBack }: PhrasebookScreenProps) {
  const STATUS_FILTERS: readonly { id: 'all' | PhraseMasteryStatus; label: string }[] = [
    { id: 'all', label: STRINGS.phrasebook.screen.filters.all },
    { id: 'new', label: STRINGS.phrasebook.screen.filters.new },
    { id: 'review', label: STRINGS.phrasebook.screen.filters.review },
    { id: 'mastered', label: STRINGS.phrasebook.screen.filters.mastered },
  ];
  const {
    statusFilter,
    setStatusFilter,
    mediaFilter,
    setMediaFilter,
    scope,
    setScope,
    filterSheetOpen,
    setFilterSheetOpen,
    query,
    setQuery,
    searchKey,
    setSearchKey,
    notice,
    setNotice,
    formOpen,
    setFormOpen,
    editingEntry,
    formKey,
    sentence,
    setSentence,
    meaning,
    setMeaning,
    sourceTitle,
    setSourceTitle,
    media,
    setMedia,
    status,
    setStatus,
    autoAudio,
    setAutoAudio,
    formError,
    setFormError,
    playingTtsKey,
    pendingDelete,
    setPendingDelete,
    lookupTarget,
    setLookupTarget,
    reviewOpen,
    setReviewOpen,
    triggerTtsPreview,
    activeMediaOptions,
    filtered,
    activeFilterLabels,
    activeFilterCount,
    hasActiveFilter,
    resetAllFilters,
    masteredCount,
    openAddForm,
    openEditForm,
    handleSave,
    handleExportCsv,
    handleBatchAnki,
  } = usePhrasebookController(store);

  const backIconColor = store.settings.theme === 'light' ? '#0f172a' : '#f8fafc';
  const editIconColor = store.settings.theme === 'light' ? '#475569' : '#cbd5e1';
  const deleteIconColor = store.settings.theme === 'light' ? '#dc2626' : '#f87171';
  const ttsIdleColor = store.settings.theme === 'light' ? '#0284c7' : '#38bdf8';
  const ttsPlayingColor = store.settings.theme === 'light' ? '#059669' : '#34d399';
  const [subtitleImportOpen, setSubtitleImportOpen] = useState(false);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const todayKey = getLocalDateKey(new Date(), store.settings.endOfDayHour);
  const dueCount = getDuePhraseCount(
    store.phrasebook,
    todayKey,
    scope === 'active' ? store.selectedLanguage : undefined,
  );

  return (
    <view className="SubScreen CatalogScreen" data-testid="phrasebook-screen">
      <view className="SubHeader CatalogHeader">
        <IconButton
          variant="header"
          icon="back"
          iconSize={22}
          iconColor={backIconColor}
          testId="phrasebook-back-btn"
          onPress={onBack}
        />
        <view className="SubPageHeader__titleWrap">
          <text className="SubPageHeader__title">{STRINGS.phrasebook.screen.title}</text>
          <text className="MutedText">
            {formatString(STRINGS.phrasebook.screen.subtitle, {
              count: store.phrasebook.length,
              mastered: masteredCount,
            })}
          </text>
        </view>
        <AppButton
          variant="add"
          prefix="+"
          testId="phrasebook-add-btn"
          label={STRINGS.phrasebook.screen.addBtn}
          onPress={openAddForm}
        />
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

        <view className="PhraseBatchBar__singleRow">
          <AppButton
            variant="primary"
            size="sm"
            flex
            textClassName="PhraseBatchBtn__text"
            testId="phrasebook-review-btn"
            label={
              dueCount > 0
                ? `${STRINGS.phrasebook.screen.reviewBtn} (${dueCount})`
                : STRINGS.phrasebook.screen.reviewBtn
            }
            onPress={() => setReviewOpen(true)}
          />
          <view
            className="PhraseActionsBtn"
            data-testid="phrasebook-actions-btn"
            bindtap={() => setActionsMenuOpen(true)}
          >
            <text className="PhraseActionsBtn__text">
              {STRINGS.phrasebook.screen.actionsBtn}
            </text>
            <ExpandChevron
              expanded={actionsMenuOpen}
              size={11}
              color={store.settings.theme === 'light' ? '#334155' : '#e2e8f0'}
            />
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
          <AppButton
            variant="primary"
            testId="phrasebook-filter-apply-btn"
            label={formatString(STRINGS.phrasebook.screen.applyFilterCount, {
              count: filtered.length,
            })}
            onPress={() => setFilterSheetOpen(false)}
          />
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

      <FormScreen
        visible={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingEntry ? STRINGS.phrasebook.screen.editTitle : STRINGS.phrasebook.screen.addTitle}
        subtitle={STRINGS.phrasebook.ui.simpanFrasaPutarPelafalan}
        testId="phrasebook-form-sheet"
        elevated
        scrollable
        footer={
          <AppButton
            variant="primary"
            testId="phrasebook-form-save"
            label={editingEntry ? STRINGS.phrasebook.screen.saveEdit : STRINGS.phrasebook.screen.saveAdd}
            onPress={handleSave}
          />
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
              <ToggleSwitch
                checked={autoAudio}
                onChange={setAutoAudio}
              />
            </view>
          </view>

          {formError.length > 0 && (
            <text className="AuthFieldError">{formError}</text>
          )}
        </view>
      </FormScreen>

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
        todayKey={todayKey}
        theme={store.settings.theme}
        onRateEntry={(id, patch) => store.updatePhraseEntry(id, patch)}
        onClose={() => setReviewOpen(false)}
      />

      <BottomSheet
        visible={actionsMenuOpen}
        title={STRINGS.phrasebook.screen.actionsSheetTitle}
        subtitle={STRINGS.phrasebook.screen.actionsSheetSubtitle}
        hideCloseButton
        elevated
        onClose={() => setActionsMenuOpen(false)}
        footer={
          <AppButton
            variant="secondary"
            label={STRINGS.common.actions.close}
            onPress={() => setActionsMenuOpen(false)}
          />
        }
      >
        <view className="PhraseActionList">
          <view
            className="PhraseActionRow"
            data-testid="phrasebook-subtitle-import-btn"
            bindtap={() => {
              setActionsMenuOpen(false);
              setSubtitleImportOpen(true);
            }}
          >
            <view className="PhraseActionRow__info">
              <text className="PhraseActionRow__title">
                {STRINGS.phrasebook.subtitleImport.btn}
              </text>
              <text className="MutedText">
                {STRINGS.phrasebook.subtitleImport.sheetSubtitle}
              </text>
            </view>
            <text className="PhraseActionRow__chevron">›</text>
          </view>

          <view
            className="PhraseActionRow"
            data-testid="phrasebook-export-csv-btn"
            bindtap={() => {
              setActionsMenuOpen(false);
              handleExportCsv();
            }}
          >
            <view className="PhraseActionRow__info">
              <text className="PhraseActionRow__title">
                {STRINGS.phrasebook.screen.exportCsvBtn}
              </text>
              <text className="MutedText">{STRINGS.phrasebook.screen.exportCsvDesc}</text>
            </view>
            <text className="PhraseActionRow__chevron">›</text>
          </view>

          <view
            className="PhraseActionRow"
            data-testid="phrasebook-batch-anki-btn"
            bindtap={() => {
              setActionsMenuOpen(false);
              handleBatchAnki();
            }}
          >
            <view className="PhraseActionRow__info">
              <text className="PhraseActionRow__title">
                {STRINGS.phrasebook.ui.batchAnki}
              </text>
              <text className="MutedText">{STRINGS.phrasebook.screen.batchAnkiDesc}</text>
            </view>
            <text className="PhraseActionRow__chevron">›</text>
          </view>
        </view>
      </BottomSheet>

      <SubtitleImportSheet
        visible={subtitleImportOpen}
        store={store}
        onImported={(count) =>
          setNotice({
            tone: 'success',
            text: formatString(STRINGS.phrasebook.subtitleImport.savedToast, { count }),
          })
        }
        onClose={() => setSubtitleImportOpen(false)}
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
