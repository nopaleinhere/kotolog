import { type ReactNode, useEffect, useRef, useState } from '@lynx-js/react';

const PAGE_EXIT_MS = 210;

interface PageTransitionLayerProps {
  visible: boolean;
  zIndex?: number;
  children: ReactNode;
}

export function PageTransitionLayer({
  visible,
  zIndex = 20,
  children,
}: PageTransitionLayerProps) {
  const [mounted, setMounted] = useState(visible);
  const [closing, setClosing] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (visible) {
      setClosing(false);
      setMounted(true);
    } else if (mounted) {
      setClosing(true);
      timerRef.current = setTimeout(() => {
        setMounted(false);
        setClosing(false);
        timerRef.current = null;
      }, PAGE_EXIT_MS);
    }

    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [visible, mounted]);

  if (!mounted) {
    return null;
  }

  return (
    <view
      className={closing ? 'PageLayer PageLayer--exit' : 'PageLayer PageLayer--enter'}
      style={{ zIndex }}
    >
      {children}
    </view>
  );
}
