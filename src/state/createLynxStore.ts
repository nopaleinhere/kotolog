import { useEffect, useRef, useState } from '@lynx-js/react';
import type { StoreApi } from 'zustand/vanilla';

/**
 * Fine-grained ReactLynx selector hook over a `zustand/vanilla` store.
 * Avoids pulling a separate `react` runtime into Rspeedy/Rstest while
 * ensuring components only re-render when their selected slice changes.
 */
export function useStoreSelector<TState, TSlice>(
  store: StoreApi<TState>,
  selector: (state: TState) => TSlice,
  isEqual: (a: TSlice, b: TSlice) => boolean = Object.is,
): TSlice {
  const selectorRef = useRef(selector);
  const isEqualRef = useRef(isEqual);
  selectorRef.current = selector;
  isEqualRef.current = isEqual;

  const [slice, setSlice] = useState<TSlice>(() => selector(store.getState()));
  const sliceRef = useRef<TSlice>(slice);
  sliceRef.current = slice;

  useEffect(() => {
    const sync = () => {
      const next = selectorRef.current(store.getState());
      if (!isEqualRef.current(sliceRef.current, next)) {
        sliceRef.current = next;
        setSlice(next);
      }
    };
    sync();
    return store.subscribe(sync);
  }, [store]);

  return slice;
}
