import { useState } from '@lynx-js/react';

import emptyHistoryImg from '../assets/empty-history.png';
import { CategoryBadge } from '../components/CategoryBadge';
import { Icon } from '../components/Icon';
import { MEDIA_MAP } from '../constants/immersion';
import { formatDuration, getLocalDateKey, groupLogsByDate } from '../services/analytics';
import type { KotoLogStore } from '../state/useKotoLogStore';
import type { ImmersionLog, TabId } from '../types/immersion';

interface HistoryScreenProps {
  store: KotoLogStore;
  onNavigate?: (tab: TabId) => void;
}

export function HistoryScreen({ store, onNavigate }: HistoryScreenProps) {
  const [pendingDelete, setPendingDelete] = useState<ImmersionLog | null>(null);
  const todayKey = getLocalDateKey(new Date(), store.settings.endOfDayHour);
  const grouped = groupLogsByDate(store.logs);

  if (grouped.length === 0) {
    return (
      <view className="EmptyStateScreen">
        <image src={emptyHistoryImg} mode="aspectFit" className="EmptyState__image" />
        <text className="EmptyTitle">Riwayat Masih Kosong</text>
        <text className="EmptyState__desc">
          Setiap sesi yang kamu simpan dari tab Catat akan muncul di sini berdasarkan tanggal.
        </text>
        {onNavigate && (
          <view className="PrimaryButton EmptyState__cta" bindtap={() => onNavigate('track')}>
            <text className="PrimaryButton__text">+ Mulai Catat Imersi</text>
          </view>
        )}
      </view>
    );
  }

  return (
    <>
      <scroll-view scroll-orientation="vertical" className="ScreenScroll">
        <view className="ScreenContent">
          {grouped.map((group) => (
            <view key={group.dateKey} className="Card">
              <view className="RowBetween">
                <text className="SectionTitle">
                  {group.dateKey === todayKey ? `Hari Ini (${group.dateKey})` : group.dateKey}
                </text>
                <text className="AccentText">{formatDuration(group.totalMinutes)}</text>
              </view>
              <view className="LogList">
                {group.items.map((log) => (
                  <view key={log.id} className="LogRow">
                    <view className="LogRow__left">
                      <CategoryBadge category={log.category} compact />
                      <text className="LogRow__media">{MEDIA_MAP[log.media].label}</text>
                    </view>
                    <view className="LogRow__right">
                      <text className="LogRow__duration">
                        {formatDuration(log.durationMinutes)}
                      </text>
                      <view
                        data-testid="history-delete-btn"
                        className="DeleteIconButton"
                        bindtap={() => setPendingDelete(log)}
                      >
                        <Icon name="trash" size={16} color="#f87171" />
                      </view>
                    </view>
                  </view>
                ))}
              </view>
            </view>
          ))}
        </view>
      </scroll-view>

      {pendingDelete && (
        <view
          className="ModalBackdrop ModalBackdrop--center ModalBackdrop--enter"
          bindtap={() => setPendingDelete(null)}
        >
          <view className="PermissionDialog ConfirmDialog--enter" catchtap={() => {}}>
            <text className="ConfirmDialog__title">Hapus Sesi Imersi?</text>
            <text className="ConfirmDialog__desc">
              {`Sesi ${MEDIA_MAP[pendingDelete.media].label} (${formatDuration(pendingDelete.durationMinutes)}) pada ${pendingDelete.dateKey} akan dihapus dari riwayat.`}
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
