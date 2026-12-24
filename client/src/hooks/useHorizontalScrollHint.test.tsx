import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { useHorizontalScrollHint } from 'hooks/useHorizontalScrollHint';

const Row: React.FC = () => {
  const [ref, hint] = useHorizontalScrollHint();
  return (
    <div
      ref={ref}
      data-testid="row"
      data-left={String(hint.canScrollLeft)}
      data-right={String(hint.canScrollRight)}
    />
  );
};

function setScrollMetrics(element: HTMLElement, metrics: { scrollWidth: number; clientWidth: number; scrollLeft: number }) {
  Object.defineProperty(element, 'scrollWidth', { configurable: true, value: metrics.scrollWidth });
  Object.defineProperty(element, 'clientWidth', { configurable: true, value: metrics.clientWidth });
  Object.defineProperty(element, 'scrollLeft', { configurable: true, writable: true, value: metrics.scrollLeft });
}

describe('useHorizontalScrollHint', () => {
  it('reports no hidden content when everything fits', () => {
    render(<Row />);
    const row = screen.getByTestId('row');
    setScrollMetrics(row, { scrollWidth: 300, clientWidth: 300, scrollLeft: 0 });
    fireEvent.scroll(row);

    expect(row).toHaveAttribute('data-left', 'false');
    expect(row).toHaveAttribute('data-right', 'false');
  });

  it('follows the scroll position from the start, through the middle, to the end', () => {
    render(<Row />);
    const row = screen.getByTestId('row');

    setScrollMetrics(row, { scrollWidth: 750, clientWidth: 300, scrollLeft: 0 });
    fireEvent.scroll(row);
    expect(row).toHaveAttribute('data-left', 'false');
    expect(row).toHaveAttribute('data-right', 'true');

    setScrollMetrics(row, { scrollWidth: 750, clientWidth: 300, scrollLeft: 200 });
    fireEvent.scroll(row);
    expect(row).toHaveAttribute('data-left', 'true');
    expect(row).toHaveAttribute('data-right', 'true');

    setScrollMetrics(row, { scrollWidth: 750, clientWidth: 300, scrollLeft: 450 });
    fireEvent.scroll(row);
    expect(row).toHaveAttribute('data-left', 'true');
    expect(row).toHaveAttribute('data-right', 'false');
  });
});
