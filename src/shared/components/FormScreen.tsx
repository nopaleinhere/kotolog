import type { ReactNode } from '@lynx-js/react';

import { useAppStore } from '../../state/appStore';
import { useBackDismissable } from '../hooks/useAndroidBackHandler';
import { IconButton } from './IconButton';
import { OVERLAY_TOUCH_GUARD } from './overlayTouchGuard';

export interface FormScreenProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerAccentColor?: string;
  headerRight?: ReactNode;
  testId?: string;
  backTestId?: string;
  elevated?: boolean;
  hidden?: boolean;
  disableBack?: boolean;
  scrollable?: boolean;
  footer?: ReactNode;
  children: ReactNode;
}

export function FormScreen({
  visible,
  onClose,
  title,
  subtitle,
  headerAccentColor,
  headerRight,
  testId,
  backTestId,
  elevated = false,
  hidden = false,
  disableBack = false,
  scrollable = true,
  footer,
  children,
}: FormScreenProps) {
  const theme = useAppStore((s) => s.settings.theme);
  useBackDismissable(visible && !hidden && !disableBack, onClose);

  if (!visible) return null;

  const backIconColor = theme === 'light' ? '#0f172a' : '#f8fafc';
  const overlayClasses = [
    'FormScreenOverlay',
    elevated ? 'FormScreenOverlay--elevated' : '',
    hidden ? 'FormScreenOverlay--hidden' : 'FormScreenOverlay--enter',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <view className={overlayClasses} data-testid={testId} {...OVERLAY_TOUCH_GUARD}>
      <view className="FormScreen__header">
        <IconButton
          variant="header"
          icon="back"
          iconSize={22}
          iconColor={backIconColor}
          testId={backTestId}
          onPress={onClose}
        />
        <view className="FormScreen__headerCenter">
          {headerAccentColor && (
            <view
              className="AppBottomSheet__dot"
              style={{ backgroundColor: headerAccentColor }}
            />
          )}
          <text className="FormScreen__title">{title}</text>
        </view>
        {headerRight ?? <view className="SubHeader__spacer" />}
      </view>

      {scrollable ? (
        <scroll-view
          scroll-orientation="vertical"
          enable-scroll={true}
          className="FormScreen__scroll"
        >
          <view className="FormScreen__body">
            {subtitle && (
              <view className="FormScreen__intro">
                <text className="FormScreen__subtitle">{subtitle}</text>
              </view>
            )}
            {children}
          </view>
        </scroll-view>
      ) : (
        <view className="FormScreen__body FormScreen__body--static">
          {subtitle && (
            <view className="FormScreen__intro">
              <text className="FormScreen__subtitle">{subtitle}</text>
            </view>
          )}
          {children}
        </view>
      )}

      {footer && <view className="FormScreen__footer">{footer}</view>}
    </view>
  );
}
