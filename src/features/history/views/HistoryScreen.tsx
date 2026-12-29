import { useEffect, useState } from '@lynx-js/react';

import emptyHistoryImg from '../../../assets/empty-history.png';
import { AnkiMiningSheet } from '../components/AnkiMiningSheet';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { CategoryBadge } from '../../../shared/components/CategoryBadge';
import { Icon } from '../../../shared/components/Icon';
import { VirtualizedList, type VirtualListEntry } from '../../../shared/components/VirtualizedList';
import { useBackDismissable } from '../../../shared/hooks/useAndroidBackHandler';
import {
  ACTIVITY_PRESETS,
  COMPREHENSION_LEVELS,
  getComprehensionMeta,
  QUICK_DURATION_PRESETS,
} from '../../../shared/constants/immersion';
import { resolveCategoryMeta, resolveMediaMeta } from '../../catalogs/logic/catalogManager';
import {
  filterLogsByLanguage,
  formatDuration,
  formatLogClockTime,
  formatReadableDate,
  getLocalDateKey,
  getTotalMinutes,
  groupLogsByDate,
  shiftDateKey,
} from '../../../shared/services/analytics';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import type { ImmersionCategory, ImmersionLog, MediaType, TabId } from '../../../shared/types/immersion';
import { formatString, STRINGS } from '../../../shared/locales';

interface HistoryScreenProps {
  store: KotoLogStore;
  onNavigate?: (tab: TabId, trackMode?: 'timer' | 'quick') => void;
  catalogPickerOpen?: boolean;
  onOpenCategoryPicker?: (selectedId: string, onSelect: (id: string) => void) => void;
  onOpenMediaPicker?: (selectedId: string, onSelect: (id: string) => void) => void;
}

type DateFilterValue = 'all' | 'today' | '7d' | '30d' | string;
type ActivityFilterValue = 'all' | '__none__' | string;

export function HistoryScreen({
  store,
  onNavigate,
  catalogPickerOpen = false,
  onOpenCategoryPicker,
  onOpenMediaPicker,
}: HistoryScreenProps) {
  const [pendingDelete, setPendingDelete] = useState<ImmersionLog | null>(null);
  useBackDismissable(Boolean(pendingDelete), () => setPendingDelete(null));
  const [ankiLog, setAnkiLog] = useState<ImmersionLog | null>(null);
  const [editingLog, setEditingLog] = useState<ImmersionLog | null>(null);
  const [editDurationText, setEditDurationText] = useState('');
  const [editDurationKey, setEditDurationKey] = useState(0);
  const [editTitle, setEditTitle] = useState('');
  const [editTitleKey, setEditTitleKey] = useState(0);
  const [editCategory, setEditCategory] = useState<ImmersionCategory>('listening_active');
  const [editMedia, setEditMedia] = useState<MediaType>('anime');
  const [editActivity, setEditActivity] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editNotesKey, setEditNotesKey] = useState(0);
  const [editComprehension, setEditComprehension] = useState<number | null>(null);
  const [editOpenPicker, setEditOpenPicker] = useState<'category' | 'media' | 'activity' | null>(
    null,
  );

  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [dateFilter, setDateFilter] = useState<DateFilterValue>('all');
  const [categoryFilter, setCategoryFilter] = useState<ImmersionCategory | 'all'>('all');
  const [mediaFilter, setMediaFilter] = useState<MediaType | 'all'>('all');
  const [activityFilter, setActivityFilter] = useState<ActivityFilterValue>('all');

  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({});
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setDateFilter('all');
    setCategoryFilter('all');
    setMediaFilter('all');
    setActivityFilter('all');
    setFilterSheetOpen(false);
    setPendingDelete(null);
    setAnkiLog(null);
    setEditingLog(null);
    setExpandedDates({});
    setExpandedItems({});
  }, [store.selectedLanguage]);

  const openEditModal = (log: ImmersionLog) => {
    setEditingLog(log);
    setEditDurationText(String(log.durationMinutes));
    setEditTitle(log.title ?? '');
    setEditCategory(log.category);
    setEditMedia(log.media);
    setEditActivity(log.activity ?? '');
    setEditNotes(log.notes ?? '');
    setEditComprehension(log.comprehension ?? null);
    setEditOpenPicker(null);
  };

  const handleSaveEdit = () => {
    if (!editingLog) return;
    const parsedMinutes = Number.parseInt(editDurationText.trim(), 10);
    const safeMinutes =
      Number.isFinite(parsedMinutes) && parsedMinutes > 0
        ? parsedMinutes
        : editingLog.durationMinutes;
    store.updateLog(editingLog.id, {
      durationMinutes: safeMinutes,
      title: editTitle,
      category: editCategory,
      media: editMedia,
      activity: editActivity,
      notes: editNotes,
      comprehension: editComprehension,
    });
    setEditingLog(null);
  };

  const langLogs = filterLogsByLanguage(store.logs, store.selectedLanguage);
  const todayKey = getLocalDateKey(new Date(), store.settings.endOfDayHour);

  if (langLogs.length === 0) {
    return (
      <view className="EmptyStateScreen">
        <image src={emptyHistoryImg} mode="aspectFit" className="EmptyState__image" />
        <text className="EmptyTitle">{STRINGS.history.ui.riwayatMasihKosong}</text>
        <text className="EmptyState__desc">{STRINGS.history.ui.belumAdaSesiImersi}</text>
        {onNavigate && (
          <view
            className="PrimaryButton EmptyState__cta"
            bindtap={() => onNavigate('track', 'timer')}
          >
            <text className="PrimaryButton__text">{STRINGS.history.ui.mulaiCatatImersi}</text>
          </view>
        )}
      </view>
    );
  }

  const minKey7d = shiftDateKey(todayKey, -6);
  const minKey30d = shiftDateKey(todayKey, -29);

  const filteredLogs = langLogs.filter((log) => {
    if (dateFilter === 'today' && log.dateKey !== todayKey) return false;
    if (dateFilter === '7d' && (log.dateKey < minKey7d || log.dateKey > todayKey)) return false;
    if (dateFilter === '30d' && (log.dateKey < minKey30d || log.dateKey > todayKey)) return false;
    if (
      dateFilter !== 'all' &&
      dateFilter !== 'today' &&
      dateFilter !== '7d' &&
      dateFilter !== '30d' &&
      log.dateKey !== dateFilter
    ) {
      return false;
    }

    if (categoryFilter !== 'all' && log.category !== categoryFilter) return false;
    if (mediaFilter !== 'all' && log.media !== mediaFilter) return false;

    if (activityFilter === '__none__') {
      if (log.activity && log.activity.trim().length > 0) return false;
    } else if (activityFilter !== 'all') {
      if ((log.activity ?? '').trim() !== activityFilter) return false;
    }

    return true;
  });

  const activeFilterCount =
    (dateFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (mediaFilter !== 'all' ? 1 : 0) +
    (activityFilter !== 'all' ? 1 : 0);

  const hasActiveFilter = activeFilterCount > 0;

  const resetAllFilters = () => {
    setDateFilter('all');
    setCategoryFilter('all');
    setMediaFilter('all');
    setActivityFilter('all');
  };

  const totalAllMinutes = getTotalMinutes(langLogs);
  const totalFilteredMinutes = getTotalMinutes(filteredLogs);
  const grouped = groupLogsByDate(filteredLogs);

  const uniqueDates = Array.from(new Set(langLogs.map((l) => l.dateKey))).sort((a, b) =>
    a < b ? 1 : -1,
  );
  const categoryCounts = new Map<ImmersionCategory, number>();
  const mediaCounts = new Map<MediaType, number>();
  const activityCounts = new Map<string, number>();
  let noActivityCount = 0;

  for (const log of langLogs) {
    categoryCounts.set(log.category, (categoryCounts.get(log.category) ?? 0) + 1);
    mediaCounts.set(log.media, (mediaCounts.get(log.media) ?? 0) + 1);
    const act = (log.activity ?? '').trim();
    if (act.length > 0) {
      activityCounts.set(act, (activityCounts.get(act) ?? 0) + 1);
    } else {
      noActivityCount += 1;
    }
  }

  const availableCategories = Array.from(categoryCounts.keys()).map((id) =>
    resolveCategoryMeta(id, store.refoldCategories),
  );
  const availableMedia = Array.from(mediaCounts.keys()).map((id) =>
    resolveMediaMeta(id, store.mediaTypes),
  );
  const availableActivities = Array.from(activityCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([act]) => act);

  const activeFilterLabels: string[] = [];
  if (dateFilter !== 'all') {
    activeFilterLabels.push(
      dateFilter === 'today'
        ? STRINGS.history.filters.today
        : dateFilter === '7d'
          ? STRINGS.history.filters.last7Days
          : dateFilter === '30d'
            ? STRINGS.history.filters.last30Days
            : formatReadableDate(dateFilter, todayKey),
    );
  }
  if (categoryFilter !== 'all') {
    activeFilterLabels.push(resolveCategoryMeta(categoryFilter, store.refoldCategories).label);
  }
  if (mediaFilter !== 'all') {
    activeFilterLabels.push(resolveMediaMeta(mediaFilter, store.mediaTypes).label);
  }
  if (activityFilter !== 'all') {
    activeFilterLabels.push(
      activityFilter === '__none__' ? STRINGS.history.filters.noActivity : activityFilter,
    );
  }

  const toggleDateExpanded = (dateKey: string, currentlyExpanded: boolean) => {
    setExpandedDates((prev) => ({
      ...prev,
      [dateKey]: !currentlyExpanded,
    }));
  };

  const toggleItemExpanded = (logId: string) => {
    setExpandedItems((prev) => ({
      ...prev,
      [logId]: !prev[logId],
    }));
  };

  const pendingMediaLabel = pendingDelete
    ? resolveMediaMeta(pendingDelete.media, store.mediaTypes).label
    : '';
  const pendingDisplayTitle = pendingDelete?.title?.trim()
    ? pendingDelete.title.trim()
    : pendingMediaLabel;

  const historyListItems: VirtualListEntry[] = [
    {
      key: 'history-header',
      className: 'VirtualListItem--historyHeader',
      node: (
          <view className="Card HistoryFilterCard">
            <view className="RowBetween">
              <view className="HistorySummaryCard__left">
                <text className="SectionTitle">
                  {formatDuration(hasActiveFilter ? totalFilteredMinutes : totalAllMinutes)}
                </text>
                <text className="MutedText">
                  {hasActiveFilter
                    ? formatString(STRINGS.history.filters.showingFiltered, {
                        shown: filteredLogs.length,
                        total: langLogs.length,
                      })
                    : formatString(STRINGS.history.filters.totalLogged, {
                        total: langLogs.length,
                      })}
                </text>
              </view>

              <view
                data-testid="history-filter-open-btn"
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
                    ? formatString(STRINGS.history.filters.filterWithCount, {
                        count: activeFilterCount,
                      })
                    : STRINGS.history.filters.filter}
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
                <view data-testid="history-filter-reset" bindtap={resetAllFilters}>
                  <text className="LinkText">{STRINGS.history.ui.reset}</text>
                </view>
              </view>
            )}
          </view>
      ),
    },
    ...(grouped.length === 0
      ? [
          {
            key: 'history-empty',
            className: 'VirtualListItem--historyGroup',
            node: (
              <view className="Card EmptyState">
                <text className="EmptyTitle">{STRINGS.history.ui.tidakAdaSesiYang}</text>
                <text className="EmptyState__desc">{STRINGS.history.ui.tidakDitemukanRiwayatDengan}</text>
                <view className="SecondaryButton" bindtap={resetAllFilters}>
                  <text className="SecondaryButton__text">{STRINGS.history.ui.resetSemuaFilter}</text>
                </view>
              </view>
            ),
          },
        ]
      : grouped.map<VirtualListEntry>((group, groupIndex) => {
          const isDateExpanded = expandedDates[group.dateKey] ?? groupIndex === 0;

          return {
            key: `date-${group.dateKey}`,
            className: 'VirtualListItem--historyGroup',
            node: (
                <view className="Card HistoryDateCard">
                  <view
                    data-testid={`history-date-header-${group.dateKey}`}
                    className="HistoryDateCard__header"
                    bindtap={() => toggleDateExpanded(group.dateKey, isDateExpanded)}
                  >
                    <view className="HistoryDateCard__titleCol">
                      <text className="SectionTitle">
                        {formatReadableDate(group.dateKey, todayKey)}
                      </text>
                      <text className="MutedText">
                        {formatString(STRINGS.history.filters.sessionCount, {
                          count: group.items.length,
                        })}
                      </text>
                    </view>

                    <view className="HistoryDateCard__right">
                      <view className="HistoryDateTotalPill">
                        <text className="HistoryDateTotalPill__text">
                          {formatDuration(group.totalMinutes)}
                        </text>
                      </view>
                      <text className="HistoryDateCard__chevron">
                        {isDateExpanded ? '▴' : '▾'}
                      </text>
                    </view>
                  </view>

                  {isDateExpanded && (
                    <view className="HistorySessionList">
                      {group.items.map((log) => {
                        const catMeta = resolveCategoryMeta(log.category, store.refoldCategories);
                        const mediaLabel = resolveMediaMeta(log.media, store.mediaTypes).label;
                        const hasCustomTitle = Boolean(log.title && log.title.trim().length > 0);
                        const primaryTitle = hasCustomTitle
                          ? (log.title?.trim() ?? mediaLabel)
                          : `${catMeta.label} — ${mediaLabel}`;
                        const hasNotes = Boolean(log.notes && log.notes.trim().length > 0);
                        const hasActivity = Boolean(log.activity && log.activity.trim().length > 0);
                        const clockTime = formatLogClockTime(log.createdAt);
                        const itemExpanded = Boolean(expandedItems[log.id]);

                        const subParts: string[] = [];
                        if (hasCustomTitle) {
                          subParts.push(catMeta.shortLabel);
                          subParts.push(mediaLabel);
                        }
                        if (hasActivity && log.activity) {
                          subParts.push(log.activity.trim());
                        }
                        if (hasNotes && !itemExpanded) {
                          subParts.push(STRINGS.history.filters.hasNotes);
                        }
                        const subtitleLine = subParts.join(' • ');

                        return (
                          <view
                            key={log.id}
                            data-testid={`history-item-${log.id}`}
                            className={
                              itemExpanded
                                ? 'HistorySessionItem HistorySessionItem--expanded'
                                : 'HistorySessionItem'
                            }
                          >
                            <view
                              className="HistorySessionItem__accent"
                              style={{ backgroundColor: catMeta.color }}
                            />

                            <view className="HistorySessionItem__body">
                              <view className="HistorySessionItem__mainRow">
                                <view
                                  data-testid={`history-item-toggle-${log.id}`}
                                  className="HistorySessionItem__info"
                                  bindtap={() => toggleItemExpanded(log.id)}
                                >
                                  <view className="HistorySessionItem__timeRow">
                                    <text className="HistorySessionItem__clock">{clockTime}</text>
                                    <text className="HistorySessionItem__chevron">
                                      {itemExpanded ? '▴' : '▾'}
                                    </text>
                                  </view>
                                  <text className="HistorySessionItem__title">{primaryTitle}</text>
                                  {subtitleLine.length > 0 && (
                                    <text className="HistorySessionItem__sub">{subtitleLine}</text>
                                  )}
                                </view>

                                <view className="HistorySessionItem__actions">
                                  <text
                                    className="HistorySessionItem__duration"
                                    bindtap={() => toggleItemExpanded(log.id)}
                                  >
                                    {formatDuration(log.durationMinutes)}
                                  </text>
                                  <view
                                    data-testid="history-delete-btn"
                                    className="DeleteIconButton"
                                    bindtap={() => setPendingDelete(log)}
                                  >
                                    <Icon name="trash" size={15} color="#f87171" />
                                  </view>
                                </view>
                              </view>

                              {itemExpanded && (
                                <view className="HistorySessionItem__details">
                                  <view className="HistoryDetailRow">
                                    <text className="HistoryDetailRow__label">{STRINGS.history.ui.kategori}</text>
                                    <CategoryBadge category={log.category} compact />
                                  </view>
                                  <view className="HistoryDetailRow">
                                    <text className="HistoryDetailRow__label">{STRINGS.history.ui.jenisMedia}</text>
                                    <text className="HistoryDetailRow__value">{mediaLabel}</text>
                                  </view>
                                  <view className="HistoryDetailRow">
                                    <text className="HistoryDetailRow__label">{STRINGS.history.ui.aktivitas}</text>
                                    <text className="HistoryDetailRow__value">
                                      {hasActivity
                                        ? log.activity
                                        : STRINGS.history.filters.unspecified}
                                    </text>
                                  </view>
                                  {(() => {
                                    const compMeta = getComprehensionMeta(log.comprehension);
                                    if (!compMeta) return null;
                                    return (
                                      <view className="HistoryDetailRow">
                                        <text className="HistoryDetailRow__label">{STRINGS.history.ui.pemahaman}</text>
                                        <text
                                          className="HistoryDetailRow__value"
                                          style={{ color: compMeta.color }}
                                        >
                                          {`${compMeta.percent}% • ${compMeta.label}`}
                                        </text>
                                      </view>
                                    );
                                  })()}
                                  {hasNotes && (
                                    <view className="HistoryDetailNotes">
                                      <text className="HistoryDetailRow__label">{STRINGS.history.ui.catatanSesi}</text>
                                      <text className="HistoryDetailNotes__text">{log.notes}</text>
                                    </view>
                                  )}
                                  <view className="HistoryDetailActions">
                                    <view
                                      data-testid={`anki-mine-btn-${log.id}`}
                                      className="AnkiMineBtn"
                                      bindtap={() => setAnkiLog(log)}
                                    >
                                      <text className="AnkiMineBtn__text">{STRINGS.history.ui.kirimKeAnki}</text>
                                    </view>
                                    <view
                                      data-testid="history-edit-btn"
                                      className="HistoryDetailEditBtn"
                                      bindtap={() => openEditModal(log)}
                                    >
                                      <text className="HistoryDetailEditBtn__text">{STRINGS.history.ui.editSesi}</text>
                                    </view>
                                  </view>
                                </view>
                              )}
                            </view>
                          </view>
                        );
                      })}
                    </view>
                  )}
                </view>
            ),
          };
        })),
    { key: 'history-bottom', className: 'VirtualListSpacer', node: null },
  ];

  return (
    <view className="HistoryScreenRoot">
      <VirtualizedList className="VirtualList VirtualList--history" items={historyListItems} />

      {/* Bottom Sheet Semua Filter (Tanggal, Kategori, Jenis Media, Aktivitas) */}
      <BottomSheet
        visible={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title={STRINGS.history.ui.filterRiwayat}
        scrollable
        headerRight={
          <view className="FilterBottomSheet__headerRight">
            {hasActiveFilter && (
              <view className="FilterResetPill" bindtap={resetAllFilters}>
                <text className="FilterResetPill__text">{STRINGS.history.ui.reset}</text>
              </view>
            )}
            <view className="FilterCloseIconBtn" bindtap={() => setFilterSheetOpen(false)}>
              <text className="FilterCloseIconBtn__text">✕</text>
            </view>
          </view>
        }
        footer={
          <view
            data-testid="filter-sheet-apply-btn"
            className="PrimaryButton"
            bindtap={() => setFilterSheetOpen(false)}
          >
            <text className="PrimaryButton__text">
              {formatString(STRINGS.history.filters.applyWithCount, {
                count: filteredLogs.length,
              })}
            </text>
          </view>
        }
      >
              <view className="FilterBottomSheet__content">
                {/* 1. Tanggal */}
                <view className="FilterSection FilterGroupCard">
                  <text className="FilterSection__title">{STRINGS.history.ui.tanggal}</text>
                  <view className="ChipGrid">
                    {[
                      { id: 'all', label: STRINGS.history.filters.all },
                      { id: 'today', label: STRINGS.history.filters.today },
                      { id: '7d', label: STRINGS.history.filters.last7Days },
                      { id: '30d', label: STRINGS.history.filters.last30Days },
                      ...uniqueDates.map((dk) => ({
                        id: dk,
                        label: formatReadableDate(dk, todayKey),
                      })),
                    ].map((opt) => {
                      const active = dateFilter === opt.id;
                      return (
                        <view
                          key={opt.id}
                          data-testid={`filter-date-${opt.id}`}
                          className={active ? 'Chip Chip--active' : 'Chip'}
                          bindtap={() => setDateFilter(opt.id)}
                        >
                          <text className={active ? 'Chip__text Chip__text--active' : 'Chip__text'}>
                            {opt.label}
                          </text>
                        </view>
                      );
                    })}
                  </view>
                </view>

                {/* 2. Kategori */}
                <view className="FilterSection FilterGroupCard">
                  <text className="FilterSection__title">{STRINGS.history.ui.kategoriRefold}</text>
                  <view className="ChipGrid">
                    <view
                      data-testid="filter-cat-all"
                      className={categoryFilter === 'all' ? 'Chip Chip--active' : 'Chip'}
                      bindtap={() => setCategoryFilter('all')}
                    >
                      <text
                        className={
                          categoryFilter === 'all' ? 'Chip__text Chip__text--active' : 'Chip__text'
                        }
                      >{STRINGS.history.ui.semua}</text>
                    </view>
                    {availableCategories.map((cat) => {
                      const active = categoryFilter === cat.id;
                      return (
                        <view
                          key={cat.id}
                          data-testid={`filter-cat-${cat.id}`}
                          className={active ? 'Chip Chip--active' : 'Chip'}
                          style={
                            active
                              ? { borderColor: cat.color, backgroundColor: cat.softBg }
                              : undefined
                          }
                          bindtap={() => setCategoryFilter(active ? 'all' : cat.id)}
                        >
                          <view className="Badge__dot" style={{ backgroundColor: cat.color }} />
                          <text
                            className={active ? 'Chip__text Chip__text--active' : 'Chip__text'}
                            style={active ? { color: cat.color } : undefined}
                          >
                            {cat.label}
                          </text>
                        </view>
                      );
                    })}
                  </view>
                </view>

                {/* 3. Jenis Media */}
                <view className="FilterSection FilterGroupCard">
                  <text className="FilterSection__title">{STRINGS.history.ui.jenisMedia}</text>
                  <view className="ChipGrid">
                    <view
                      data-testid="filter-media-all"
                      className={mediaFilter === 'all' ? 'Chip Chip--active' : 'Chip'}
                      bindtap={() => setMediaFilter('all')}
                    >
                      <text
                        className={
                          mediaFilter === 'all' ? 'Chip__text Chip__text--active' : 'Chip__text'
                        }
                      >{STRINGS.history.ui.semua}</text>
                    </view>
                    {availableMedia.map((media) => {
                      const active = mediaFilter === media.id;
                      return (
                        <view
                          key={media.id}
                          data-testid={`filter-media-${media.id}`}
                          className={active ? 'Chip Chip--active' : 'Chip'}
                          bindtap={() => setMediaFilter(active ? 'all' : media.id)}
                        >
                          <text
                            className={active ? 'Chip__text Chip__text--active' : 'Chip__text'}
                          >
                            {media.label}
                          </text>
                        </view>
                      );
                    })}
                  </view>
                </view>

                {/* 4. Aktivitas */}
                <view className="FilterSection FilterGroupCard">
                  <text className="FilterSection__title">{STRINGS.history.ui.aktivitas}</text>
                  <view className="ChipGrid">
                    <view
                      data-testid="filter-activity-all"
                      className={activityFilter === 'all' ? 'Chip Chip--active' : 'Chip'}
                      bindtap={() => setActivityFilter('all')}
                    >
                      <text
                        className={
                          activityFilter === 'all'
                            ? 'Chip__text Chip__text--active'
                            : 'Chip__text'
                        }
                      >{STRINGS.history.ui.semua}</text>
                    </view>
                    {availableActivities.map((act) => {
                      const active = activityFilter === act;
                      return (
                        <view
                          key={act}
                          data-testid={`filter-activity-${act}`}
                          className={active ? 'Chip Chip--active' : 'Chip'}
                          bindtap={() => setActivityFilter(active ? 'all' : act)}
                        >
                          <text
                            className={active ? 'Chip__text Chip__text--active' : 'Chip__text'}
                          >
                            {act}
                          </text>
                        </view>
                      );
                    })}
                    {noActivityCount > 0 && (
                      <view
                        data-testid="filter-activity-none"
                        className={activityFilter === '__none__' ? 'Chip Chip--active' : 'Chip'}
                        bindtap={() =>
                          setActivityFilter(activityFilter === '__none__' ? 'all' : '__none__')
                        }
                      >
                        <text
                          className={
                            activityFilter === '__none__'
                              ? 'Chip__text Chip__text--active'
                              : 'Chip__text'
                          }
                        >{STRINGS.history.ui.tanpaAktivitas}</text>
                      </view>
                    )}
                  </view>
                </view>
              </view>
      </BottomSheet>

      {editingLog && (() => {
        const parsedPreview = Number.parseInt(editDurationText.trim(), 10);
        const previewMinutes =
          Number.isFinite(parsedPreview) && parsedPreview > 0
            ? parsedPreview
            : editingLog.durationMinutes;
        const editCatMeta = resolveCategoryMeta(editCategory, store.refoldCategories);
        const editMediaMeta = resolveMediaMeta(editMedia, store.mediaTypes);
        const editMediaLabel = editMediaMeta.label;

        const stepDuration = (delta: number) => {
          const next = Math.max(1, previewMinutes + delta);
          setEditDurationText(String(next));
          setEditDurationKey((prev) => prev + 1);
        };

        return (
          <BottomSheet
            visible
            hidden={catalogPickerOpen}
            onClose={() => setEditingLog(null)}
            title={STRINGS.history.ui.editSesiImersi}
            subtitle={`${formatReadableDate(editingLog.dateKey, todayKey)} • ${formatLogClockTime(editingLog.createdAt)}`}
            headerAccentColor={editCatMeta.color}
            scrollable
            footer={
              <>
                <view
                  className="SecondaryButton"
                  bindtap={() => setEditingLog(null)}
                >
                  <text className="SecondaryButton__text">{STRINGS.history.ui.batal}</text>
                </view>
                <view
                  data-testid="edit-log-save-btn"
                  className="PrimaryButton"
                  bindtap={handleSaveEdit}
                >
                  <text className="PrimaryButton__text">{STRINGS.history.ui.simpanPerubahan}</text>
                </view>
              </>
            }
          >
                <view className="EditLogSheet__content">
                  {/* Hero Durasi */}
                  <view className="EditLogCard EditLogDurationCard">
                    <view className="RowBetween">
                      <text className="CardLabel">{STRINGS.history.ui.durasiSesi}</text>
                      <view className="EditLogDurationPill">
                        <text className="EditLogDurationPill__text">
                          {formatDuration(previewMinutes)}
                        </text>
                      </view>
                    </view>

                    <view className="EditLogStepper">
                      <view
                        className="EditLogStepBtn"
                        bindtap={() => stepDuration(-5)}
                      >
                        <text className="EditLogStepBtn__text">-5m</text>
                      </view>
                      <view className="EditLogDurationInputWrap">
                        <input
                          key={`edit-dur-${editingLog.id}-${editDurationKey}`}
                          data-testid="edit-log-duration-input"
                          className="EditLogDurationInput"
                          type="number"
                          default-value={editDurationText}
                          placeholder="30"
                          bindinput={(e) => setEditDurationText(e.detail.value)}
                        />
                        <text className="EditLogDurationUnit">{STRINGS.history.ui.menit}</text>
                      </view>
                      <view
                        className="EditLogStepBtn"
                        bindtap={() => stepDuration(5)}
                      >
                        <text className="EditLogStepBtn__text">+5m</text>
                      </view>
                    </view>

                    <view className="EditLogPresetBar">
                      {QUICK_DURATION_PRESETS.map((preset) => {
                        const active = previewMinutes === preset;
                        return (
                          <view
                            key={preset}
                            className={
                              active
                                ? 'EditLogPresetBar__item EditLogPresetBar__item--active'
                                : 'EditLogPresetBar__item'
                            }
                            bindtap={() => {
                              setEditDurationText(String(preset));
                              setEditDurationKey((prev) => prev + 1);
                            }}
                          >
                            <text
                              className={
                                active
                                  ? 'EditLogPresetBar__text EditLogPresetBar__text--active'
                                  : 'EditLogPresetBar__text'
                              }
                            >
                              {formatDuration(preset)}
                            </text>
                          </view>
                        );
                      })}
                    </view>
                  </view>

                  {/* Materi & Catatan */}
                  <view className="EditLogCard">
                    <view className="EditLogField">
                      <view className="RowBetween">
                        <text className="CardLabel">{STRINGS.history.ui.judulMateri}</text>
                        <view className="EditLogMetaRight">
                          {editTitle.length > 0 && (
                            <view
                              bindtap={() => {
                                setEditTitle('');
                                setEditTitleKey((prev) => prev + 1);
                              }}
                            >
                              <text className="EditLogClearText">{STRINGS.history.ui.hapus}</text>
                            </view>
                          )}
                          <text className="EditLogCounter">{`${editTitle.length}/80`}</text>
                        </view>
                      </view>
                      <input
                        key={`edit-title-${editingLog.id}-${editTitleKey}`}
                        data-testid="edit-log-title-input"
                        className="EditLogTitleField"
                        default-value={editTitle}
                        placeholder={STRINGS.history.ui.contohVinlandSagaEp}
                        maxlength={80}
                        bindinput={(e) => setEditTitle(e.detail.value)}
                      />
                    </view>

                    <view className="EditLogField">
                      <view className="RowBetween">
                        <text className="CardLabel">{STRINGS.history.ui.pemahamanSesiOpsional}</text>
                        <text className="MutedText">
                          {editComprehension
                            ? `${editComprehension * 20}%`
                            : STRINGS.history.filters.notSelected}
                        </text>
                      </view>
                      <view className="ComprehensionRow">
                        {COMPREHENSION_LEVELS.map((lvl) => {
                          const selected = editComprehension === lvl.score;
                          return (
                            <view
                              key={lvl.score}
                              data-testid={`edit-comprehension-${lvl.score}`}
                              className={
                                selected
                                  ? 'ComprehensionPill ComprehensionPill--active'
                                  : 'ComprehensionPill'
                              }
                              style={
                                selected
                                  ? {
                                      borderColor: lvl.color,
                                      backgroundColor: `${lvl.color}26`,
                                    }
                                  : undefined
                              }
                              bindtap={() => setEditComprehension(selected ? null : lvl.score)}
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

                    <view className="EditLogField">
                      <view className="RowBetween">
                        <text className="CardLabel">{STRINGS.history.ui.catatanSesi}</text>
                        <view className="EditLogMetaRight">
                          {editNotes.length > 0 && (
                            <view
                              bindtap={() => {
                                setEditNotes('');
                                setEditNotesKey((prev) => prev + 1);
                              }}
                            >
                              <text className="EditLogClearText">{STRINGS.history.ui.bersihkan}</text>
                            </view>
                          )}
                          <text className="EditLogCounter">{`${editNotes.length}/320`}</text>
                        </view>
                      </view>
                      <textarea
                        key={`edit-notes-${editingLog.id}-${editNotesKey}`}
                        data-testid="edit-log-notes-input"
                        className="EditLogNotesArea"
                        default-value={editNotes}
                        placeholder={STRINGS.history.ui.tulisCatatanPemahamanKosakata}
                        maxlength={320}
                        maxlines={4}
                        bindinput={(e) => setEditNotes(e.detail.value)}
                      />
                    </view>
                  </view>

                  {/* Klasifikasi Sesi (Dropdown Picker Rapih) */}
                  <view className="EditLogCard EditLogPickerCard">
                    {/* Picker 1: Kategori Refold (Settings-List Row khusus Edit Sesi) */}
                    <view
                      data-testid="edit-picker-category"
                      className="EditSelectorRow"
                      bindtap={() =>
                        onOpenCategoryPicker?.(editCategory, (id) => setEditCategory(id))
                      }
                    >
                      <view className="EditSelectorRow__left">
                        <text className="EditSelectorRow__label">{STRINGS.history.ui.kategoriRefold}</text>
                        <view className="EditSelectorRow__selected">
                          <CategoryBadge
                            category={editCategory}
                            categories={store.refoldCategories}
                            compact
                          />
                        </view>
                        {editCatMeta.description ? (
                          <text className="EditSelectorRow__desc">{editCatMeta.description}</text>
                        ) : null}
                      </view>
                      <view className="EditSelectorRow__right">
                        <text className="EditSelectorRow__chevron">›</text>
                      </view>
                    </view>

                    <view className="EditLogDivider" />

                    {/* Picker 2: Jenis Media (Settings-List Row khusus Edit Sesi) */}
                    <view
                      data-testid="edit-picker-media"
                      className="EditSelectorRow"
                      bindtap={() =>
                        onOpenMediaPicker?.(editMedia, (id) => setEditMedia(id))
                      }
                    >
                      <view className="EditSelectorRow__left">
                        <text className="EditSelectorRow__label">{STRINGS.history.ui.jenisMedia}</text>
                        <text className="EditSelectorRow__mediaValue">{editMediaLabel}</text>
                        {editMediaMeta.description ? (
                          <text className="EditSelectorRow__desc">{editMediaMeta.description}</text>
                        ) : null}
                      </view>
                      <view className="EditSelectorRow__right">
                        <text className="EditSelectorRow__chevron">›</text>
                      </view>
                    </view>

                    <view className="EditLogDivider" />

                    {/* Picker 3: Aktivitas */}
                    <view
                      data-testid="edit-picker-activity"
                      className="EditLogPickerRow"
                      bindtap={() =>
                        setEditOpenPicker(editOpenPicker === 'activity' ? null : 'activity')
                      }
                    >
                      <text className="EditLogPickerRow__label">{STRINGS.history.ui.aktivitas}</text>
                      <view className="EditLogPickerRow__right">
                        <text className="EditLogPickerRow__value">
                          {editActivity || STRINGS.history.filters.unspecified}
                        </text>
                        <text className="EditLogPickerRow__chevron">
                          {editOpenPicker === 'activity' ? '▴' : '▾'}
                        </text>
                      </view>
                    </view>

                    {editOpenPicker === 'activity' && (
                      <view className="EditLogPickerGrid">
                        <view
                          className={
                            editActivity === ''
                              ? 'EditLogPickerOption EditLogPickerOption--active'
                              : 'EditLogPickerOption'
                          }
                          bindtap={() => {
                            setEditActivity('');
                            setEditOpenPicker(null);
                          }}
                        >
                          <text
                            className={
                              editActivity === ''
                                ? 'EditLogPickerOption__text EditLogPickerOption__text--active'
                                : 'EditLogPickerOption__text'
                            }
                          >{STRINGS.history.ui.tanpaAktivitas}</text>
                        </view>
                        {ACTIVITY_PRESETS.map((act) => {
                          const active = editActivity === act;
                          return (
                            <view
                              key={act}
                              className={
                                active
                                  ? 'EditLogPickerOption EditLogPickerOption--active'
                                  : 'EditLogPickerOption'
                              }
                              bindtap={() => {
                                setEditActivity(active ? '' : act);
                                setEditOpenPicker(null);
                              }}
                            >
                              <text
                                className={
                                  active
                                    ? 'EditLogPickerOption__text EditLogPickerOption__text--active'
                                    : 'EditLogPickerOption__text'
                                }
                              >
                                {act}
                              </text>
                            </view>
                          );
                        })}
                      </view>
                    )}
                  </view>
                </view>
          </BottomSheet>
        );
      })()}

      <AnkiMiningSheet
        log={ankiLog}
        theme={store.settings.theme}
        onClose={() => setAnkiLog(null)}
        onSaveToPhrasebook={(entry) => store.addPhraseEntry(entry)}
      />

      {pendingDelete && (
        <view
          className="ModalBackdrop ModalBackdrop--center ModalBackdrop--enter"
          bindtap={() => setPendingDelete(null)}
        >
          <view className="PermissionDialog ConfirmDialog--enter" catchtap={() => {}}>
            <text className="ConfirmDialog__title">{STRINGS.history.ui.hapusSesiImersi}</text>
            <text className="ConfirmDialog__desc">
              {formatString(STRINGS.history.filters.deleteConfirmDesc, {
                title: pendingDisplayTitle,
                duration: formatDuration(pendingDelete.durationMinutes),
                date: formatReadableDate(pendingDelete.dateKey, todayKey),
              })}
            </text>
            <view className="ButtonRow">
              <view
                className="SecondaryButton ButtonFlex"
                bindtap={() => setPendingDelete(null)}
              >
                <text className="SecondaryButton__text">{STRINGS.history.ui.batal}</text>
              </view>
              <view
                className="DangerButton ButtonFlex"
                bindtap={() => {
                  store.deleteLog(pendingDelete.id);
                  setPendingDelete(null);
                }}
              >
                <text className="DangerButton__text">{STRINGS.history.ui.hapus}</text>
              </view>
            </view>
          </view>
        </view>
      )}
    </view>
  );
}
