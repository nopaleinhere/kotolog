import { useMemo, useState } from '@lynx-js/react';

import { useBackDismissable } from '../../../shared/hooks/useAndroidBackHandler';
import { resolveMediaMeta } from '../../catalogs/logic/catalogManager';
import {
  filterLibraryItems,
  LIBRARY_STATUS_LABELS,
} from './mediaLibrary';
import { STRINGS } from '../../../shared/locales';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import type {
  ImmersionCategory,
  LibraryItemStatus,
  MediaLibraryItem,
  MediaType,
} from '../../../shared/types/immersion';

export function useMediaLibraryController(store: KotoLogStore) {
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

  return {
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
    formOpen,
    setFormOpen,
    editingItem,
    formKey,
    title,
    setTitle,
    media,
    setMedia,
    category,
    setCategory,
    status,
    setStatus,
    unitLabel,
    setUnitLabel,
    totalUnits,
    setTotalUnits,
    completedUnits,
    setCompletedUnits,
    notes,
    setNotes,
    formError,
    setFormError,
    pendingDelete,
    setPendingDelete,
    activeMediaOptions,
    activeCategoryOptions,
    filtered,
    activeFilterLabels,
    activeFilterCount,
    hasActiveFilter,
    resetAllFilters,
    ongoingCount,
    openAddForm,
    openEditForm,
    handleSave,
  };
}
