import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Landing from './Landing';

// The mocked t() echoes the key: only the section ids matter here.
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  Trans: ({ i18nKey }: { i18nKey: string }) => i18nKey,
}));

vi.mock('utils/posthog', () => ({
  captureEvent: vi.fn(),
}));

const renderLanding = () =>
  render(
    <MemoryRouter>
      <Landing />
    </MemoryRouter>
  );

describe('Landing', () => {
  // jsdom has no layout, so it does not implement scrollIntoView.
  const scrollIntoView = vi.fn();

  beforeEach(() => {
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  afterEach(() => {
    window.location.hash = '';
  });

  // The header of every blog page links to these two sections.
  it.each(['how', 'pricing'])('scrolls to the #%s section named in the URL', sectionId => {
    window.location.hash = `#${sectionId}`;

    const { container } = renderLanding();

    const section = container.querySelector(`section#${sectionId}`);
    expect(section).not.toBeNull();
    expect(scrollIntoView.mock.contexts).toEqual([section]);
  });

  it.each(['', '#no-such-section'])('stays at the top when the URL hash is "%s"', hash => {
    window.location.hash = hash;

    renderLanding();

    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
