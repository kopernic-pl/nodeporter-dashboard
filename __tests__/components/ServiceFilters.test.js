import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import ServiceFilters from '../../components/ServiceFilters';

function renderFilters(overrides = {}) {
  const props = {
    availableNamespaces: ['default', 'monitoring'],
    availableTypes: ['ClusterIP', 'NodePort'],
    filters: {},
    setFilter: jest.fn(),
    clearFilters: jest.fn(),
    getFilterStats: () => ({ hasActiveFilters: false }),
    ...overrides,
  };

  return { ...render(<ServiceFilters {...props} />), ...props };
}

describe('ServiceFilters', () => {
  it('renders nothing when neither filter has options', () => {
    const { container } = renderFilters({ availableNamespaces: [], availableTypes: [] });

    expect(container).toBeEmptyDOMElement();
  });

  it('shows only namespace options when no service types are available', () => {
    renderFilters({ availableTypes: [] });

    expect(screen.getByRole('checkbox', { name: 'default' })).not.toBeChecked();
    expect(screen.queryByText('SERVICE TYPES:')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'CLEAR ALL' })).not.toBeInTheDocument();
    expect(screen.queryByText(/\/.*SERVICES/)).not.toBeInTheDocument();
  });

  it('shows only service type options when no namespaces are available', () => {
    renderFilters({ availableNamespaces: [] });

    expect(screen.getByRole('checkbox', { name: 'ClusterIP' })).not.toBeChecked();
    expect(screen.queryByText('NAMESPACES:')).not.toBeInTheDocument();
  });

  it('adds the first selection when a filter has no stored values', () => {
    const { setFilter } = renderFilters();

    fireEvent.click(screen.getByRole('checkbox', { name: 'default' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'ClusterIP' }));

    expect(setFilter.mock.calls).toEqual([
      ['namespaces', ['default']],
      ['types', ['ClusterIP']],
    ]);
  });

  it.each([
    ['namespaces', 'default', 'monitoring'],
    ['types', 'ClusterIP', 'NodePort'],
  ])('adds and removes %s selections', (filterName, selected, unselected) => {
    const { setFilter } = renderFilters({ filters: { [filterName]: [selected] } });
    const selectedCheckbox = screen.getByRole('checkbox', { name: selected });
    const unselectedCheckbox = screen.getByRole('checkbox', { name: unselected });

    expect(selectedCheckbox).toBeChecked();
    expect(unselectedCheckbox).not.toBeChecked();

    fireEvent.click(unselectedCheckbox);
    fireEvent.click(selectedCheckbox);

    expect(setFilter.mock.calls).toEqual([
      [filterName, [selected, unselected]],
      [filterName, []],
    ]);
  });

  it('shows the service count and clears active filters', () => {
    const { clearFilters } = renderFilters({
      filters: { namespaces: ['default'] },
      getFilterStats: () => ({ hasActiveFilters: true, filteredCount: 2, totalServices: 5 }),
    });

    expect(screen.getByText('2 / 5 SERVICES')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'CLEAR ALL' }));
    expect(clearFilters).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['namespaces', 'default', 'monitoring'],
    ['types', 'ClusterIP', 'NodePort'],
  ])('keeps the other %s selection when one is removed', (filterName, kept, removed) => {
    const { setFilter } = renderFilters({ filters: { [filterName]: [kept, removed] } });

    fireEvent.click(screen.getByRole('checkbox', { name: removed }));

    expect(setFilter.mock.calls).toEqual([[filterName, [kept]]]);
  });
});
