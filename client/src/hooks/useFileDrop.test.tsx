import type { DragEvent } from 'react';
import { act, renderHook } from '@testing-library/react';

import { useFileDrop } from './useFileDrop';

const BYTES_LIMIT = 10;

const makeFile = (name: string, size: number) => new File([new Uint8Array(size)], name);

const makeDragEvent = (types: string[], files: File[] = []) =>
  ({ preventDefault: vi.fn(), stopPropagation: vi.fn(), dataTransfer: { types, files } }) as unknown as DragEvent;

describe('useFileDrop', () => {
  it('adds dropped files and clears the highlight', () => {
    const onFilesDropped = vi.fn();
    const { result } = renderHook(() => useFileDrop({ onFilesDropped }));
    const files = [makeFile('a.txt', 1), makeFile('b.txt', 2)];

    act(() => result.current.dropZoneProps.onDragEnter(makeDragEvent(['Files'])));
    expect(result.current.isDragging).toBe(true);

    const dropEvent = makeDragEvent(['Files'], files);
    act(() => result.current.dropZoneProps.onDrop(dropEvent));
    expect(dropEvent.preventDefault).toHaveBeenCalled();
    expect(onFilesDropped).toHaveBeenCalledWith(files);
    expect(result.current.isDragging).toBe(false);
  });

  it('prevents default on dragover for files so the browser does not open them', () => {
    const { result } = renderHook(() => useFileDrop({ onFilesDropped: vi.fn() }));
    const event = makeDragEvent(['Files']);
    act(() => result.current.dropZoneProps.onDragOver(event));
    expect(event.preventDefault).toHaveBeenCalled();
  });

  it('ignores drags that are not files', () => {
    const onFilesDropped = vi.fn();
    const { result } = renderHook(() => useFileDrop({ onFilesDropped }));
    const event = makeDragEvent(['text/plain']);

    act(() => result.current.dropZoneProps.onDragEnter(event));
    act(() => result.current.dropZoneProps.onDrop(event));

    expect(result.current.isDragging).toBe(false);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(onFilesDropped).not.toHaveBeenCalled();
  });

  it('keeps the highlight until the drag has left every nested element', () => {
    const { result } = renderHook(() => useFileDrop({ onFilesDropped: vi.fn() }));
    act(() => result.current.dropZoneProps.onDragEnter(makeDragEvent(['Files'])));
    act(() => result.current.dropZoneProps.onDragEnter(makeDragEvent(['Files'])));
    act(() => result.current.dropZoneProps.onDragLeave(makeDragEvent(['Files'])));
    expect(result.current.isDragging).toBe(true);
    act(() => result.current.dropZoneProps.onDragLeave(makeDragEvent(['Files'])));
    expect(result.current.isDragging).toBe(false);
  });

  it('skips files over the size limit and reports them', () => {
    const onFilesDropped = vi.fn();
    const onFilesRejected = vi.fn();
    const { result } = renderHook(() => useFileDrop({ onFilesDropped, onFilesRejected, maxFileBytes: BYTES_LIMIT }));
    const small = makeFile('small.txt', BYTES_LIMIT);
    const big = makeFile('big.txt', BYTES_LIMIT + 1);

    act(() => result.current.dropZoneProps.onDrop(makeDragEvent(['Files'], [small, big])));

    expect(onFilesDropped).toHaveBeenCalledWith([small]);
    expect(onFilesRejected).toHaveBeenCalledWith([big]);
  });
});
