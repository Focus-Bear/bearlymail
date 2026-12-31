import { POSTHOG_NO_CAPTURE_CLASS } from 'constants/analytics-events';

import { downloadBlob } from './downloadBlob';

describe('downloadBlob', () => {
  it('saves under the file name without letting analytics autocapture record it', () => {
    // jsdom has no object URLs.
    Object.assign(window.URL, { createObjectURL: vi.fn(() => 'blob:file'), revokeObjectURL: vi.fn() });
    const clickedLinks: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clickedLinks.push(this);
    });

    downloadBlob(new Blob(['x']), 'Invoice 2026-12.pdf');

    expect(clickedLinks).toHaveLength(1);
    expect(clickedLinks[0].download).toBe('Invoice 2026-12.pdf');
    expect(clickedLinks[0]).toHaveClass(POSTHOG_NO_CAPTURE_CLASS);
  });
});
