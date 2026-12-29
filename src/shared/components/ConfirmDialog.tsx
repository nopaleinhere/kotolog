import { useBackDismissable } from '../hooks/useBackNavigation';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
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

  return (
    <view
      className="ModalBackdrop ModalBackdrop--center ModalBackdrop--catalog ModalBackdrop--enter"
      bindtap={onCancel}
    >
      <view
        className="CatalogDeleteDialog ConfirmDialog--enter"
        data-testid={testId}
        catchtap={() => {}}
      >
        {showIcon && (
          <view className="CatalogDeleteDialog__iconWrap">
            <text className="CatalogDeleteDialog__icon">{iconText}</text>
          </view>
        )}
        <text className="CatalogDeleteDialog__title">{title}</text>
        <text className="CatalogDeleteDialog__desc">{description}</text>
        <view className="ButtonRow CatalogDeleteDialog__actions">
          <view
            data-testid={cancelTestId}
            className="SecondaryButton ButtonFlex"
            bindtap={onCancel}
          >
            <text className="SecondaryButton__text">{cancelLabel}</text>
          </view>
          <view
            data-testid={confirmTestId}
            className={tone === 'danger' ? 'DangerButton ButtonFlex' : 'PrimaryButton ButtonFlex'}
            bindtap={onConfirm}
          >
            <text className={tone === 'danger' ? 'DangerButton__text' : 'PrimaryButton__text'}>
              {confirmLabel}
            </text>
          </view>
        </view>
      </view>
    </view>
  );
}
