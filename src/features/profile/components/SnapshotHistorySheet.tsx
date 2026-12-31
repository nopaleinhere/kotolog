import { useEffect, useState } from '@lynx-js/react';

import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { EmptyStateCard } from '../../../shared/components/EmptyStateCard';
import { IconButton } from '../../../shared/components/IconButton';
import { formatString, STRINGS } from '../../../shared/locales';
import { formatDuration } from '../../../shared/services/analytics';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import {
  type BackupSnapshotItem,
  captureSnapshot,
  deleteSnapshotById,
  loadSnapshots,
  saveSnapshots,
} from '../logic/snapshotBackup';

interface SnapshotHistorySheetProps {
  visible: boolean;
  store: KotoLogStore;
  onNotice: (message: string) => void;
  onClose: () => void;
}

export function SnapshotHistorySheet({
  visible,
  store,
  onNotice,
  onClose,
}: SnapshotHistorySheetProps) {
  const [snapshots, setSnapshots] = useState<BackupSnapshotItem[]>([]);
  const [pendingRestore, setPendingRestore] = useState<BackupSnapshotItem | null>(null);
  const deleteIconColor = store.settings.theme === 'light' ? '#dc2626' : '#f87171';

  useEffect(() => {
    if (visible) {
      setSnapshots(loadSnapshots());
    }
  }, [visible]);

  const handleCreateNow = () => {
    const next = captureSnapshot(store.getPersistedStateSnapshot(), 'manual');
    setSnapshots(next);
    onNotice(STRINGS.profile.snapshots.createdToast);
  };

  const handleDelete = (id: string) => {
    const next = deleteSnapshotById(snapshots, id);
    saveSnapshots(next);
    setSnapshots(next);
  };

  const handleConfirmRestore = () => {
    if (!pendingRestore) return;
    const res = store.importBackupState(pendingRestore.state, 'replace');
    setSnapshots(loadSnapshots());
    setPendingRestore(null);
    onNotice(
      formatString(STRINGS.profile.snapshots.restoredToast, {
        count: res.totalLogs,
      }),
    );
    onClose();
  };

  return (
    <>
      <BottomSheet
        visible={visible}
        title={STRINGS.profile.snapshots.sheetTitle}
        subtitle={STRINGS.profile.snapshots.sheetSubtitle}
        hideCloseButton
        elevated
        scrollable
        onClose={onClose}
        footer={
          <AppButton
            variant="secondary"
            label={STRINGS.common.actions.close}
            onPress={onClose}
          />
        }
      >
        <view className="SnapshotBody">
          <AppButton
            variant="primary"
            size="sm"
            testId="snapshot-create-now-btn"
            label={STRINGS.profile.snapshots.createNowBtn}
            onPress={handleCreateNow}
          />

          {snapshots.length === 0 ? (
            <EmptyStateCard
              variant="dashed"
              title={STRINGS.profile.snapshots.emptyTitle}
              description={STRINGS.profile.snapshots.emptyDesc}
            />
          ) : (
            <view className="SnapshotList">
              {snapshots.map((snap) => (
                <view key={snap.id} className="SnapshotRow">
                  <view className="SnapshotRow__info">
                    <view className="SnapshotRow__top">
                      <text className={`SnapshotBadge SnapshotBadge--${snap.reason}`}>
                        {STRINGS.profile.snapshots.reasons[snap.reason]}
                      </text>
                      <text className="MutedText">
                        {snap.createdAt.slice(0, 16).replace('T', ' ')}
                      </text>
                    </view>
                    <text className="SnapshotRow__meta">
                      {formatString(STRINGS.profile.snapshots.metaSummary, {
                        logs: snap.logCount,
                        duration: formatDuration(snap.totalMinutes),
                        phrases: snap.phraseCount,
                      })}
                    </text>
                  </view>

                  <view className="SnapshotRow__actions">
                    <AppButton
                      variant="secondary"
                      size="sm"
                      label={STRINGS.profile.snapshots.restoreBtn}
                      onPress={() => setPendingRestore(snap)}
                    />
                    <IconButton
                      variant="delete"
                      icon="trash"
                      iconSize={13}
                      iconColor={deleteIconColor}
                      stopPropagation
                      onPress={() => handleDelete(snap.id)}
                    />
                  </view>
                </view>
              ))}
            </view>
          )}
        </view>
      </BottomSheet>

      <ConfirmDialog
        visible={Boolean(pendingRestore)}
        title={STRINGS.profile.snapshots.restoreConfirmTitle}
        description={formatString(STRINGS.profile.snapshots.restoreConfirmDesc, {
          count: pendingRestore?.logCount ?? 0,
        })}
        confirmLabel={STRINGS.profile.snapshots.restoreConfirmBtn}
        cancelLabel={STRINGS.common.actions.cancel}
        onCancel={() => setPendingRestore(null)}
        onConfirm={handleConfirmRestore}
      />
    </>
  );
}
