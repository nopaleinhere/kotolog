import { useMemo, useState } from '@lynx-js/react';

import {
  type CatalogFilter,
  filterCatalogItems,
} from '../services/catalogManager';
import type {
  CatalogItemStatus,
  MediaType,
  MediaTypeItem,
} from '../types/immersion';

interface MediaTypeListScreenProps {
  items: MediaTypeItem[];
  selectedId: MediaType;
  onSelect: (id: MediaType) => void;
  onBack: () => void;
  onAdd: (input: {
    title: string;
    description: string;
    status: CatalogItemStatus;
  }) => void;
  onUpdate: (
    id: string,
    patch: Partial<{
      title: string;
      description: string;
      status: CatalogItemStatus;
    }>,
  ) => void;
  onDelete: (id: string) => { ok: boolean; error?: string };
  onToggleStar: (id: string) => void;
  onMoveUp: (id: string) => void;
}

const FILTER_OPTIONS: readonly { id: CatalogFilter; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'starred', label: '★ Favorit' },
  { id: 'active', label: 'Aktif' },
  { id: 'maintenance', label: 'Maintenance' },
];

export function MediaTypeListScreen({
  items,
  selectedId,
  onSelect,
  onBack,
  onAdd,
  onUpdate,
  onDelete,
  onToggleStar,
  onMoveUp,
}: MediaTypeListScreenProps) {
  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [query, setQuery] = useState('');
  const [searchKey, setSearchKey] = useState(0);
  const [notice, setNotice] = useState<{ text: string; tone: 'error' | 'info' } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MediaTypeItem | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<CatalogItemStatus>('active');
  const [formKey, setFormKey] = useState(0);
  const [formError, setFormError] = useState('');

  const [pendingDelete, setPendingDelete] = useState<MediaTypeItem | null>(null);

  const filtered = useMemo(
    () => filterCatalogItems(items, filter, query),
    [items, filter, query],
  );

  const totalActive = useMemo(
    () => items.filter((item) => item.status === 'active').length,
    [items],
  );

  const openAddForm = () => {
    setEditingItem(null);
    setTitle('');
    setDescription('');
    setStatus('active');
    setFormError('');
    setFormKey((k) => k + 1);
    setFormOpen(true);
  };

  const openEditForm = (item: MediaTypeItem) => {
    setEditingItem(item);
    setTitle(item.title);
    setDescription(item.description);
    setStatus(item.status);
    setFormError('');
    setFormKey((k) => k + 1);
    setFormOpen(true);
  };

  const handleSaveForm = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError('Judul jenis media wajib diisi.');
      return;
    }
    if (editingItem) {
      const wouldDeactivateLast =
        editingItem.status === 'active' &&
        status === 'maintenance' &&
        totalActive <= 1;
      if (wouldDeactivateLast) {
        setFormError('Minimal harus ada 1 jenis media berstatus Aktif.');
        return;
      }
      onUpdate(editingItem.id, {
        title: cleanTitle,
        description,
        status,
      });
    } else {
      onAdd({
        title: cleanTitle,
        description,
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
    if (!res.ok) {
      setNotice({ text: res.error ?? 'Tidak dapat menghapus jenis media.', tone: 'error' });
    } else {
      setNotice(null);
    }
  };

  return (
    <view className="CatalogScreen" data-testid="media-type-screen">
      <view className="SubPageHeader">
        <view className="BackButton" data-testid="media-back-btn" bindtap={onBack}>
          <text className="BackButton__text">‹ Kembali</text>
        </view>
        <view className="SubPageHeader__titleWrap">
          <text className="SubPageHeader__title">Jenis Media</text>
          <text className="MutedText">{`${items.length} media • ${totalActive} aktif`}</text>
        </view>
        <view
          data-testid="media-add-btn"
          className="CatalogAddBtn"
          bindtap={openAddForm}
        >
          <text className="CatalogAddBtn__text">+ Tambah</text>
        </view>
      </view>

      <view className="CatalogControls">
        <view className="InputWithSuffix CatalogSearchWrap">
          <input
            key={`media-search-${searchKey}`}
            data-testid="media-search-input"
            className="InputWithSuffix__input"
            default-value={query}
            placeholder="Cari jenis media..."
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
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            return (
              <view
                key={opt.id}
                data-testid={`media-filter-${opt.id}`}
                className={
                  active ? 'CatalogFilterChip CatalogFilterChip--active' : 'CatalogFilterChip'
                }
                bindtap={() => setFilter(opt.id)}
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

        {notice && (
          <view className="CatalogNotice" data-testid="media-notice">
            <text className="CatalogNotice__text">{notice.text}</text>
          </view>
        )}
      </view>

      <scroll-view scroll-orientation="vertical" className="CatalogListScroll">
        <view className="CatalogList">
          {filtered.length === 0 ? (
            <view className="CatalogEmptyCard">
              <text className="CatalogEmptyTitle">Tidak ada jenis media yang cocok</text>
              <text className="MutedText">
                Ubah filter/pencarian atau tambahkan jenis media baru.
              </text>
            </view>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = selectedId === item.id;
              const isMaintenance = item.status === 'maintenance';
              const canMoveUp = filter === 'all' && query.trim().length === 0 && idx > 0;
              return (
                <view
                  key={item.id}
                  data-testid={`media-item-${item.id}`}
                  className={[
                    'CatalogCard',
                    isSelected ? 'CatalogCard--selected' : '',
                    isMaintenance ? 'CatalogCard--maintenance' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  bindtap={() => {
                    if (isMaintenance) {
                      setNotice({
                        text: `"${item.title}" sedang maintenance dan tidak bisa dipilih.`,
                        tone: 'error',
                      });
                      return;
                    }
                    setNotice(null);
                    onSelect(item.id);
                    onBack();
                  }}
                >
                  <view className="CatalogCard__top">
                    <view className="CatalogCard__titleRow">
                      <view className="CatalogCard__texts">
                        <view className="CatalogCard__nameLine">
                          <text className="CatalogCard__title">{item.title}</text>
                          {item.starred && <text className="CatalogStarBadge">★</text>}
                        </view>
                        {item.description.length > 0 && (
                          <text className="CatalogCard__desc">{item.description}</text>
                        )}
                      </view>
                    </view>

                    <view className="CatalogCard__badges">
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
                          {isMaintenance ? 'Maintenance' : 'Aktif'}
                        </text>
                      </view>
                      {isSelected && (
                        <view className="CatalogSelectedPill CatalogSelectedPill--media">
                          <text className="CatalogSelectedPill__text CatalogSelectedPill__text--media">
                            ✓ Dipilih
                          </text>
                        </view>
                      )}
                    </view>
                  </view>

                  <view className="CatalogCardActions" catchtap={() => {}}>
                    <view
                      data-testid={`media-star-${item.id}`}
                      className={
                        item.starred
                          ? 'CatalogActionChip CatalogActionChip--starred'
                          : 'CatalogActionChip'
                      }
                      bindtap={() => onToggleStar(item.id)}
                    >
                      <text
                        className={
                          item.starred
                            ? 'CatalogActionChip__text CatalogActionChip__text--starred'
                            : 'CatalogActionChip__text'
                        }
                      >
                        {item.starred ? '★ Favorit' : '☆ Star'}
                      </text>
                    </view>

                    <view
                      data-testid={`media-up-${item.id}`}
                      className={
                        canMoveUp
                          ? 'CatalogActionChip'
                          : 'CatalogActionChip CatalogActionChip--disabled'
                      }
                      bindtap={() => {
                        if (canMoveUp) onMoveUp(item.id);
                      }}
                    >
                      <text className="CatalogActionChip__text">↑ Atas</text>
                    </view>

                    <view
                      data-testid={`media-edit-${item.id}`}
                      className="CatalogActionChip"
                      bindtap={() => openEditForm(item)}
                    >
                      <text className="CatalogActionChip__text">Ubah</text>
                    </view>

                    <view
                      data-testid={`media-delete-${item.id}`}
                      className="CatalogActionChip CatalogActionChip--danger"
                      bindtap={() => setPendingDelete(item)}
                    >
                      <text className="CatalogActionChip__text CatalogActionChip__text--danger">
                        Hapus
                      </text>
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
          className="ModalBackdrop ModalBackdrop--sheet ModalBackdrop--enter"
          bindtap={() => setFormOpen(false)}
        >
          <view
            className="CatalogFormSheet ModalSheet--enter"
            data-testid="media-form-sheet"
            catchtap={() => {}}
          >
            <view className="BottomSheetHandle" />
            <view className="RowBetween">
              <view className="CatalogFormSheet__headerText">
                <text className="SectionTitle">
                  {editingItem ? 'Ubah Jenis Media' : 'Tambah Jenis Media'}
                </text>
                <text className="MutedText">Atur judul, deskripsi, dan status media</text>
              </view>
              <view className="FilterCloseIconBtn" bindtap={() => setFormOpen(false)}>
                <text className="FilterCloseIconBtn__text">✕</text>
              </view>
            </view>

            <view className="CatalogFormFields">
              <view className="EditLogField">
                <text className="CardLabel">Title</text>
                <input
                  key={`media-title-${formKey}`}
                  data-testid="media-form-title"
                  className="TextInput"
                  default-value={title}
                  placeholder="Contoh: Web Novel"
                  maxlength={40}
                  bindinput={(e) => {
                    setTitle(e.detail.value);
                    if (formError) setFormError('');
                  }}
                />
              </view>

              <view className="EditLogField">
                <text className="CardLabel">Deskripsi</text>
                <textarea
                  key={`media-desc-${formKey}`}
                  data-testid="media-form-desc"
                  className="InlineNoteArea CatalogFormDescArea"
                  default-value={description}
                  placeholder="Jelaskan singkat jenis media ini..."
                  maxlength={160}
                  maxlines={3}
                  bindinput={(e) => setDescription(e.detail.value)}
                />
              </view>

              <view className="EditLogField">
                <text className="CardLabel">Status</text>
                <view className="CatalogStatusToggle">
                  <view
                    data-testid="media-status-active"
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
                    >
                      Aktif (Bisa Dipilih)
                    </text>
                  </view>
                  <view
                    data-testid="media-status-maintenance"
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
                    >
                      Maintenance
                    </text>
                  </view>
                </view>
              </view>

              {formError.length > 0 && (
                <text className="AuthFieldError" data-testid="media-form-error">
                  {formError}
                </text>
              )}
            </view>

            <view className="ButtonRow">
              <view
                className="SecondaryButton ButtonFlex"
                bindtap={() => setFormOpen(false)}
              >
                <text className="SecondaryButton__text">Batal</text>
              </view>
              <view
                data-testid="media-form-save"
                className="PrimaryButton ButtonFlex"
                bindtap={handleSaveForm}
              >
                <text className="PrimaryButton__text">
                  {editingItem ? 'Simpan Perubahan' : 'Tambahkan'}
                </text>
              </view>
            </view>
          </view>
        </view>
      )}

      {pendingDelete && (
        <view
          className="ModalBackdrop ModalBackdrop--center ModalBackdrop--enter"
          bindtap={() => setPendingDelete(null)}
        >
          <view className="ConfirmDialog ConfirmDialog--enter" catchtap={() => {}}>
            <text className="SectionTitle">Hapus Jenis Media?</text>
            <text className="MutedText">
              {`Media "${pendingDelete.title}" akan dihapus dari daftar. Riwayat sesi lama tetap tersimpan aman.`}
            </text>
            <view className="ButtonRow">
              <view
                className="SecondaryButton ButtonFlex"
                bindtap={() => setPendingDelete(null)}
              >
                <text className="SecondaryButton__text">Batal</text>
              </view>
              <view
                data-testid="media-confirm-delete"
                className="DangerButton ButtonFlex"
                bindtap={handleConfirmDelete}
              >
                <text className="DangerButton__text">Hapus</text>
              </view>
            </view>
          </view>
        </view>
      )}
    </view>
  );
}
