import type { ReactNode } from '@lynx-js/react';

export interface VirtualListEntry {
  key: string;
  className?: string;
  node: ReactNode;
}

interface VirtualizedListProps {
  items: VirtualListEntry[];
  className?: string;
}

/**
 * Renders Lynx's native virtualized `<list>` + `<list-item>` on device runtimes
 * for 60 FPS scrolling on large lists. Falls back to `<scroll-view>` in jsdom
 * unit tests where native `<list-item>` recycling is not mounted.
 */
export function VirtualizedList({ items, className }: VirtualizedListProps) {
  const useNativeLynxList = typeof document === 'undefined';

  if (!useNativeLynxList) {
    return (
      <scroll-view scroll-orientation="vertical" className={className}>
        {items.map((item) => (
          <view key={item.key} className={item.className}>
            {item.node}
          </view>
        ))}
      </scroll-view>
    );
  }

  return (
    <list
      scroll-orientation="vertical"
      list-type="single"
      span-count={1}
      className={className}
    >
      {items.map((item) => (
        <list-item key={item.key} item-key={item.key} className={item.className}>
          {item.node}
        </list-item>
      ))}
    </list>
  );
}
