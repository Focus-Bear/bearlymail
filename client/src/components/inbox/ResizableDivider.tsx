import React, { useRef } from 'react';
import { theme } from 'theme/theme';
import { nextSplitPositionForKey, pointerToSplitPosition } from 'utils/splitPosition';

import { SPLIT_DIVIDER_ID, SPLIT_POSITION_MAX, SPLIT_POSITION_MIN } from 'constants/splitView';

const DIVIDER_WIDTH_PX = 4;
// The visible line is thin; this invisible strip on each side makes it easy to grab.
const GRAB_AREA_EXTRA_PX = 4;

interface ResizableDividerProps {
  onResize: (newPosition: number) => void;
  onResizeStart: () => void;
  onResizeEnd: () => void;
  position: number; // Percentage (0-100)
  containerRef?: React.RefObject<HTMLDivElement | null>;
}

export const ResizableDivider: React.FC<ResizableDividerProps> = ({
  onResize,
  onResizeStart,
  onResizeEnd,
  position,
  containerRef,
}) => {
  const isDraggingRef = useRef(false);
  const [isHighlighted, setIsHighlighted] = React.useState(false);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    // Capture keeps move/up events coming to the handle even over the iframe-like email body.
    event.currentTarget.setPointerCapture(event.pointerId);
    isDraggingRef.current = true;
    setIsHighlighted(true);
    onResizeStart();
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const container = containerRef?.current;
    if (!isDraggingRef.current || !container) {
      return;
    }
    onResize(pointerToSplitPosition(event.clientX, container.getBoundingClientRect()));
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) {
      return;
    }
    isDraggingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setIsHighlighted(false);
    onResizeEnd();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const next = nextSplitPositionForKey(event.key, position, event.shiftKey);
    if (next === null) {
      return;
    }
    event.preventDefault();
    onResize(next);
  };

  return (
    <div
      id={SPLIT_DIVIDER_ID}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={handleKeyDown}
      onPointerEnter={() => setIsHighlighted(true)}
      onPointerLeave={() => setIsHighlighted(isDraggingRef.current)}
      onFocus={() => setIsHighlighted(true)}
      onBlur={() => setIsHighlighted(false)}
      tabIndex={0}
      style={{
        width: `${DIVIDER_WIDTH_PX}px`,
        backgroundColor: isHighlighted ? theme.colors.primary.main : theme.colors.border.light,
        cursor: 'col-resize',
        position: 'relative',
        flexShrink: 0,
        transition: 'background-color 0.2s ease',
        zIndex: 10,
        // Stops the browser claiming the gesture for scrolling/selection so pointermove keeps firing.
        touchAction: 'none',
        userSelect: 'none',
        outline: 'none',
      }}
      role="separator"
      aria-label="Resizable divider"
      aria-orientation="vertical"
      aria-valuenow={Math.round(position)}
      aria-valuemin={SPLIT_POSITION_MIN}
      aria-valuemax={SPLIT_POSITION_MAX}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: -GRAB_AREA_EXTRA_PX,
          right: -GRAB_AREA_EXTRA_PX,
        }}
      />
    </div>
  );
};
