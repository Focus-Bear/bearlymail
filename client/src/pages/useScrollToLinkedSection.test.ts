import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useScrollToLinkedSection } from './useScrollToLinkedSection';

const SECTION_ID = 'pricing';

const addSection = (id: string): HTMLElement => {
  const section = document.createElement('section');
  section.id = id;
  document.body.appendChild(section);
  return section;
};

describe('useScrollToLinkedSection', () => {
  const scrollIntoView = vi.fn();

  beforeEach(() => {
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  afterEach(() => {
    window.location.hash = '';
    document.body.innerHTML = '';
  });

  it('scrolls to the section named in the URL once the page has rendered', () => {
    const section = addSection(SECTION_ID);
    window.location.hash = `#${SECTION_ID}`;

    renderHook(() => useScrollToLinkedSection());

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.contexts[0]).toBe(section);
  });

  it('stays at the top when the URL names no section', () => {
    addSection(SECTION_ID);

    renderHook(() => useScrollToLinkedSection());

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('ignores a section that is not on the page', () => {
    addSection(SECTION_ID);
    window.location.hash = '#no-such-section';

    renderHook(() => useScrollToLinkedSection());

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('does not pull the visitor back when the page renders again', () => {
    addSection(SECTION_ID);
    window.location.hash = `#${SECTION_ID}`;

    const { rerender } = renderHook(() => useScrollToLinkedSection());
    rerender();

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });
});
