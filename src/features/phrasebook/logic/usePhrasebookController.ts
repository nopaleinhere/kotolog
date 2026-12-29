import { useEffect, useMemo, useRef, useState } from '@lynx-js/react';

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
import {
  exportPhrasebookToCsv,
  filterPhraseEntries,
  PHRASE_STATUS_LABELS,
} from './phrasebook';
import { formatString, STRINGS } from '../../../shared/locales';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import type {
  MediaType,
  PhrasebookEntry,
  PhraseMasteryStatus,
} from '../../../shared/types/immersion';

export function usePhrasebookController(store: KotoLogStore) {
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
  };
}
