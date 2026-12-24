import { useEffect, useState } from '@lynx-js/react';

import emptyHistoryImg from '../assets/empty-history.png';
import { AnkiMiningSheet } from '../components/AnkiMiningSheet';
import { CategoryBadge } from '../components/CategoryBadge';
import { Icon } from '../components/Icon';
import {
  ACTIVITY_PRESETS,
  CATEGORIES,
  CATEGORY_MAP,
  COMPREHENSION_LEVELS,
  getComprehensionMeta,
  MEDIA_MAP,
  MEDIA_TYPES,
  QUICK_DURATION_PRESETS,
} from '../constants/immersion';
import {
  filterLogsByLanguage,
  formatDuration,
  formatLogClockTime,
  formatReadableDate,
  getLocalDateKey,
  getTotalMinutes,
  groupLogsByDate,
  shiftDateKey,
} from '../services/analytics';
import type { KotoLogStore } from '../state/useKotoLogStore';
import type { ImmersionCategory, ImmersionLog, MediaType, TabId } from '../types/immersion';

interface HistoryScreenProps {
  store: KotoLogStore;
  onNavigate?: (tab: TabId, trackMode?: 'timer' | 'quick') => void;
}

type DateFilterValue = 'all' | 'today' | '7d' | '30d' | string;
type ActivityFilterValue = 'all' | '__none__' | string;

export function HistoryScreen({ store, onNavigate }: HistoryScreenProps) {
  const [pendingDelete, setPendingDelete] = useState<ImmersionLog | null>(null);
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
        <text className="EmptyTitle">Riwayat Masih Kosong</text>
        <text className="EmptyState__desc">
          Belum ada sesi imersi yang tersimpan. Mulai timer atau catat sesi manual lewat tab Catat.
        </text>
        {onNavigate && (
          <view
            className="PrimaryButton EmptyState__cta"
            bindtap={() => onNavigate('track', 'timer')}
          >
            <text className="PrimaryButton__text">+ Mulai Catat Imersi</text>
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

  const availableCategories = CATEGORIES.filter((c) => (categoryCounts.get(c.id) ?? 0) > 0);
  const availableMedia = MEDIA_TYPES.filter((m) => (mediaCounts.get(m.id) ?? 0) > 0);
  const availableActivities = Array.from(activityCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([act]) => act);

  const activeFilterLabels: string[] = [];
  if (dateFilter !== 'all') {
    activeFilterLabels.push(
      dateFilter === 'today'
        ? 'Hari Ini'
        : dateFilter === '7d'
          ? '7 Hari Terakhir'
          : dateFilter === '30d'
            ? '30 Hari Terakhir'
            : formatReadableDate(dateFilter, todayKey),
    );
  }
  if (categoryFilter !== 'all') {
    activeFilterLabels.push(CATEGORY_MAP[categoryFilter].label);
  }
  if (mediaFilter !== 'all') {
    activeFilterLabels.push(MEDIA_MAP[mediaFilter].label);
  }
  if (activityFilter !== 'all') {
    activeFilterLabels.push(activityFilter === '__none__' ? 'Tanpa Aktivitas' : activityFilter);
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
    ? (MEDIA_MAP[pendingDelete.media]?.label ?? pendingDelete.media)
    : '';
  const pendingDisplayTitle = pendingDelete?.title?.trim()
    ? pendingDelete.title.trim()
    : pendingMediaLabel;

  return (
    <>
      <scroll-view scroll-orientation="vertical" className="ScreenScroll">
        <view className="ScreenContent">
          {/* Ringkasan & Satu Tombol Filter */}
          <view className="Card HistoryFilterCard">
            <view className="RowBetween">
              <view className="HistorySummaryCard__left">
                <text className="SectionTitle">
                  {formatDuration(hasActiveFilter ? totalFilteredMinutes : totalAllMinutes)}
                </text>
                <text className="MutedText">
                  {hasActiveFilter
                    ? `Menampilkan ${filteredLogs.length} dari ${langLogs.length} sesi`
                    : `${langLogs.length} total sesi tercatat`}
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
                  {hasActiveFilter ? `Filter (${activeFilterCount})` : 'Filter'}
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
                  <text className="LinkText">Reset</text>
                </view>
              </view>
            )}
          </view>

          {grouped.length === 0 ? (
            <view className="Card EmptyState">
              <text className="EmptyTitle">Tidak Ada Sesi yang Cocok</text>
              <text className="EmptyState__desc">
                Tidak ditemukan riwayat dengan kombinasi filter yang dipilih.
              </text>
              <view className="SecondaryButton" bindtap={resetAllFilters}>
                <text className="SecondaryButton__text">Reset Semua Filter</text>
              </view>
            </view>
          ) : (
            grouped.map((group, groupIndex) => {
              const isDateExpanded = expandedDates[group.dateKey] ?? groupIndex === 0;

              return (
                <view key={group.dateKey} className="Card HistoryDateCard">
                  <view
                    data-testid={`history-date-header-${group.dateKey}`}
                    className="HistoryDateCard__header"
                    bindtap={() => toggleDateExpanded(group.dateKey, isDateExpanded)}
                  >
                    <view className="HistoryDateCard__titleCol">
                      <text className="SectionTitle">
                        {formatReadableDate(group.dateKey, todayKey)}
                      </text>
                      <text className="MutedText">{`${group.items.length} sesi imersi`}</text>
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
                        const catMeta = CATEGORY_MAP[log.category];
                        const mediaLabel = MEDIA_MAP[log.media]?.label ?? log.media;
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
                          subParts.push('Ada catatan');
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
                                    <text className="HistoryDetailRow__label">Kategori</text>
                                    <CategoryBadge category={log.category} compact />
                                  </view>
                                  <view className="HistoryDetailRow">
                                    <text className="HistoryDetailRow__label">Jenis Media</text>
                                    <text className="HistoryDetailRow__value">{mediaLabel}</text>
                                  </view>
                                  <view className="HistoryDetailRow">
                                    <text className="HistoryDetailRow__label">Aktivitas</text>
                                    <text className="HistoryDetailRow__value">
                                      {hasActivity ? log.activity : 'Tidak ditentukan'}
                                    </text>
                                  </view>
                                  {(() => {
                                    const compMeta = getComprehensionMeta(log.comprehension);
                                    if (!compMeta) return null;
                                    return (
                                      <view className="HistoryDetailRow">
                                        <text className="HistoryDetailRow__label">Pemahaman</text>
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
                                      <text className="HistoryDetailRow__label">Catatan Sesi</text>
                                      <text className="HistoryDetailNotes__text">{log.notes}</text>
                                    </view>
                                  )}
                                  <view className="HistoryDetailActions">
                                    <view
                                      data-testid={`anki-mine-btn-${log.id}`}
                                      className="AnkiMineBtn"
                                      bindtap={() => setAnkiLog(log)}
                                    >
                                      <text className="AnkiMineBtn__text">Kirim ke Anki</text>
                                    </view>
                                    <view
                                      data-testid="history-edit-btn"
                                      className="HistoryDetailEditBtn"
                                      bindtap={() => openEditModal(log)}
                                    >
                                      <text className="HistoryDetailEditBtn__text">Edit Sesi</text>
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
              );
            })
          )}
        </view>
      </scroll-view>

      {/* Bottom Sheet Semua Filter (Tanggal, Kategori, Jenis Media, Aktivitas) */}
      {filterSheetOpen && (
        <view className="ModalBackdrop ModalBackdrop--sheet ModalBackdrop--enter">
          <view
            className="BottomSheetDismissArea"
            bindtap={() => setFilterSheetOpen(false)}
          />
          <view className="FilterBottomSheet ModalSheet--enter">
            <view className="BottomSheetHandle" />

            <view className="RowBetween FilterSheetHeader">
              <text className="SectionTitle">Filter Riwayat</text>
              <view className="FilterBottomSheet__headerRight">
                {hasActiveFilter && (
                  <view className="FilterResetPill" bindtap={resetAllFilters}>
                    <text className="FilterResetPill__text">Reset</text>
                  </view>
                )}
                <view className="FilterCloseIconBtn" bindtap={() => setFilterSheetOpen(false)}>
                  <text className="FilterCloseIconBtn__text">✕</text>
                </view>
              </view>
            </view>

            <scroll-view scroll-orientation="vertical" className="FilterBottomSheet__scroll">
              <view className="FilterBottomSheet__content">
                {/* 1. Tanggal */}
                <view className="FilterSection FilterGroupCard">
                  <text className="FilterSection__title">Tanggal</text>
                  <view className="ChipGrid">
                    {[
                      { id: 'all', label: 'Semua' },
                      { id: 'today', label: 'Hari Ini' },
                      { id: '7d', label: '7 Hari Terakhir' },
                      { id: '30d', label: '30 Hari Terakhir' },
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
                  <text className="FilterSection__title">Kategori Refold</text>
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
                      >
                        Semua
                      </text>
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
                  <text className="FilterSection__title">Jenis Media</text>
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
                      >
                        Semua
                      </text>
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
                  <text className="FilterSection__title">Aktivitas</text>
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
                      >
                        Semua
                      </text>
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
                        >
                          Tanpa Aktivitas
                        </text>
                      </view>
                    )}
                  </view>
                </view>
              </view>
            </scroll-view>

            <view
              data-testid="filter-sheet-apply-btn"
              className="PrimaryButton"
              bindtap={() => setFilterSheetOpen(false)}
            >
              <text className="PrimaryButton__text">
                {`Terapkan (${filteredLogs.length} Sesi)`}
              </text>
            </view>
          </view>
        </view>
      )}

      {editingLog && (() => {
        const parsedPreview = Number.parseInt(editDurationText.trim(), 10);
        const previewMinutes =
          Number.isFinite(parsedPreview) && parsedPreview > 0
            ? parsedPreview
            : editingLog.durationMinutes;
        const editCatMeta = CATEGORY_MAP[editCategory];
        const editMediaLabel = MEDIA_MAP[editMedia]?.label ?? editMedia;

        const stepDuration = (delta: number) => {
          const next = Math.max(1, previewMinutes + delta);
          setEditDurationText(String(next));
          setEditDurationKey((prev) => prev + 1);
        };

        return (
          <view className="ModalBackdrop ModalBackdrop--sheet ModalBackdrop--enter">
            <view className="BottomSheetDismissArea" bindtap={() => setEditingLog(null)} />
            <view className="EditLogSheet ModalSheet--enter" catchtap={() => {}}>
              <view className="BottomSheetHandle" />

              <view className="EditLogHeader">
                <view className="EditLogHeader__left">
                  <view
                    className="EditLogHeader__dot"
                    style={{ backgroundColor: editCatMeta.color }}
                  />
                  <view className="EditLogHeader__titles">
                    <text className="SectionTitle">Edit Sesi Imersi</text>
                    <text className="MutedText">
                      {`${formatReadableDate(editingLog.dateKey, todayKey)} • ${formatLogClockTime(editingLog.createdAt)}`}
                    </text>
                  </view>
                </view>
              </view>

              <scroll-view scroll-orientation="vertical" className="FilterBottomSheet__scroll">
                <view className="EditLogSheet__content">
                  {/* Hero Durasi */}
                  <view className="EditLogCard EditLogDurationCard">
                    <view className="RowBetween">
                      <text className="CardLabel">Durasi Sesi</text>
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
                        <text className="EditLogDurationUnit">menit</text>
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
                        <text className="CardLabel">Judul Materi</text>
                        <view className="EditLogMetaRight">
                          {editTitle.length > 0 && (
                            <view
                              bindtap={() => {
                                setEditTitle('');
                                setEditTitleKey((prev) => prev + 1);
                              }}
                            >
                              <text className="EditLogClearText">Hapus</text>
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
                        placeholder="Contoh: Vinland Saga Ep 12, Podcast NHK..."
                        maxlength={80}
                        bindinput={(e) => setEditTitle(e.detail.value)}
                      />
                    </view>

                    <view className="EditLogField">
                      <view className="RowBetween">
                        <text className="CardLabel">Pemahaman Sesi (Opsional)</text>
                        <text className="MutedText">
                          {editComprehension ? `${editComprehension * 20}%` : 'Belum dipilih'}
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
                        <text className="CardLabel">Catatan Sesi</text>
                        <view className="EditLogMetaRight">
                          {editNotes.length > 0 && (
                            <view
                              bindtap={() => {
                                setEditNotes('');
                                setEditNotesKey((prev) => prev + 1);
                              }}
                            >
                              <text className="EditLogClearText">Bersihkan</text>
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
                        placeholder="Tulis catatan pemahaman, kosakata baru, atau kesan sesi di sini..."
                        maxlength={320}
                        maxlines={4}
                        bindinput={(e) => setEditNotes(e.detail.value)}
                      />
                    </view>
                  </view>

                  {/* Klasifikasi Sesi (Dropdown Picker Rapih) */}
                  <view className="EditLogCard EditLogPickerCard">
                    {/* Picker 1: Kategori Refold */}
                    <view
                      data-testid="edit-picker-category"
                      className="EditLogPickerRow"
                      bindtap={() =>
                        setEditOpenPicker(editOpenPicker === 'category' ? null : 'category')
                      }
                    >
                      <text className="EditLogPickerRow__label">Kategori Refold</text>
                      <view className="EditLogPickerRow__right">
                        <CategoryBadge category={editCategory} compact />
                        <text className="EditLogPickerRow__chevron">
                          {editOpenPicker === 'category' ? '▴' : '▾'}
                        </text>
                      </view>
                    </view>

                    {editOpenPicker === 'category' && (
                      <view className="EditLogPickerGrid">
                        {CATEGORIES.map((cat) => {
                          const active = editCategory === cat.id;
                          return (
                            <view
                              key={cat.id}
                              data-testid={`edit-cat-${cat.id}`}
                              className={
                                active
                                  ? 'EditLogPickerOption EditLogPickerOption--active'
                                  : 'EditLogPickerOption'
                              }
                              style={
                                active
                                  ? { backgroundColor: cat.softBg, borderColor: cat.color }
                                  : undefined
                              }
                              bindtap={() => {
                                setEditCategory(cat.id);
                                setEditOpenPicker(null);
                              }}
                            >
                              <view
                                className="EditCatDot"
                                style={{ backgroundColor: cat.color }}
                              />
                              <text
                                className="EditLogPickerOption__text"
                                style={active ? { color: cat.color } : undefined}
                              >
                                {cat.shortLabel}
                              </text>
                            </view>
                          );
                        })}
                      </view>
                    )}

                    <view className="EditLogDivider" />

                    {/* Picker 2: Jenis Media */}
                    <view
                      data-testid="edit-picker-media"
                      className="EditLogPickerRow"
                      bindtap={() =>
                        setEditOpenPicker(editOpenPicker === 'media' ? null : 'media')
                      }
                    >
                      <text className="EditLogPickerRow__label">Jenis Media</text>
                      <view className="EditLogPickerRow__right">
                        <text className="EditLogPickerRow__value">{editMediaLabel}</text>
                        <text className="EditLogPickerRow__chevron">
                          {editOpenPicker === 'media' ? '▴' : '▾'}
                        </text>
                      </view>
                    </view>

                    {editOpenPicker === 'media' && (
                      <view className="EditLogPickerGrid">
                        {MEDIA_TYPES.map((media) => {
                          const active = editMedia === media.id;
                          return (
                            <view
                              key={media.id}
                              data-testid={`edit-media-${media.id}`}
                              className={
                                active
                                  ? 'EditLogPickerOption EditLogPickerOption--active'
                                  : 'EditLogPickerOption'
                              }
                              bindtap={() => {
                                setEditMedia(media.id);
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
                                {media.label}
                              </text>
                            </view>
                          );
                        })}
                      </view>
                    )}

                    <view className="EditLogDivider" />

                    {/* Picker 3: Aktivitas */}
                    <view
                      data-testid="edit-picker-activity"
                      className="EditLogPickerRow"
                      bindtap={() =>
                        setEditOpenPicker(editOpenPicker === 'activity' ? null : 'activity')
                      }
                    >
                      <text className="EditLogPickerRow__label">Aktivitas</text>
                      <view className="EditLogPickerRow__right">
                        <text className="EditLogPickerRow__value">
                          {editActivity || 'Tidak ditentukan'}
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
                          >
                            Tanpa Aktivitas
                          </text>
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
              </scroll-view>

              <view className="EditLogFooter">
                <view className="ButtonRow">
                  <view
                    className="SecondaryButton ButtonFlex"
                    bindtap={() => setEditingLog(null)}
                  >
                    <text className="SecondaryButton__text">Batal</text>
                  </view>
                  <view
                    data-testid="edit-log-save-btn"
                    className="PrimaryButton ButtonFlex"
                    bindtap={handleSaveEdit}
                  >
                    <text className="PrimaryButton__text">Simpan Perubahan</text>
                  </view>
                </view>
              </view>
            </view>
          </view>
        );
      })()}

      <AnkiMiningSheet log={ankiLog} onClose={() => setAnkiLog(null)} />

      {pendingDelete && (
        <view
          className="ModalBackdrop ModalBackdrop--center ModalBackdrop--enter"
          bindtap={() => setPendingDelete(null)}
        >
          <view className="PermissionDialog ConfirmDialog--enter" catchtap={() => {}}>
            <text className="ConfirmDialog__title">Hapus Sesi Imersi?</text>
            <text className="ConfirmDialog__desc">
              {`Sesi "${pendingDisplayTitle}" (${formatDuration(pendingDelete.durationMinutes)}) pada ${formatReadableDate(pendingDelete.dateKey, todayKey)} akan dihapus permanen dari riwayat.`}
            </text>
            <view className="ButtonRow">
              <view
                className="SecondaryButton ButtonFlex"
                bindtap={() => setPendingDelete(null)}
              >
                <text className="SecondaryButton__text">Batal</text>
              </view>
              <view
                className="DangerButton ButtonFlex"
                bindtap={() => {
                  store.deleteLog(pendingDelete.id);
                  setPendingDelete(null);
                }}
              >
                <text className="DangerButton__text">Hapus</text>
              </view>
            </view>
          </view>
        </view>
      )}
    </>
  );
}
