import { memo, useEffect, useMemo, useRef, useState } from '@lynx-js/react';

import { BottomSheet } from '../../../shared/components/BottomSheet';
import { Icon } from '../../../shared/components/Icon';
import { useBackDismissable } from '../../../shared/hooks/useAndroidBackHandler';
import {
  CATEGORY_COLOR_PALETTE,
  type CatalogFilter,
  filterCatalogItems,
} from '../logic/catalogManager';
import type {
  AppTheme,
  CatalogItemStatus,
  ImmersionCategory,
  RefoldCategoryItem,
} from '../../../shared/types/immersion';
import { formatString, STRINGS } from '../../../shared/locales';

interface RefoldCategoryListScreenProps {
  items: RefoldCategoryItem[];
  selectedId: ImmersionCategory;
  theme?: AppTheme;
  onSelect: (id: ImmersionCategory) => void;
  onBack: () => void;
  onAdd: (input: {
    title: string;
    description: string;
    color: string;
    status: CatalogItemStatus;
  }) => void;
  onUpdate: (
    id: string,
    patch: Partial<{
      title: string;
      description: string;
      color: string;
      status: CatalogItemStatus;
    }>,
  ) => void;
  onDelete: (id: string) => { ok: boolean; error?: string };
  onToggleStar: (id: string) => void;
  onMoveUp: (id: string) => void;
  onMoveDown: (id: string) => void;
}

const FILTER_OPTIONS: readonly { id: CatalogFilter; label: string }[] = [
  { id: 'all', label: STRINGS.catalogs.list.filters.all },
  { id: 'starred', label: STRINGS.catalogs.list.filters.starred },
  { id: 'active', label: STRINGS.catalogs.list.filters.active },
  { id: 'maintenance', label: STRINGS.catalogs.list.filters.maintenance },
];

const SWIPE_OPEN_X = -92;
const SWIPE_THRESHOLD_X = -42;
const DEFAULT_CARD_SLOT_HEIGHT = 95;
const AUTO_SCROLL_EDGE_PX = 115;

function getTouchCoords(e: unknown): { x: number; y: number } | null {
  if (!e || typeof e !== 'object') return null;
  const ev = e as {
    touches?: Array<{ clientX?: number; clientY?: number; pageX?: number; pageY?: number }>;
    changedTouches?: Array<{ clientX?: number; clientY?: number; pageX?: number; pageY?: number }>;
  };
  const pt = ev.touches?.[0] ?? ev.changedTouches?.[0];
  if (!pt) return null;
  const x = typeof pt.clientX === 'number' ? pt.clientX : pt.pageX;
  const y = typeof pt.clientY === 'number' ? pt.clientY : pt.pageY;
  if (typeof x !== 'number' || typeof y !== 'number') return null;
  return { x, y };
}

export const RefoldCategoryListScreen = memo(function RefoldCategoryListScreen({
  items,
  selectedId,
  theme = 'dark',
  onSelect,
  onBack,
  onAdd,
  onUpdate,
  onDelete,
  onToggleStar,
  onMoveUp,
  onMoveDown,
}: RefoldCategoryListScreenProps) {
  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [query, setQuery] = useState('');
  const [searchKey, setSearchKey] = useState(0);
  const [notice, setNotice] = useState<{ text: string; tone: 'error' | 'info' } | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNotice = (text: string, tone: 'error' | 'info' = 'error') => {
    if (noticeTimerRef.current !== null) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setNotice({ text, tone });
    noticeTimerRef.current = setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, 2600);
  };

  const [swipedId, setSwipedId] = useState<string | null>(null);
  const [liveSwipeId, setLiveSwipeId] = useState<string | null>(null);
  const [liveSwipeX, setLiveSwipeX] = useState(0);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverlayTop, setDragOverlayTop] = useState<number | null>(null);
  const [dragFromIdx, setDragFromIdx] = useState(-1);
  const [dragTargetIdx, setDragTargetIdx] = useState(-1);
  const [slotHeight, setSlotHeight] = useState(DEFAULT_CARD_SLOT_HEIGHT);
  const draggingIdRef = useRef<string | null>(null);
  const dragInitialTopRef = useRef<number | null>(null);
  const dragOverlayTopRef = useRef<number | null>(null);
  const screenTopRef = useRef(0);
  const autoScrollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scrollTopRef = useRef(0);
  const listRectRef = useRef<{ top: number; bottom: number } | null>(null);
  const lastTouchYRef = useRef(0);
  const dragFromIdxRef = useRef(-1);
  const dragTargetIdxRef = useRef(-1);
  const slotHeightRef = useRef(DEFAULT_CARD_SLOT_HEIGHT);
  const filteredLenRef = useRef(0);

  const gestureRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    dragAnchorY: number;
    dragStartScrollTop: number;
    anchorInitialized: boolean;
    baseSwipeX: number;
    didDrag: boolean;
    didSwipe: boolean;
  } | null>(null);

  const stopAutoScroll = () => {
    if (autoScrollTimerRef.current !== null) {
      clearInterval(autoScrollTimerRef.current);
      autoScrollTimerRef.current = null;
    }
  };

  const measureDragBounds = (idx: number) => {
    try {
      const pixelRatio =
        (globalThis as { SystemInfo?: { pixelRatio?: number } }).SystemInfo?.pixelRatio ?? 1;
      if (typeof lynx !== 'undefined' && typeof lynx.createSelectorQuery === 'function') {
        let scale = 1;
        let screenTop = 0;
        lynx
          .createSelectorQuery()
          .select('#refold-screen')
          .invoke({
            method: 'boundingClientRect',
            success: (res: unknown) => {
              const r = res as { top?: number; height?: number } | null;
              if (r && typeof r.height === 'number' && Number.isFinite(r.height) && r.height > 0) {
                scale = r.height > 1200 && pixelRatio > 1 ? pixelRatio : 1;
                screenTop = (typeof r.top === 'number' ? r.top : 0) / scale;
                screenTopRef.current = screenTop;
              }
            },
          })
          .select('#refold-list-scroll')
          .invoke({
            method: 'boundingClientRect',
            success: (res: unknown) => {
              const r = res as { top?: number; bottom?: number; height?: number } | null;
              if (r && typeof r.top === 'number') {
                const rawBottom =
                  typeof r.bottom === 'number'
                    ? r.bottom
                    : typeof r.height === 'number'
                      ? r.top + r.height
                      : 0;
                if (rawBottom > r.top) {
                  const s = scale > 1 ? scale : rawBottom > 1200 && pixelRatio > 1 ? pixelRatio : 1;
                  listRectRef.current = {
                    top: r.top / s,
                    bottom: rawBottom / s,
                  };
                }
              }
            },
          })
          .select(`#refold-wrap-${idx}`)
          .invoke({
            method: 'boundingClientRect',
            success: (res: unknown) => {
              const r = res as { top?: number; height?: number } | null;
              if (r && typeof r.height === 'number' && Number.isFinite(r.height)) {
                const s = scale > 1 ? scale : r.height > 180 && pixelRatio > 1 ? pixelRatio : 1;
                const dpH = r.height / s;
                const nextSlot = Math.max(76, Math.min(132, Math.round(dpH + 10)));
                slotHeightRef.current = nextSlot;
                setSlotHeight(nextSlot);
                if (typeof r.top === 'number' && Number.isFinite(r.top)) {
                  const cardTop = r.top / s;
                  const initialTop = cardTop - screenTop;
                  dragInitialTopRef.current = initialTop;
                  const anchorY = gestureRef.current?.dragAnchorY ?? lastTouchYRef.current;
                  const nextOverlayTop = initialTop + (lastTouchYRef.current - anchorY);
                  dragOverlayTopRef.current = nextOverlayTop;
                  setDragOverlayTop(nextOverlayTop);
                }
              }
            },
          })
          .exec();
      } else {
        const fallbackTop = Math.max(0, lastTouchYRef.current - (DEFAULT_CARD_SLOT_HEIGHT - 10) / 2);
        dragInitialTopRef.current = fallbackTop;
        dragOverlayTopRef.current = fallbackTop;
        setDragOverlayTop(fallbackTop);
      }
    } catch {
      const fallbackTop = Math.max(0, lastTouchYRef.current - (DEFAULT_CARD_SLOT_HEIGHT - 10) / 2);
      dragInitialTopRef.current = fallbackTop;
      dragOverlayTopRef.current = fallbackTop;
      setDragOverlayTop(fallbackTop);
    }
  };

  const updateDragPosition = (touchY: number) => {
    const g = gestureRef.current;
    const fromIdx = dragFromIdxRef.current;
    const len = filteredLenRef.current;
    if (!g || fromIdx < 0 || len <= 0) return;
    const sh = slotHeightRef.current;
    const rawOffset = touchY - g.dragAnchorY + (scrollTopRef.current - g.dragStartScrollTop);
    const minOffset = -fromIdx * sh - 16;
    const maxOffset = (len - 1 - fromIdx) * sh + 16;
    const nextOffset = Math.max(minOffset, Math.min(maxOffset, rawOffset));
    const nextTarget = Math.max(0, Math.min(len - 1, fromIdx + Math.round(nextOffset / sh)));
    if (nextTarget !== dragTargetIdxRef.current) {
      dragTargetIdxRef.current = nextTarget;
      setDragTargetIdx(nextTarget);
    }
  };

  const scrollListTo = (nextOffset: number) => {
    const clamped = Math.max(0, nextOffset);
    scrollTopRef.current = clamped;
    try {
      if (typeof lynx !== 'undefined' && typeof lynx.createSelectorQuery === 'function') {
        lynx
          .createSelectorQuery()
          .select('#refold-list-scroll')
          .invoke({
            method: 'scrollTo',
            params: { offset: clamped, smooth: false },
          })
          .exec();
      }
    } catch {
      // Safe no-op outside Lynx runtime
    }
  };

  useEffect(() => {
    return () => {
      stopAutoScroll();
      if (noticeTimerRef.current !== null) {
        clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RefoldCategoryItem | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState<string>(CATEGORY_COLOR_PALETTE[0]);
  const [status, setStatus] = useState<CatalogItemStatus>('active');
  const [formKey, setFormKey] = useState(0);
  const [formError, setFormError] = useState('');

  const [pendingDelete, setPendingDelete] = useState<RefoldCategoryItem | null>(null);
  useBackDismissable(Boolean(pendingDelete), () => setPendingDelete(null));

  const canReorder = filter === 'all' && query.trim().length === 0;
  const backIconColor = theme === 'light' ? '#0f172a' : '#f8fafc';

  const filtered = useMemo(
    () => filterCatalogItems(items, filter, query),
    [items, filter, query],
  );
  filteredLenRef.current = filtered.length;

  const totalActive = useMemo(
    () => items.filter((item) => item.status === 'active').length,
    [items],
  );
  const draggingItem = draggingId
    ? filtered.find((item) => item.id === draggingId) ?? null
    : null;
  const displayItems = useMemo(() => {
    if (
      draggingId === null ||
      dragFromIdx < 0 ||
      dragTargetIdx < 0 ||
      dragFromIdx >= filtered.length ||
      dragTargetIdx >= filtered.length ||
      dragFromIdx === dragTargetIdx
    ) {
      return filtered;
    }
    const next = [...filtered];
    const [moved] = next.splice(dragFromIdx, 1);
    next.splice(dragTargetIdx, 0, moved);
    return next;
  }, [filtered, draggingId, dragFromIdx, dragTargetIdx]);

  const handleTouchStart = (id: string, e: unknown) => {
    const pt = getTouchCoords(e);
    if (!pt) return;
    const baseSwipeX = swipedId === id ? SWIPE_OPEN_X : 0;
    if (swipedId && swipedId !== id) {
      setSwipedId(null);
    }
    gestureRef.current = {
      id,
      startX: pt.x,
      startY: pt.y,
      dragAnchorY: pt.y,
      dragStartScrollTop: scrollTopRef.current,
      anchorInitialized: false,
      baseSwipeX,
      didDrag: false,
      didSwipe: false,
    };
    lastTouchYRef.current = pt.y;
  };

  const handleLongPress = (id: string, idx: number) => {
    if (!canReorder) {
      showNotice('Reset filter & pencarian untuk menggeser urutan item.', 'info');
      return;
    }
    setSwipedId(null);
    setLiveSwipeId(null);
    setLiveSwipeX(0);
    setDraggingId(id);
    draggingIdRef.current = id;
    dragInitialTopRef.current = null;
    dragOverlayTopRef.current = null;
    setDragOverlayTop(null);
    setDragFromIdx(idx);
    setDragTargetIdx(idx);
    dragFromIdxRef.current = idx;
    dragTargetIdxRef.current = idx;
    slotHeightRef.current = DEFAULT_CARD_SLOT_HEIGHT;
    setSlotHeight(DEFAULT_CARD_SLOT_HEIGHT);
    listRectRef.current = null;
    if (gestureRef.current && gestureRef.current.id === id) {
      gestureRef.current.didDrag = true;
      gestureRef.current.dragAnchorY = lastTouchYRef.current;
      gestureRef.current.dragStartScrollTop = scrollTopRef.current;
      gestureRef.current.anchorInitialized = true;
    }
    measureDragBounds(idx);
    stopAutoScroll();
    autoScrollTimerRef.current = setInterval(() => {
      const rect = listRectRef.current;
      if (!rect) return;
      const listH = rect.bottom - rect.top;
      const totalContentH = filteredLenRef.current * slotHeightRef.current + 46;
      const maxScroll = Math.max(0, totalContentH - listH);
      const cardH = Math.max(76, slotHeightRef.current - 10);
      const overlayTop = dragOverlayTopRef.current;
      const cardTop =
        overlayTop !== null
          ? screenTopRef.current + overlayTop
          : lastTouchYRef.current - cardH / 2;
      const cardBottom = cardTop + cardH;

      if (cardTop < rect.top + AUTO_SCROLL_EDGE_PX && scrollTopRef.current > 0) {
        const depth = Math.min(1, (rect.top + AUTO_SCROLL_EDGE_PX - cardTop) / AUTO_SCROLL_EDGE_PX);
        const step = Math.round(6 + depth * 14);
        scrollListTo(Math.max(0, scrollTopRef.current - step));
        updateDragPosition(lastTouchYRef.current);
      } else if (cardBottom > rect.bottom - AUTO_SCROLL_EDGE_PX && scrollTopRef.current < maxScroll) {
        const depth = Math.min(1, (cardBottom - (rect.bottom - AUTO_SCROLL_EDGE_PX)) / AUTO_SCROLL_EDGE_PX);
        const step = Math.round(6 + depth * 14);
        scrollListTo(Math.min(maxScroll, scrollTopRef.current + step));
        updateDragPosition(lastTouchYRef.current);
      }
    }, 32);
  };

  const handleTouchMove = (id: string, _idx: number, e: unknown) => {
    const activeDragId = draggingIdRef.current;
    const pt = getTouchCoords(e);
    if (!pt) return;
    lastTouchYRef.current = pt.y;

    if (activeDragId !== null) {
      if (dragInitialTopRef.current !== null && gestureRef.current) {
        const nextOverlayTop = dragInitialTopRef.current + (pt.y - gestureRef.current.dragAnchorY);
        dragOverlayTopRef.current = nextOverlayTop;
        setDragOverlayTop(nextOverlayTop);
      }
      updateDragPosition(pt.y);
      return;
    }

    const g = gestureRef.current;
    if (!g || g.id !== id) return;
    const dx = pt.x - g.startX;
    const dy = pt.y - g.startY;
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      g.didSwipe = true;
      const nextX = Math.max(SWIPE_OPEN_X - 6, Math.min(0, g.baseSwipeX + dx));
      setLiveSwipeId(id);
      setLiveSwipeX(nextX);
    }
  };

  const handleTouchEnd = (id: string) => {
    stopAutoScroll();
    const g = gestureRef.current;
    const activeDragId = draggingIdRef.current;
    if (activeDragId !== null) {
      const fromIdx = dragFromIdxRef.current;
      const toIdx = dragTargetIdxRef.current;
      draggingIdRef.current = null;
      dragInitialTopRef.current = null;
      dragOverlayTopRef.current = null;
      setDragOverlayTop(null);
      setDraggingId(null);
      setDragFromIdx(-1);
      setDragTargetIdx(-1);
      dragFromIdxRef.current = -1;
      dragTargetIdxRef.current = -1;
      if (fromIdx >= 0 && toIdx >= 0 && fromIdx !== toIdx) {
        if (toIdx < fromIdx) {
          for (let i = 0; i < fromIdx - toIdx; i++) {
            onMoveUp(activeDragId);
          }
        } else {
          for (let i = 0; i < toIdx - fromIdx; i++) {
            onMoveDown(activeDragId);
          }
        }
      }
    }
    if (g && g.id === id && g.didSwipe) {
      if (liveSwipeId === id && liveSwipeX <= SWIPE_THRESHOLD_X) {
        setSwipedId(id);
      } else {
        setSwipedId(null);
      }
      setLiveSwipeId(null);
      setLiveSwipeX(0);
    }
    if (g && !g.didDrag && !g.didSwipe) {
      gestureRef.current = null;
    } else {
      setTimeout(() => {
        gestureRef.current = null;
      }, 60);
    }
  };

  const openAddForm = () => {
    setSwipedId(null);
    setEditingItem(null);
    setTitle('');
    setDescription('');
    setColor(CATEGORY_COLOR_PALETTE[0]);
    setStatus('active');
    setFormError('');
    setFormKey((k) => k + 1);
    setFormOpen(true);
  };

  const openEditForm = (item: RefoldCategoryItem) => {
    setSwipedId(null);
    setEditingItem(item);
    setTitle(item.title);
    setDescription(item.description);
    setColor(item.color);
    setStatus(item.status);
    setFormError('');
    setFormKey((k) => k + 1);
    setFormOpen(true);
  };

  const handleSaveForm = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError(STRINGS.catalogs.list.category.titleRequired);
      return;
    }
    if (editingItem) {
      const wouldDeactivateLast =
        editingItem.status === 'active' &&
        status === 'maintenance' &&
        totalActive <= 1;
      if (wouldDeactivateLast) {
        setFormError(STRINGS.catalogs.list.category.minOneActive);
        return;
      }
      onUpdate(editingItem.id, {
        title: cleanTitle,
        description,
        color,
        status,
      });
    } else {
      onAdd({
        title: cleanTitle,
        description,
        color,
        status,
      });
    }
    setFormOpen(false);
    setEditingItem(null);
    setNotice(null);
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    const res = onDelete(pendingDelete.id);
    setPendingDelete(null);
    setSwipedId(null);
    if (!res.ok) {
      showNotice(res.error ?? 'Tidak dapat menghapus kategori.', 'error');
    } else {
      setNotice(null);
    }
  };

  return (
    <view
      id="refold-screen"
      className="SubScreen CatalogScreen"
      data-testid="refold-category-screen"
      bindtouchend={
        draggingId !== null ? () => handleTouchEnd(draggingIdRef.current ?? draggingId) : undefined
      }
      bindtouchcancel={
        draggingId !== null ? () => handleTouchEnd(draggingIdRef.current ?? draggingId) : undefined
      }
    >
      <view className="SubHeader CatalogHeader">
        <view className="IconButton" data-testid="refold-back-btn" bindtap={onBack}>
          <Icon name="back" size={22} color={backIconColor} />
        </view>
        <view className="SubPageHeader__titleWrap">
          <text className="SubPageHeader__title">{STRINGS.catalogs.ui.kategoriRefold}</text>
          <text className="MutedText">{`${items.length} kategori • ${totalActive} aktif`}</text>
        </view>
        <view
          data-testid="refold-add-btn"
          className="CatalogAddBtn"
          bindtap={openAddForm}
        >
          <text className="CatalogAddBtn__plus">+</text>
          <text className="CatalogAddBtn__text">{STRINGS.catalogs.ui.tambah}</text>
        </view>
      </view>

      <view className="CatalogControls">
        <view className="InputWithSuffix CatalogSearchWrap">
          <input
            key={`refold-search-${searchKey}`}
            data-testid="refold-search-input"
            className="InputWithSuffix__input"
            default-value={query}
            placeholder={STRINGS.catalogs.ui.cariKategoriRefold}
            maxlength={60}
            bindinput={(e) => {
              setQuery(e.detail.value);
              setSwipedId(null);
            }}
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
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            return (
              <view
                key={opt.id}
                data-testid={`refold-filter-${opt.id}`}
                className={
                  active ? 'CatalogFilterChip CatalogFilterChip--active' : 'CatalogFilterChip'
                }
                bindtap={() => {
                  setFilter(opt.id);
                  setSwipedId(null);
                }}
              >
                <text
                  className={
                    active
                      ? 'CatalogFilterChip__text CatalogFilterChip__text--active'
                      : 'CatalogFilterChip__text'
                  }
                >
                  {opt.label}
                </text>
              </view>
            );
          })}
        </view>

        <view className="CatalogTipStrip">
          <text className="CatalogTipStrip__item">{STRINGS.catalogs.ui.tahanGeserUntukUrutkan}</text>
          <text className="CatalogTipStrip__sep">•</text>
          <text className="CatalogTipStrip__item">{STRINGS.catalogs.ui.geserKiriUntukHapus}</text>
        </view>
      </view>

      <scroll-view
        id="refold-list-scroll"
        scroll-orientation="vertical"
        enable-scroll={true}
        bindscroll={(e) => {
          const top = (e.detail as { scrollTop?: number } | undefined)?.scrollTop;
          if (typeof top === 'number' && Number.isFinite(top)) {
            scrollTopRef.current = top;
          }
        }}
        className="CatalogListScroll"
      >
        <view className="CatalogList">
          {filtered.length === 0 ? (
            <view className="CatalogEmptyCard">
              <view className="CatalogEmptyIcon">
                <text className="CatalogEmptyIcon__text">
                  {filter === 'starred' ? '☆' : filter === 'maintenance' ? '○' : '⌕'}
                </text>
              </view>
              <text className="CatalogEmptyTitle">
                {query.trim().length > 0
                  ? STRINGS.catalogs.list.category.emptySearchTitle
                  : filter === 'starred'
                    ? STRINGS.catalogs.list.category.emptyStarredTitle
                    : filter === 'maintenance'
                      ? STRINGS.catalogs.list.category.emptyMaintenanceTitle
                      : STRINGS.catalogs.list.category.emptyDefaultTitle}
              </text>
              <text className="CatalogEmptyDesc">
                {query.trim().length > 0
                  ? formatString(STRINGS.catalogs.list.category.emptySearchDesc, {
                      query: query.trim(),
                    })
                  : filter === 'starred'
                    ? STRINGS.catalogs.list.category.emptyStarredDesc
                    : filter === 'maintenance'
                      ? STRINGS.catalogs.list.category.emptyMaintenanceDesc
                      : STRINGS.catalogs.list.category.emptyDefaultDesc}
              </text>
              <view
                className="CatalogEmptyBtn"
                bindtap={() => {
                  if (query.trim().length > 0) {
                    setQuery('');
                    setSearchKey((k) => k + 1);
                  } else if (filter !== 'all') {
                    setFilter('all');
                  } else {
                    openAddForm();
                  }
                }}
              >
                <text className="CatalogEmptyBtn__text">
                  {query.trim().length > 0
                    ? STRINGS.catalogs.list.resetSearch
                    : filter !== 'all'
                      ? STRINGS.catalogs.list.showAll
                      : STRINGS.catalogs.list.category.addAction}
                </text>
              </view>
            </view>
          ) : (
            displayItems.map((item, idx) => {
              const isSelected = selectedId === item.id;
              const isMaintenance = item.status === 'maintenance';
              const isDragging = draggingId === item.id;
              const isSwipeVisible =
                !isDragging &&
                ((liveSwipeId === item.id && liveSwipeX < -4) || swipedId === item.id);
              const offsetX =
                liveSwipeId === item.id
                  ? liveSwipeX
                  : swipedId === item.id
                    ? SWIPE_OPEN_X
                    : 0;
              const cardTransform =
                !isDragging && offsetX !== 0
                  ? `translateX(${offsetX}px)`
                  : 'translateY(0px)';

              return (
                <view
                  key={idx}
                  id={`refold-wrap-${idx}`}
                  className={
                    isDragging ? 'CatalogSwipeWrap CatalogSwipeWrap--dragging' : 'CatalogSwipeWrap'
                  }
                  catchtouchmove={
                    draggingId !== null
                      ? (e) => handleTouchMove(draggingId, dragFromIdx, e)
                      : undefined
                  }
                  bindtouchend={
                    draggingId !== null ? () => handleTouchEnd(draggingId) : undefined
                  }
                  bindtouchcancel={
                    draggingId !== null ? () => handleTouchEnd(draggingId) : undefined
                  }
                >
                  {isSwipeVisible && (
                    <view
                      data-testid={`refold-delete-${item.id}`}
                      className="CatalogSwipeDeleteAction"
                      catchtap={() => setPendingDelete(item)}
                    >
                      <text className="CatalogSwipeDeleteAction__icon">✕</text>
                      <text className="CatalogSwipeDeleteAction__text">{STRINGS.catalogs.ui.hapus}</text>
                    </view>
                  )}

                  <view
                    data-testid={`refold-item-${item.id}`}
                    className={[
                      'CatalogCard',
                      isSelected ? 'CatalogCard--selected' : '',
                      isMaintenance ? 'CatalogCard--maintenance' : '',
                      isDragging ? 'CatalogCard--dragSource' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    style={{
                      transform: cardTransform,
                      ...(isSelected && !isMaintenance
                        ? { borderColor: item.color }
                        : {}),
                    }}
                    bindtouchstart={(e) => handleTouchStart(item.id, e)}
                    bindtouchmove={(e) => handleTouchMove(draggingIdRef.current ?? item.id, idx, e)}
                    bindtouchend={() => handleTouchEnd(draggingIdRef.current ?? item.id)}
                    bindtouchcancel={() => handleTouchEnd(draggingIdRef.current ?? item.id)}
                    bindlongpress={() => handleLongPress(item.id, idx)}
                    bindtap={() => {
                      if (gestureRef.current?.didDrag || gestureRef.current?.didSwipe) {
                        return;
                      }
                      if (swipedId === item.id) {
                        setSwipedId(null);
                        return;
                      }
                      if (isMaintenance) {
                        showNotice(
                          `Kategori "${item.title}" sedang nonaktif. Ubah statusnya ke Aktif terlebih dahulu agar bisa dipilih.`,
                          'error',
                        );
                        return;
                      }
                      setNotice(null);
                      onSelect(item.id);
                      onBack();
                    }}
                  >
                    <view className="CatalogCard__mainRow">
                      <view
                        className="CatalogColorBar"
                        style={{ backgroundColor: item.color }}
                      />

                      <view className="CatalogCard__texts">
                        <view className="CatalogCard__nameLine">
                          <text className="CatalogCard__title">{item.title}</text>
                          <view
                            className={
                              isMaintenance
                                ? 'CatalogStatusPill CatalogStatusPill--maint'
                                : 'CatalogStatusPill CatalogStatusPill--active'
                            }
                          >
                            <text
                              className={
                                isMaintenance
                                  ? 'CatalogStatusPill__text CatalogStatusPill__text--maint'
                                  : 'CatalogStatusPill__text CatalogStatusPill__text--active'
                              }
                            >
                              {isMaintenance
                                ? STRINGS.catalogs.list.statusInactive
                                : STRINGS.catalogs.list.statusActive}
                            </text>
                          </view>
                        </view>

                        {item.description.length > 0 && (
                          <text className="CatalogCard__desc">{item.description}</text>
                        )}
                      </view>

                      <view className="CatalogCardTrailing" catchtap={() => {}}>
                        <view
                          data-testid={`refold-star-${item.id}`}
                          className={
                            item.starred
                              ? 'CatalogIconBtn CatalogIconBtn--starred'
                              : 'CatalogIconBtn'
                          }
                          bindtap={() => onToggleStar(item.id)}
                        >
                          <text
                            className={
                              item.starred
                                ? 'CatalogIconBtn__text CatalogIconBtn__text--starred'
                                : 'CatalogIconBtn__text'
                            }
                          >
                            {item.starred ? '★' : '☆'}
                          </text>
                        </view>
                        <view
                          data-testid={`refold-edit-${item.id}`}
                          className="CatalogIconBtn"
                          bindtap={() => openEditForm(item)}
                        >
                          <text className="CatalogIconBtn__text">✎</text>
                        </view>
                      </view>
                    </view>
                  </view>
                  {isDragging && (
                    <view className="CatalogDropPlaceholder CatalogDropPlaceholder--inSlot">
                      <text className="CatalogDropPlaceholder__text">{STRINGS.catalogs.ui.posisiBaruLepasDi}</text>
                    </view>
                  )}
                </view>
              );
            })
          )}
        </view>
      </scroll-view>

      {draggingItem && dragOverlayTop !== null && (
        <view
          className="CatalogDragOverlay"
          style={{ top: `${Math.round(dragOverlayTop)}px` }}
        >
          <view
            className="CatalogCard CatalogCard--dragging"
            style={
              selectedId === draggingItem.id && draggingItem.status !== 'maintenance'
                ? { borderColor: draggingItem.color }
                : undefined
            }
          >
            <view className="CatalogCard__mainRow">
              <view
                className="CatalogColorBar"
                style={{ backgroundColor: draggingItem.color }}
              />
              <view className="CatalogCard__texts">
                <view className="CatalogCard__nameLine">
                  <text className="CatalogCard__title">{draggingItem.title}</text>
                  <view
                    className={
                      draggingItem.status === 'maintenance'
                        ? 'CatalogStatusPill CatalogStatusPill--maint'
                        : 'CatalogStatusPill CatalogStatusPill--active'
                    }
                  >
                    <text
                      className={
                        draggingItem.status === 'maintenance'
                          ? 'CatalogStatusPill__text CatalogStatusPill__text--maint'
                          : 'CatalogStatusPill__text CatalogStatusPill__text--active'
                      }
                    >
                      {draggingItem.status === 'maintenance'
                        ? STRINGS.catalogs.list.statusInactive
                        : STRINGS.catalogs.list.statusActive}
                    </text>
                  </view>
                </view>
                {draggingItem.description.length > 0 && (
                  <text className="CatalogCard__desc">{draggingItem.description}</text>
                )}
              </view>
              <view className="CatalogCardTrailing">
                <view
                  className={
                    draggingItem.starred
                      ? 'CatalogIconBtn CatalogIconBtn--starred'
                      : 'CatalogIconBtn'
                  }
                >
                  <text
                    className={
                      draggingItem.starred
                        ? 'CatalogIconBtn__text CatalogIconBtn__text--starred'
                        : 'CatalogIconBtn__text'
                    }
                  >
                    {draggingItem.starred ? '★' : '☆'}
                  </text>
                </view>
                <view className="CatalogIconBtn">
                  <text className="CatalogIconBtn__text">✎</text>
                </view>
              </view>
            </view>
          </view>
        </view>
      )}

      <BottomSheet
        visible={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingItem ? 'Ubah Kategori Refold' : 'Tambah Kategori Refold'}
        subtitle={STRINGS.catalogs.ui.aturJudulDeskripsiWarna}
        testId="refold-form-sheet"
        hideCloseButton
        elevated
        scrollable
        footer={
          <>
            <view className="SecondaryButton" bindtap={() => setFormOpen(false)}>
              <text className="SecondaryButton__text">{STRINGS.catalogs.ui.batal}</text>
            </view>
            <view
              data-testid="refold-form-save"
              className="PrimaryButton"
              bindtap={handleSaveForm}
            >
              <text className="PrimaryButton__text">
                {editingItem ? STRINGS.catalogs.list.saveEdit : STRINGS.catalogs.list.saveAdd}
              </text>
            </view>
          </>
        }
      >
        <view className="CatalogFormFields">
              <view className="EditLogField">
                <text className="CardLabel">{STRINGS.catalogs.ui.title}</text>
                <input
                  key={`refold-title-${formKey}`}
                  data-testid="refold-form-title"
                  className="TextInput"
                  default-value={title}
                  placeholder={STRINGS.catalogs.ui.contohActiveListening}
                  maxlength={40}
                  bindinput={(e) => {
                    setTitle(e.detail.value);
                    if (formError) setFormError('');
                  }}
                />
              </view>

              <view className="EditLogField">
                <text className="CardLabel">{STRINGS.catalogs.ui.deskripsi}</text>
                <textarea
                  key={`refold-desc-${formKey}`}
                  data-testid="refold-form-desc"
                  className="InlineNoteArea CatalogFormDescArea"
                  default-value={description}
                  placeholder={STRINGS.catalogs.ui.jelaskanSingkatKapanKategori}
                  maxlength={160}
                  maxlines={3}
                  bindinput={(e) => setDescription(e.detail.value)}
                />
              </view>

              <view className="EditLogField">
                <text className="CardLabel">{STRINGS.catalogs.ui.warna}</text>
                <view className="CatalogColorGrid">
                  {CATEGORY_COLOR_PALETTE.map((swatch) => {
                    const active = color.toUpperCase() === swatch.toUpperCase();
                    return (
                      <view
                        key={swatch}
                        data-testid={`refold-color-${swatch.replace('#', '')}`}
                        className={
                          active
                            ? 'CatalogColorSwatch CatalogColorSwatch--active'
                            : 'CatalogColorSwatch'
                        }
                        style={{ backgroundColor: swatch }}
                        bindtap={() => setColor(swatch)}
                      >
                        {active && <text className="CatalogColorSwatch__check">✓</text>}
                      </view>
                    );
                  })}
                </view>
              </view>

              <view className="EditLogField">
                <text className="CardLabel">{STRINGS.catalogs.ui.status}</text>
                <view className="CatalogStatusToggle">
                  <view
                    data-testid="refold-status-active"
                    className={
                      status === 'active'
                        ? 'CatalogStatusOption CatalogStatusOption--active'
                        : 'CatalogStatusOption'
                    }
                    bindtap={() => setStatus('active')}
                  >
                    <text
                      className={
                        status === 'active'
                          ? 'CatalogStatusOption__text CatalogStatusOption__text--active'
                          : 'CatalogStatusOption__text'
                      }
                    >{STRINGS.catalogs.ui.aktif}</text>
                  </view>
                  <view
                    data-testid="refold-status-maintenance"
                    className={
                      status === 'maintenance'
                        ? 'CatalogStatusOption CatalogStatusOption--maint'
                        : 'CatalogStatusOption'
                    }
                    bindtap={() => setStatus('maintenance')}
                  >
                    <text
                      className={
                        status === 'maintenance'
                          ? 'CatalogStatusOption__text CatalogStatusOption__text--maint'
                          : 'CatalogStatusOption__text'
                      }
                    >{STRINGS.catalogs.ui.inaktif}</text>
                  </view>
                </view>
              </view>

              {formError.length > 0 && (
                <text className="AuthFieldError" data-testid="refold-form-error">
                  {formError}
                </text>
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
            <text className="CatalogDeleteDialog__title">{STRINGS.catalogs.ui.hapusKategori}</text>
            <text className="CatalogDeleteDialog__desc">
              {formatString(STRINGS.catalogs.list.category.deleteConfirmDesc, {
                title: pendingDelete.title,
              })}
            </text>
            <view className="ButtonRow CatalogDeleteDialog__actions">
              <view
                className="SecondaryButton ButtonFlex"
                bindtap={() => setPendingDelete(null)}
              >
                <text className="SecondaryButton__text">{STRINGS.catalogs.ui.batal}</text>
              </view>
              <view
                data-testid="refold-confirm-delete"
                className="DangerButton ButtonFlex"
                bindtap={handleConfirmDelete}
              >
                <text className="DangerButton__text">{STRINGS.catalogs.ui.hapus}</text>
              </view>
            </view>
          </view>
        </view>
      )}
      {notice && (
        <view
          data-testid="refold-notice"
          className={
            notice.tone === 'error' ? 'AppToast AppToast--danger' : 'AppToast AppToast--success'
          }
        >
          <text className="AppToast__text">{notice.text}</text>
        </view>
      )}
    </view>
  );
});
