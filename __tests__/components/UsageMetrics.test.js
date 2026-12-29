import React from 'react';
import { act, render, screen } from '@testing-library/react';
import UsageMetrics from '../../components/UsageMetrics';

describe('UsageMetrics', () => {
  const originalEventSource = global.EventSource;
  let connections;

  beforeEach(() => {
    jest.useFakeTimers();
    connections = [];
    global.EventSource = jest.fn(function () {
      this.close = jest.fn();
      connections.push(this);
    });
  });

  afterEach(() => {
    global.EventSource = originalEventSource;
    jest.useRealTimers();
  });

  it('keeps the last valid reading through a disconnect and resumes on a fresh sample', () => {
    const { unmount } = render(<UsageMetrics demo />);
    const [first] = connections;
    expect(EventSource).toHaveBeenCalledWith('/api/metrics');
    expect(screen.getByRole('status')).toHaveTextContent('Connecting');

    act(() => first.onmessage({ data: '{' }));
    expect(screen.getByRole('status')).toHaveTextContent('Connecting');

    act(() => first.onmessage({ data: '{"cpuCores":1.5,"memoryMiB":256,"sampledAt":0}' }));
    expect(screen.getByText(/1\.50 CPU cores, 256 MiB memory/)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Live');

    act(() => first.onerror());
    expect(first.close).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/1\.50 CPU cores, 256 MiB memory/)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Showing last reading while reconnecting');
    act(() => jest.advanceTimersByTime(1000));

    const second = connections[1];
    act(() => second.onmessage({ data: '{"cpuCores":2.25,"memoryMiB":512,"sampledAt":5000}' }));
    expect(screen.getByText(/2\.25 CPU cores, 512 MiB memory/)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Live');

    unmount();
    expect(second.close).toHaveBeenCalledTimes(1);
    act(() => jest.advanceTimersByTime(60000));
    expect(connections).toHaveLength(2);
  });

  it('retries a silent connection and backs off after repeated failures', () => {
    const { unmount } = render(<UsageMetrics demo />);
    act(() => jest.advanceTimersByTime(15000));
    expect(connections[0].close).toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Reconnecting');

    act(() => jest.advanceTimersByTime(1000));
    act(() => connections[1].onerror());
    act(() => jest.advanceTimersByTime(1000));
    expect(connections).toHaveLength(2);
    act(() => jest.advanceTimersByTime(1000));
    expect(connections).toHaveLength(3);

    act(() => connections[2].onerror());
    unmount();
    act(() => jest.advanceTimersByTime(60000));
    expect(connections).toHaveLength(3);
  });

  it('shows provider outages without reconnecting and updates when metrics recover', () => {
    render(<UsageMetrics />);
    const [source] = connections;
    const unavailable = { data: '{"status":"unavailable"}' };
    const sample = { data: '{"cpuCores":2,"memoryMiB":512,"sampledAt":5000,"nodeCount":2}' };

    act(() => source.onmessage(unavailable));
    expect(screen.getByRole('status')).toHaveTextContent('Metrics unavailable');
    act(() => source.onmessage(sample));
    expect(screen.getByText(/across 2 reporting nodes/)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Live');

    act(() => source.onmessage(unavailable));
    expect(screen.getByRole('status')).toHaveTextContent('Showing last reading');
    expect(screen.getByText(/2\.00 CPU cores/)).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(25000));
    expect(source.close).not.toHaveBeenCalled();
    expect(connections).toHaveLength(1);
    act(() => source.onmessage(sample));
    expect(screen.getByRole('status')).toHaveTextContent('Live');
  });

  it('ignores invalid readings without replacing the last sample or extending the timeout', () => {
    render(<UsageMetrics />);
    const [source] = connections;
    const sample = { cpuCores: 0, memoryMiB: 0, sampledAt: 0, nodeCount: 1 };
    const send = (data) => act(() => source.onmessage({ data: JSON.stringify(data) }));
    send(sample);
    expect(screen.getByText(/0\.00 CPU cores, 0 MiB memory/)).toBeInTheDocument();

    act(() => jest.advanceTimersByTime(44000));
    for (const invalid of [
      null,
      { ...sample, cpuCores: '1' },
      { ...sample, cpuCores: -1 },
      { ...sample, memoryMiB: '128' },
      { ...sample, memoryMiB: -1 },
      { ...sample, sampledAt: 0.5 },
      { ...sample, sampledAt: Number.MAX_SAFE_INTEGER },
      { ...sample, nodeCount: 0 },
      { ...sample, nodeCount: 1.5 },
    ]) {
      send(invalid);
      expect(screen.getByRole('status')).toHaveTextContent('Live');
      expect(screen.getByText(/0\.00 CPU cores, 0 MiB memory/)).toBeInTheDocument();
    }

    act(() => jest.advanceTimersByTime(1000));
    expect(source.close).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Showing last reading while reconnecting');
  });

  it('reports when the browser lacks EventSource support', () => {
    global.EventSource = undefined;
    render(<UsageMetrics />);

    expect(screen.getByRole('status')).toHaveTextContent('Live updates unavailable');
    expect(connections).toHaveLength(0);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('opens a new connection with the matching timeout when the mode changes', () => {
    const { rerender } = render(<UsageMetrics demo />);
    const [demo] = connections;
    act(() => jest.advanceTimersByTime(10000));

    rerender(<UsageMetrics />);
    const live = connections[1];
    expect(demo.close).toHaveBeenCalledTimes(1);
    act(() => jest.advanceTimersByTime(44999));
    expect(live.close).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    expect(live.close).toHaveBeenCalledTimes(1);
  });
});
