export interface ToastBannerPayload {
  text: string;
  tone: 'success' | 'error';
}

export interface ToastBannerProps {
  toast: ToastBannerPayload | null;
  testId?: string;
}

export function ToastBanner({ toast, testId }: ToastBannerProps) {
  if (!toast) return null;

  return (
    <view
      data-testid={testId}
      className={
        toast.tone === 'error' ? 'AppToast AppToast--danger' : 'AppToast AppToast--success'
      }
    >
      <text className="AppToast__text">{toast.text}</text>
    </view>
  );
}
