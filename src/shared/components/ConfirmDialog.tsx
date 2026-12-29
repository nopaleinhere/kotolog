import { useBackDismissable } from '../hooks/useBackNavigation';
import { AppButton } from './AppButton';
import { OVERLAY_SURFACE_GUARD, OVERLAY_TOUCH_GUARD } from './overlayTouchGuard';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  destructive?: boolean;
  showIcon?: boolean;
  iconText?: string;
  testId?: string;
  confirmTestId?: string;
  cancelTestId?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  visible,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  tone = 'danger',
  destructive,
  showIcon = true,
  iconText = '!',
  testId,
  confirmTestId,
  cancelTestId,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useBackDismissable(visible, onCancel);

  if (!visible) return null;

  const resolvedTone = destructive === true ? 'danger' : destructive === false ? 'primary' : tone;

  return (
    <view
      className="ModalBackdrop ModalBackdrop--center ModalBackdrop--catalog ModalBackdrop--enter"
      {...OVERLAY_TOUCH_GUARD}
    >
      <view
        className="CatalogDeleteDialog ConfirmDialog--enter"
        data-testid={testId}
        {...OVERLAY_SURFACE_GUARD}
      >
        {showIcon && (
          <view className="CatalogDeleteDialog__iconWrap">
            <text className="CatalogDeleteDialog__icon">{iconText}</text>
          </view>
        )}
        <text className="CatalogDeleteDialog__title">{title}</text>
        <text className="CatalogDeleteDialog__desc">{description}</text>
        <view className="ButtonRow CatalogDeleteDialog__actions">
          <AppButton
            variant="secondary"
            flex
            testId={cancelTestId}
            label={cancelLabel}
            onPress={onCancel}
          />
          <AppButton
            variant={resolvedTone === 'danger' ? 'danger' : 'primary'}
            flex
            testId={confirmTestId}
            label={confirmLabel}
            onPress={onConfirm}
          />
        </view>
      </view>
    </view>
  );
}
