const noop = () => {};

/**
 * Blocks all tap, touch, drag, and long-press events on modal/sheet backdrops
 * so outside touches neither dismiss the overlay nor leak through to elements behind it.
 */
export const OVERLAY_TOUCH_GUARD = {
  catchtap: noop,
  catchtouchstart: noop,
  catchtouchmove: noop,
  catchtouchend: noop,
  catchlongpress: noop,
} as const;

export const OVERLAY_SURFACE_GUARD = {
  catchtap: noop,
  catchlongpress: noop,
} as const;
