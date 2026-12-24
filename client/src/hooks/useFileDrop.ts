import { DragEvent, useCallback, useRef, useState } from 'react';

const FILES_DRAG_TYPE = 'Files';

interface UseFileDropOptions {
  onFilesDropped: (files: File[]) => void;
  /** Files larger than this are skipped and reported through onFilesRejected. */
  maxFileBytes?: number;
  onFilesRejected?: (files: File[]) => void;
}

/** True only for drags that carry files, so dragging selected text or links over the composer is ignored. */
const isFileDrag = (event: DragEvent): boolean => Array.from(event.dataTransfer?.types ?? []).includes(FILES_DRAG_TYPE);

const swallow = (event: DragEvent) => {
  event.preventDefault();
  event.stopPropagation();
};

/**
 * Drop-zone handlers shared by the reply and compose views. dragover must be
 * prevented, otherwise the browser navigates to the dropped file.
 */
export const useFileDrop = ({ onFilesDropped, maxFileBytes, onFilesRejected }: UseFileDropOptions) => {
  const [isDragging, setIsDragging] = useState(false);
  const dragDepthRef = useRef(0);

  const handleDragEnter = useCallback((event: DragEvent) => {
    if (!isFileDrag(event)) {
      return;
    }
    swallow(event);
    dragDepthRef.current++;
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((event: DragEvent) => {
    if (!isFileDrag(event)) {
      return;
    }
    swallow(event);
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  }, []);

  const handleDragOver = useCallback((event: DragEvent) => {
    if (isFileDrag(event)) {
      swallow(event);
    }
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent) => {
      if (!isFileDrag(event)) {
        return;
      }
      swallow(event);
      dragDepthRef.current = 0;
      setIsDragging(false);
      const dropped = Array.from(event.dataTransfer.files);
      const accepted = maxFileBytes === undefined ? dropped : dropped.filter(file => file.size <= maxFileBytes);
      const rejected = dropped.filter(file => !accepted.includes(file));
      if (rejected.length > 0) {
        onFilesRejected?.(rejected);
      }
      if (accepted.length > 0) {
        onFilesDropped(accepted);
      }
    },
    [onFilesDropped, maxFileBytes, onFilesRejected]
  );

  return {
    isDragging,
    dropZoneProps: {
      onDragEnter: handleDragEnter,
      onDragLeave: handleDragLeave,
      onDragOver: handleDragOver,
      onDrop: handleDrop,
    },
  };
};
