import { useEffect, useState } from '@lynx-js/react';

import { useBackDismissable } from '../../../shared/hooks/useAndroidBackHandler';
import { resolveCategoryMeta, resolveMediaMeta } from '../../catalogs/logic/catalogManager';
import {
  filterLogsByLanguage,
  formatReadableDate,
  getLocalDateKey,
  getTotalMinutes,
  groupLogsByDate,
  shiftDateKey,
} from '../../../shared/services/analytics';
import { STRINGS } from '../../../shared/locales';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import type { ImmersionCategory, ImmersionLog, MediaType } from '../../../shared/types/immersion';

export type DateFilterValue = 'all' | 'today' | '7d' | '30d' | string;
export type ActivityFilterValue = 'all' | '__none__' | string;

export function collapseExpandedItemsForDate(
  expandedItems: Record<string, boolean>,
  logs: readonly ImmersionLog[],
  dateKey: string,
): Record<string, boolean> {
  const idsToCollapse = new Set(
    logs.filter((log) => log.dateKey === dateKey).map((log) => log.id),
  );
  if (idsToCollapse.size === 0) return expandedItems;
  let changed = false;
  const next: Record<string, boolean> = {};
  for (const [id, isExpanded] of Object.entries(expandedItems)) {
    if (isExpanded && idsToCollapse.has(id)) {
      changed = true;
      continue;
    }
    next[id] = isExpanded;
  }
  return changed ? next : expandedItems;
}

export function useHistoryController(store: KotoLogStore) {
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
    if (currentlyExpanded) {
      setExpandedItems((prev) => collapseExpandedItemsForDate(prev, langLogs, dateKey));
    }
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

  return {
    pendingDelete,
    setPendingDelete,
    ankiLog,
    setAnkiLog,
    editingLog,
    setEditingLog,
    editDurationText,
    setEditDurationText,
    editDurationKey,
    setEditDurationKey,
    editTitle,
    setEditTitle,
    editTitleKey,
    setEditTitleKey,
    editCategory,
    setEditCategory,
    editMedia,
    setEditMedia,
    editActivity,
    setEditActivity,
    editNotes,
    setEditNotes,
    editNotesKey,
    setEditNotesKey,
    editComprehension,
    setEditComprehension,
    editOpenPicker,
    setEditOpenPicker,
    filterSheetOpen,
    setFilterSheetOpen,
    dateFilter,
    setDateFilter,
    categoryFilter,
    setCategoryFilter,
    mediaFilter,
    setMediaFilter,
    activityFilter,
    setActivityFilter,
    expandedDates,
    expandedItems,
    openEditModal,
    handleSaveEdit,
    langLogs,
    todayKey,
    filteredLogs,
    activeFilterCount,
    hasActiveFilter,
    resetAllFilters,
    totalAllMinutes,
    totalFilteredMinutes,
    grouped,
    uniqueDates,
    noActivityCount,
    availableCategories,
    availableMedia,
    availableActivities,
    activeFilterLabels,
    toggleDateExpanded,
    toggleItemExpanded,
    pendingDisplayTitle,
  };
}
