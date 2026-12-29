import type { ReactNode } from '@lynx-js/react';

import { useBackDismissable } from '../hooks/useAndroidBackHandler';
import { OVERLAY_SURFACE_GUARD, OVERLAY_TOUCH_GUARD } from './overlayTouchGuard';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  headerAccentColor?: string;
  headerRight?: ReactNode;
  testId?: string;
  closeTestId?: string;
  hideCloseButton?: boolean;
  elevated?: boolean;
  hidden?: boolean;
  scrollable?: boolean;
  footer?: ReactNode;
  children: ReactNode;
}

export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  headerAccentColor,
  headerRight,
  testId,
  closeTestId,
  hideCloseButton = false,
  elevated = false,
  hidden = false,
  scrollable = false,
  footer,
  children,
}: BottomSheetProps) {
  useBackDismissable(visible && !hidden, onClose);

  if (!visible) return null;

  const backdropClasses = [
    'ModalBackdrop',
    'ModalBackdrop--sheet',
    elevated ? 'ModalBackdrop--catalog' : '',
    hidden ? 'ModalBackdrop--hidden' : 'ModalBackdrop--enter',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <view className={backdropClasses} {...OVERLAY_TOUCH_GUARD}>
      <view
        className="BottomSheetDismissArea"
        {...OVERLAY_TOUCH_GUARD}
      />
      <view
        className="AppBottomSheet ModalSheet--enter"
        data-testid={testId}
        {...OVERLAY_SURFACE_GUARD}
      >

        {(title || headerRight) && (
          <view className="AppBottomSheet__header">
            <view className="AppBottomSheet__headerLeft">
              {headerAccentColor && (
                <view
                  className="AppBottomSheet__dot"
                  style={{ backgroundColor: headerAccentColor }}
                />
              )}
              <view className="AppBottomSheet__titles">
                {title && <text className="SectionTitle">{title}</text>}
                {subtitle && <text className="MutedText">{subtitle}</text>}
              </view>
            </view>
            {headerRight ?? (!hideCloseButton && (
              <view
                className="FilterCloseIconBtn"
                data-testid={closeTestId}
                bindtap={onClose}
              >
                <text className="FilterCloseIconBtn__text">✕</text>
              </view>
            ))}
          </view>
        )}

        {scrollable ? (
          <scroll-view
            scroll-orientation="vertical"
            enable-scroll={true}
            className="AppBottomSheet__scroll"
          >
            <view className="AppBottomSheet__body">{children}</view>
          </scroll-view>
        ) : (
          <view className="AppBottomSheet__body">{children}</view>
        )}

        {footer && <view className="AppBottomSheet__footer">{footer}</view>}
      </view>
    </view>
  );
}
