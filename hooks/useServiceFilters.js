import { useState, useMemo, useCallback, useEffect } from 'react';

const storageKey = 'nodeporter:service-filters';
const defaultFilters = { namespaces: [], types: [], searchText: '' };

function readFilters() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey));
    return {
      namespaces: Array.isArray(saved?.namespaces)
        ? saved.namespaces.filter((value) => typeof value === 'string')
        : defaultFilters.namespaces,
      types: Array.isArray(saved?.types)
        ? saved.types.filter((value) => typeof value === 'string')
        : defaultFilters.types,
      searchText: typeof saved?.searchText === 'string' ? saved.searchText : '',
    };
  } catch {
    return defaultFilters;
  }
}

/**
 * Generic filtering hook for Kubernetes services
 * Supports namespace, service type, and text search filtering
 */
export const useServiceFilters = (services = []) => {
  const [storedFilters, setFilters] = useState(null);
  const filters = storedFilters ?? defaultFilters;

  useEffect(() => {
    const saved = readFilters();
    // Load browser-only state after hydration so the first render matches the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFilters((current) => current ?? saved);
  }, []);

  useEffect(() => {
    if (storedFilters === null) {
      return;
    }

    try {
      window.localStorage.setItem(storageKey, JSON.stringify(storedFilters));
    } catch {
      // Filters still work in memory when browser storage is unavailable.
    }
  }, [storedFilters]);

  /**
   * Apply filters to services array
   * All filters are combined with AND logic
   */
  const filteredServices = useMemo(() => {
    if (!Array.isArray(services)) {
      return [];
    }

    return services.filter((service) => {
      // Namespace filter
      if (filters.namespaces.length > 0) {
        const serviceNamespace = service.metadata?.namespace;
        if (!serviceNamespace || !filters.namespaces.includes(serviceNamespace)) {
          return false;
        }
      }

      // Service type filter
      if (filters.types.length > 0) {
        const serviceType = service.spec?.type;
        if (!serviceType || !filters.types.includes(serviceType)) {
          return false;
        }
      }

      // Text search filter (case-insensitive)
      if (filters.searchText && filters.searchText.trim()) {
        const searchTerm = filters.searchText.toLowerCase().trim();
        const serviceName = service.metadata?.name?.toLowerCase() || '';
        const appLabel = service.metadata?.labels?.['app.kubernetes.io/name']?.toLowerCase() || '';

        if (!serviceName.includes(searchTerm) && !appLabel.includes(searchTerm)) {
          return false;
        }
      }

      return true;
    });
  }, [services, filters]);

  /**
   * Get available namespaces from services
   */
  const availableNamespaces = useMemo(() => {
    if (!Array.isArray(services)) {
      return [];
    }
    const namespaces = new Set();
    services.forEach((service) => {
      if (service.metadata?.namespace) {
        namespaces.add(service.metadata.namespace);
      }
    });
    return Array.from(namespaces).sort();
  }, [services]);

  /**
   * Get available service types from services
   */
  const availableTypes = useMemo(() => {
    if (!Array.isArray(services)) {
      return [];
    }
    const types = new Set();
    services.forEach((service) => {
      if (service.spec?.type) {
        types.add(service.spec.type);
      }
    });
    return Array.from(types).sort();
  }, [services]);

  /**
   * Update a specific filter
   */
  const setFilter = useCallback((filterType, value) => {
    setFilters((prev) => ({
      ...(prev ?? defaultFilters),
      [filterType]: value,
    }));
  }, []);

  /**
   * Set multiple filters at once
   */
  const updateFilters = useCallback((newFilters) => {
    setFilters(newFilters);
  }, []);

  /**
   * Clear all filters
   */
  const clearFilters = useCallback(() => {
    setFilters(defaultFilters);
  }, []);

  /**
   * Clear a specific filter
   */
  const clearFilter = useCallback((filterType) => {
    setFilters((prev) => ({
      ...(prev ?? defaultFilters),
      [filterType]: filterType === 'searchText' ? '' : [],
    }));
  }, []);

  /**
   * Get filter statistics
   */
  const getFilterStats = useCallback(() => {
    const totalServices = Array.isArray(services) ? services.length : 0;
    const filteredCount = filteredServices.length;
    const activeFiltersCount = [
      filters.namespaces.length > 0,
      filters.types.length > 0,
      filters.searchText && filters.searchText.trim().length > 0,
    ].filter(Boolean).length;

    return {
      totalServices,
      filteredCount,
      activeFiltersCount,
      hasActiveFilters: activeFiltersCount > 0,
      isFiltered: filteredCount < totalServices,
    };
  }, [services, filteredServices.length, filters]);

  /**
   * Check if a service matches current filters
   */
  const serviceMatchesFilters = useCallback(
    (service) => {
      return filteredServices.includes(service);
    },
    [filteredServices]
  );

  return {
    // Data
    filteredServices,
    availableNamespaces,
    availableTypes,

    // Filter state
    filters,

    // Filter actions
    setFilter,
    updateFilters,
    clearFilters,
    clearFilter,

    // Utilities
    getFilterStats,
    serviceMatchesFilters,
  };
};
