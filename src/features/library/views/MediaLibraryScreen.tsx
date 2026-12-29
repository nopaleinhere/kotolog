import { useMemo, useState } from '@lynx-js/react';

import { BottomSheet } from '../../../shared/components/BottomSheet';
import { Icon } from '../../../shared/components/Icon';
import { ProgressBar } from '../../../shared/components/ProgressBar';
import { VirtualizedList, type VirtualListEntry } from '../../../shared/components/VirtualizedList';
import { useBackDismissable } from '../../../shared/hooks/useAndroidBackHandler';
import { LANGUAGE_MAP } from '../../../shared/constants/immersion';
import { formatDuration } from '../../../shared/services/analytics';
import { resolveCategoryMeta, resolveMediaMeta } from '../../catalogs/logic/catalogManager';
import {
  computeLibraryItemStats,
  filterLibraryItems,
  LIBRARY_STATUS_LABELS,
} from '../logic/mediaLibrary';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import type {
  ImmersionCategory,
  LibraryItemStatus,
  MediaLibraryItem,
  MediaType,
} from '../../../shared/types/immersion';
import { formatString, STRINGS } from '../../../shared/locales';

interface MediaLibraryScreenProps {
  store: KotoLogStore;
  onBack: () => void;
  onStartTimerForItem: (item: MediaLibraryItem) => void;
}

const STATUS_FILTERS: readonly { id: 'all' | LibraryItemStatus; label: string }[] = [
  { id: 'all', label: STRINGS.library.filters.all },
  { id: 'ongoing', label: STRINGS.library.filters.ongoing },
  { id: 'completed', label: STRINGS.library.filters.completed },
  { id: 'paused', label: STRINGS.library.filters.paused },
];

export function MediaLibraryScreen({
  store,
  onBack,
  onStartTimerForItem,
}: MediaLibraryScreenProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | LibraryItemStatus>('all');
  const [mediaFilter, setMediaFilter] = useState<'all' | MediaType>('all');
  const [scope, setScope] = useState<'active' | 'all'>('active');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searchKey, setSearchKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MediaLibraryItem | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [title, setTitle] = useState('');
  const [media, setMedia] = useState<MediaType>('anime');
  const [category, setCategory] = useState<ImmersionCategory>('listening_active');
  const [status, setStatus] = useState<LibraryItemStatus>('ongoing');
  const [unitLabel, setUnitLabel] = useState('Ep');
  const [totalUnits, setTotalUnits] = useState('');
  const [completedUnits, setCompletedUnits] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const [pendingDelete, setPendingDelete] = useState<MediaLibraryItem | null>(null);
  useBackDismissable(Boolean(pendingDelete), () => setPendingDelete(null));

  const backIconColor = store.settings.theme === 'light' ? '#0f172a' : '#f8fafc';
  const editIconColor = store.settings.theme === 'light' ? '#475569' : '#cbd5e1';
  const deleteIconColor = store.settings.theme === 'light' ? '#dc2626' : '#f87171';
  const activeMediaOptions = useMemo(
    () => store.mediaTypes.filter((m) => m.status === 'active').slice(0, 8),
    [store.mediaTypes],
  );
  const activeCategoryOptions = useMemo(
    () => store.refoldCategories.filter((c) => c.status === 'active').slice(0, 6),
    [store.refoldCategories],
  );

  const filtered = useMemo(
    () =>
      filterLibraryItems(
        store.mediaLibrary,
        statusFilter,
        query,
        scope === 'active' ? store.selectedLanguage : 'all',
      ).filter((item) => mediaFilter === 'all' || item.media === mediaFilter),
    [store.mediaLibrary, statusFilter, mediaFilter, query, scope, store.selectedLanguage],
  );

  const activeFilterLabels: string[] = [];
  if (statusFilter !== 'all') activeFilterLabels.push(LIBRARY_STATUS_LABELS[statusFilter]);
  if (scope === 'all') activeFilterLabels.push(STRINGS.library.filters.allLanguages);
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

  const ongoingCount = useMemo(
    () => store.mediaLibrary.filter((it) => it.status === 'ongoing').length,
    [store.mediaLibrary],
  );

  const openAddForm = () => {
    setEditingItem(null);
    setTitle('');
    setMedia(store.selectedMedia);
    setCategory(store.selectedCategory);
    setStatus('ongoing');
    setUnitLabel('Ep');
    setTotalUnits('');
    setCompletedUnits('');
    setNotes('');
    setFormError('');
    setFormKey((k) => k + 1);
    setFormOpen(true);
  };

  const openEditForm = (item: MediaLibraryItem) => {
    setEditingItem(item);
    setTitle(item.title);
    setMedia(item.media);
    setCategory(item.category);
    setStatus(item.status);
    setUnitLabel(item.unitLabel ?? 'Ep');
    setTotalUnits(item.totalUnits !== undefined ? String(item.totalUnits) : '');
    setCompletedUnits(item.completedUnits !== undefined ? String(item.completedUnits) : '');
    setNotes(item.notes ?? '');
    setFormError('');
    setFormKey((k) => k + 1);
    setFormOpen(true);
  };

  const handleSave = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError(STRINGS.library.form.titleRequired);
      return;
    }
    const parsedTotal = totalUnits.trim().length > 0 ? Number(totalUnits) : undefined;
    const parsedDone = completedUnits.trim().length > 0 ? Number(completedUnits) : undefined;
    if (parsedTotal !== undefined && (!Number.isFinite(parsedTotal) || parsedTotal <= 0)) {
      setFormError(STRINGS.library.form.invalidTotalUnits);
      return;
    }

    if (editingItem) {
      store.updateLibraryItem(editingItem.id, {
        title: cleanTitle,
        media,
        category,
        status,
        unitLabel: unitLabel.trim() || undefined,
        totalUnits: parsedTotal,
        completedUnits: parsedDone ?? (parsedTotal !== undefined ? 0 : undefined),
        notes,
      });
    } else {
      store.addLibraryItem({
        title: cleanTitle,
        language: store.selectedLanguage,
        media,
        category,
        status,
        unitLabel: unitLabel.trim() || undefined,
        totalUnits: parsedTotal,
        completedUnits: parsedDone ?? (parsedTotal !== undefined ? 0 : undefined),
        notes,
      });
    }
    setFormOpen(false);
    setEditingItem(null);
  };

  return (
    <view className="SubScreen CatalogScreen" data-testid="media-library-screen">
      <view className="SubHeader CatalogHeader">
        <view className="IconButton" data-testid="library-back-btn" bindtap={onBack}>
          <Icon name="back" size={22} color={backIconColor} />
        </view>
        <view className="SubPageHeader__titleWrap">
          <text className="SubPageHeader__title">{STRINGS.library.ui.pustakaKonten}</text>
          <text className="MutedText">
            {formatString(STRINGS.library.header.summary, {
              total: store.mediaLibrary.length,
              ongoing: ongoingCount,
            })}
          </text>
        </view>
        <view data-testid="library-add-btn" className="CatalogAddBtn" bindtap={openAddForm}>
          <text className="CatalogAddBtn__plus">+</text>
          <text className="CatalogAddBtn__text">{STRINGS.library.ui.tambah}</text>
        </view>
      </view>

      <view className="CatalogControls">
        <view className="CatalogSearchFilterRow">
          <view className="InputWithSuffix CatalogSearchWrap">
            <input
              key={`lib-search-${searchKey}`}
              data-testid="library-search-input"
              className="InputWithSuffix__input"
              default-value={query}
              placeholder={STRINGS.library.ui.cariJudulAnimeBuku}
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
            data-testid="library-filter-open-btn"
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
                ? formatString(STRINGS.library.filters.filterWithCount, {
                    count: activeFilterCount,
                  })
                : STRINGS.library.filters.filter}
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
            <view data-testid="library-filter-reset" bindtap={resetAllFilters}>
              <text className="LinkText">{STRINGS.library.ui.reset}</text>
            </view>
          </view>
        )}
      </view>

      {filtered.length === 0 ? (
        <scroll-view scroll-orientation="vertical" className="CatalogListScroll">
          <view className="CatalogList">
            <view className="CatalogEmptyCard">
              <view className="CatalogEmptyIcon">
                <text className="CatalogEmptyIcon__text">▤</text>
              </view>
              <text className="CatalogEmptyTitle">{STRINGS.library.ui.pustakaMasihKosong}</text>
              <text className="CatalogEmptyDesc">{STRINGS.library.ui.simpanSeriAnimePodcast}</text>
              <view className="CatalogEmptyBtn" bindtap={openAddForm}>
                <text className="CatalogEmptyBtn__text">{STRINGS.library.ui.tambahSeri}</text>
              </view>
            </view>
          </view>
        </scroll-view>
      ) : (
        <VirtualizedList
          className="VirtualList VirtualList--catalog"
          items={[
            ...filtered.map<VirtualListEntry>((item, idx) => {
              const stats = computeLibraryItemStats(item, store.logs);
              const mediaMeta = resolveMediaMeta(item.media, store.mediaTypes);
              const catMeta = resolveCategoryMeta(item.category, store.refoldCategories);
              const hasUnits = typeof item.totalUnits === 'number' && item.totalUnits > 0;
              const unitPct = hasUnits
                ? Math.min(100, Math.round(((item.completedUnits ?? 0) / (item.totalUnits ?? 1)) * 100))
                : 0;
              const statusClass =
                item.status === 'completed'
                  ? 'LibraryStatusPill LibraryStatusPill--done'
                  : item.status === 'paused'
                    ? 'LibraryStatusPill LibraryStatusPill--paused'
                    : 'LibraryStatusPill LibraryStatusPill--ongoing';

              return {
                key: item.id,
                className:
                  idx === 0 ? 'VirtualListItem VirtualListItem--catalogFirst' : 'VirtualListItem',
                node: (
                  <view className="LibraryCardWrap">
                    <view className="CatalogCard LibraryCard">
                      <view className="RowBetween">
                        <view className="LibraryCard__head">
                          <view
                            className="CatalogColorBar"
                            style={{ backgroundColor: catMeta.color }}
                          />
                          <view className="CatalogCard__texts">
                            <text className="CatalogCard__title">{item.title}</text>
                            <text className="MutedText">
                              {`${LANGUAGE_MAP[item.language].label} • ${mediaMeta.label}`}
                            </text>
                          </view>
                        </view>
                        <view className={statusClass}>
                          <text className="LibraryStatusPill__text">
                            {LIBRARY_STATUS_LABELS[item.status]}
                          </text>
                        </view>
                      </view>

                      <view className="LibraryMetaRow">
                        <text className="LibraryDurationText">
                          {formatString(STRINGS.library.card.durationCollected, {
                            duration: formatDuration(stats.totalMinutes),
                          })}
                        </text>
                        <text className="MutedText">
                          {formatString(STRINGS.library.card.sessionCount, {
                            count: stats.sessionCount,
                          })}
                        </text>
                      </view>

                      {hasUnits && (
                        <view className="LibraryProgressWrap">
                          <view className="RowBetween">
                            <text className="MutedText">
                              {`${item.unitLabel ?? 'Ep'} ${item.completedUnits ?? 0} / ${item.totalUnits} (${unitPct}%)`}
                            </text>
                            {(item.completedUnits ?? 0) < (item.totalUnits ?? 0) && (
                              <view
                                data-testid={`library-inc-${item.id}`}
                                className="LibraryIncBtn"
                                bindtap={() => store.incrementLibraryUnit(item.id)}
                              >
                                <text className="LibraryIncBtn__text">+1</text>
                              </view>
                            )}
                          </view>
                          <ProgressBar
                            percentage={unitPct}
                            color={unitPct >= 100 ? '#34D399' : '#38BDF8'}
                          />
                        </view>
                      )}

                      {item.notes && item.notes.length > 0 && (
                        <text className="CatalogCard__desc">{item.notes}</text>
                      )}

                      <view className="LibraryActionsRow">
                        <view
                          data-testid={`library-start-${item.id}`}
                          className="PrimaryButton LibraryStartBtn"
                          bindtap={() => onStartTimerForItem(item)}
                        >
                          <text className="PrimaryButton__text">{STRINGS.library.ui.mulaiTimer}</text>
                        </view>
                        <view
                          data-testid={`library-edit-${item.id}`}
                          className="CatalogIconBtn"
                          bindtap={() => openEditForm(item)}
                        >
                          <Icon name="edit" size={15} color={editIconColor} />
                        </view>
                        <view
                          data-testid={`library-delete-${item.id}`}
                          className="CatalogIconBtn"
                          bindtap={() => setPendingDelete(item)}
                        >
                          <Icon name="trash" size={15} color={deleteIconColor} />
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

      {/* Bottom Sheet Filter Pustaka */}
      <BottomSheet
        visible={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title={STRINGS.library.ui.filterPustaka}
        testId="library-filter-sheet"
        elevated
        scrollable
        headerRight={
          <view className="FilterBottomSheet__headerRight">
            {hasActiveFilter && (
              <view className="FilterResetPill" bindtap={resetAllFilters}>
                <text className="FilterResetPill__text">{STRINGS.library.ui.reset}</text>
              </view>
            )}
            <view className="FilterCloseIconBtn" bindtap={() => setFilterSheetOpen(false)}>
              <text className="FilterCloseIconBtn__text">✕</text>
            </view>
          </view>
        }
        footer={
          <view
            data-testid="library-filter-apply-btn"
            className="PrimaryButton"
            bindtap={() => setFilterSheetOpen(false)}
          >
            <text className="PrimaryButton__text">
              {formatString(STRINGS.library.filters.applyWithCount, {
                count: filtered.length,
              })}
            </text>
          </view>
        }
      >
        <view className="FilterBottomSheet__content">
          <view className="FilterSection FilterGroupCard">
            <text className="FilterSection__title">{STRINGS.library.ui.statusSeri}</text>
            <view className="ChipGrid">
              {STATUS_FILTERS.map((opt) => (
                <view
                  key={opt.id}
                  data-testid={`library-filter-${opt.id}`}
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
            <text className="FilterSection__title">{STRINGS.library.ui.cakupanBahasa}</text>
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
                >{STRINGS.library.ui.semuaBahasa}</text>
              </view>
            </view>
          </view>

          <view className="FilterSection FilterGroupCard">
            <text className="FilterSection__title">{STRINGS.library.ui.jenisMedia}</text>
            <view className="ChipGrid">
              <view
                className={mediaFilter === 'all' ? 'Chip Chip--active' : 'Chip'}
                bindtap={() => setMediaFilter('all')}
              >
                <text
                  className={
                    mediaFilter === 'all' ? 'Chip__text Chip__text--active' : 'Chip__text'
                  }
                >{STRINGS.library.ui.semua}</text>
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
        title={editingItem ? STRINGS.library.form.editTitle : STRINGS.library.form.addTitle}
        subtitle={STRINGS.library.ui.judulDicocokkanOtomatisDengan}
        testId="library-form-sheet"
        elevated
        scrollable
        footer={
          <>
            <view className="SecondaryButton" bindtap={() => setFormOpen(false)}>
              <text className="SecondaryButton__text">{STRINGS.library.ui.batal}</text>
            </view>
            <view
              data-testid="library-form-save"
              className="PrimaryButton"
              bindtap={handleSave}
            >
              <text className="PrimaryButton__text">
                {editingItem ? STRINGS.library.form.saveEdit : STRINGS.library.form.saveAdd}
              </text>
            </view>
          </>
        }
      >
        <view className="EditLogSheet__content">
          {/* Card 1: Identitas & Status */}
          <view className="EditLogCard">
            <view className="EditLogField">
              <text className="CardLabel">{STRINGS.library.ui.judulSeriKonten}</text>
              <input
                key={`lib-title-${formKey}`}
                data-testid="library-form-title"
                className="TextInput"
                default-value={title}
                placeholder={STRINGS.library.ui.contohFrierenYotsubaPodcast}
                maxlength={60}
                bindinput={(e) => {
                  setTitle(e.detail.value);
                  if (formError) setFormError('');
                }}
              />
            </view>

            <view className="EditLogDivider" />

            <view className="EditLogField">
              <text className="CardLabel">{STRINGS.library.ui.status}</text>
              <view className="FormStatusRow">
                {([
                  { id: 'ongoing', tone: 'sky' },
                  { id: 'completed', tone: 'emerald' },
                  { id: 'paused', tone: 'amber' },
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
                      {LIBRARY_STATUS_LABELS[opt.id]}
                    </text>
                  </view>
                ))}
              </view>
            </view>
          </view>

          {/* Card 2: Jenis Media & Kategori Refold */}
          <view className="EditLogCard">
            <view className="EditLogField">
              <text className="CardLabel">{STRINGS.library.ui.jenisMedia}</text>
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

            <view className="EditLogDivider" />

            <view className="EditLogField">
              <text className="CardLabel">{STRINGS.library.ui.kategoriRefold}</text>
              <view className="ChipGrid">
                {activeCategoryOptions.map((c) => (
                  <view
                    key={c.id}
                    className={category === c.id ? 'Chip Chip--active' : 'Chip'}
                    bindtap={() => setCategory(c.id)}
                  >
                    <text
                      className={
                        category === c.id ? 'Chip__text Chip__text--active' : 'Chip__text'
                      }
                    >
                      {c.shortLabel}
                    </text>
                  </view>
                ))}
              </view>
            </view>
          </view>

          {/* Card 3: Progres Unit & Catatan */}
          <view className="EditLogCard">
            <view className="ButtonRow">
              <view className="EditLogField ButtonFlex">
                <text className="CardLabel">{STRINGS.library.ui.labelEpBab}</text>
                <input
                  key={`lib-unitlabel-${formKey}`}
                  className="TextInput"
                  default-value={unitLabel}
                  placeholder={STRINGS.library.ui.ep}
                  maxlength={12}
                  bindinput={(e) => setUnitLabel(e.detail.value)}
                />
              </view>
              <view className="EditLogField ButtonFlex">
                <text className="CardLabel">{STRINGS.library.ui.selesai}</text>
                <input
                  key={`lib-done-${formKey}`}
                  className="TextInput"
                  type="digit"
                  default-value={completedUnits}
                  placeholder="0"
                  bindinput={(e) => setCompletedUnits(e.detail.value)}
                />
              </view>
              <view className="EditLogField ButtonFlex">
                <text className="CardLabel">{STRINGS.library.ui.total}</text>
                <input
                  key={`lib-total-${formKey}`}
                  className="TextInput"
                  type="digit"
                  default-value={totalUnits}
                  placeholder="12"
                  bindinput={(e) => setTotalUnits(e.detail.value)}
                />
              </view>
            </view>

            <view className="EditLogDivider" />

            <view className="EditLogField">
              <text className="CardLabel">{STRINGS.library.ui.catatanOpsional}</text>
              <textarea
                key={`lib-notes-${formKey}`}
                className="InlineNoteArea CatalogFormDescArea"
                default-value={notes}
                placeholder={STRINGS.library.ui.kesanSingkatLinkAtau}
                maxlength={160}
                maxlines={2}
                bindinput={(e) => setNotes(e.detail.value)}
              />
            </view>
          </view>

          {formError.length > 0 && (
            <text className="AuthFieldError">{formError}</text>
          )}
        </view>
      </BottomSheet>

      {pendingDelete && (
        <view
          className="ModalBackdrop ModalBackdrop--center ModalBackdrop--catalog ModalBackdrop--enter"
          bindtap={() => setPendingDelete(null)}
        >
          <view className="CatalogDeleteDialog ConfirmDialog--enter" catchtap={() => {}}>
            <view className="CatalogDeleteDialog__iconWrap">
              <text className="CatalogDeleteDialog__icon">!</text>
            </view>
            <text className="CatalogDeleteDialog__title">{STRINGS.library.ui.hapusSeri}</text>
            <text className="CatalogDeleteDialog__desc">
              {formatString(STRINGS.library.delete.confirmDesc, {
                title: pendingDelete.title,
              })}
            </text>
            <view className="ButtonRow CatalogDeleteDialog__actions">
              <view
                className="SecondaryButton ButtonFlex"
                bindtap={() => setPendingDelete(null)}
              >
                <text className="SecondaryButton__text">{STRINGS.library.ui.batal}</text>
              </view>
              <view
                data-testid="library-confirm-delete"
                className="DangerButton ButtonFlex"
                bindtap={() => {
                  store.deleteLibraryItem(pendingDelete.id);
                  setPendingDelete(null);
                }}
              >
                <text className="DangerButton__text">{STRINGS.library.ui.hapus}</text>
              </view>
            </view>
          </view>
        </view>
      )}
    </view>
  );
}
