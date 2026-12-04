import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import FilterButton from '../../components/FilterButton';

describe('FilterButton', () => {
  it('updates its label as the filters open and close', () => {
    const { rerender } = render(<FilterButton showFilters={false} />);

    expect(screen.getByRole('button', { name: 'Show Filters' })).toBeInTheDocument();

    rerender(<FilterButton showFilters />);
    expect(screen.getByRole('button', { name: 'Hide Filters' })).toBeInTheDocument();

    rerender(<FilterButton showFilters={false} />);
    expect(screen.getByRole('button', { name: 'Show Filters' })).toBeInTheDocument();
  });

  it('only calls the click handler when enabled', () => {
    const onClick = jest.fn();
    const { rerender } = render(<FilterButton showFilters onClick={onClick} disabled />);

    const disabledButton = screen.getByRole('button', { name: 'Hide Filters' });
    expect(disabledButton).toBeDisabled();
    fireEvent.click(disabledButton);
    expect(onClick).not.toHaveBeenCalled();

    rerender(<FilterButton showFilters onClick={onClick} />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide Filters' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
