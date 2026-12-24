import { useCallback, useEffect, useState } from 'react';

export interface HorizontalScrollHint {
  canScrollLeft: boolean;
  canScrollRight: boolean;
}

const NO_HINT: HorizontalScrollHint = { canScrollLeft: false, canScrollRight: false };
/** Sub-pixel rounding leaves scrollLeft a pixel short of the end on some zoom levels. */
const EDGE_TOLERANCE_PX = 1;

function readHint(element: HTMLElement): HorizontalScrollHint {
  const maxScroll = element.scrollWidth - element.clientWidth;
  return {
    canScrollLeft: element.scrollLeft > EDGE_TOLERANCE_PX,
    canScrollRight: maxScroll - element.scrollLeft > EDGE_TOLERANCE_PX,
  };
}

/**
 * Reports whether a sideways-scrolling row has hidden content on either side, so the
 * row can fade that edge and show there is more to swipe to. Returns a callback ref
 * (so it also works for a row that mounts later) and updates on scroll and whenever
 * the row or the window changes size.
 */
export function useHorizontalScrollHint(): [(element: HTMLElement | null) => void, HorizontalScrollHint] {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [hint, setHint] = useState<HorizontalScrollHint>(NO_HINT);

  const update = useCallback(() => {
    if (!element) {
      return;
    }
    const next = readHint(element);
    setHint(previous =>
      previous.canScrollLeft === next.canScrollLeft && previous.canScrollRight === next.canScrollRight ? previous : next
    );
  }, [element]);

  useEffect(() => {
    if (!element) {
      return undefined;
    }
    update();
    element.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(element);
    return () => {
      element.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      observer?.disconnect();
    };
  }, [element, update]);

  return [setElement, hint];
}
