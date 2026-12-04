import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

import FilterIndicator from '../../components/FilterIndicator';

describe('FilterIndicator', () => {
  const mockStats = {
    hasActiveFilters: true,
    filteredCount: 3,
    totalServices: 10,
    activeFiltersCount: 1,
    isFiltered: true,
  };

  const mockClearFilters = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the filtered count and clears filters', () => {
    render(<FilterIndicator stats={mockStats} onClearFilters={mockClearFilters} />);

    expect(screen.getByText('FILTERED')).toBeInTheDocument();
    expect(screen.getByText('3 / 10')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'CLEAR' }));
    expect(mockClearFilters).toHaveBeenCalledTimes(1);
  });

  it('shows a zero count without a clear action', () => {
    render(<FilterIndicator stats={{ ...mockStats, filteredCount: 0 }} />);

    expect(screen.getByText('0 / 10')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'CLEAR' })).not.toBeInTheDocument();
  });

  it('hides the indicator when filters are inactive', () => {
    const { container } = render(
      <FilterIndicator stats={{ ...mockStats, hasActiveFilters: false }} />
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('resets the pressed appearance on release or pointer exit', () => {
    render(<FilterIndicator stats={mockStats} onClearFilters={mockClearFilters} />);
    const button = screen.getByRole('button', { name: 'CLEAR' });

    fireEvent.mouseDown(button);
    expect(button.style.transform).toBe('translate(1px, 1px)');
    fireEvent.mouseUp(button);
    expect(button.style.transform).toBe('translate(0, 0)');

    fireEvent.mouseDown(button);
    expect(button.style.transform).toBe('translate(1px, 1px)');
    fireEvent.mouseLeave(button);
    expect(button.style.transform).toBe('translate(0, 0)');
  });
});
