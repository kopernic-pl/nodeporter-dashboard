import { getKubernetesClient } from '../../utils/kubernetes';
import logger from '../../utils/logger';
import { subscribeToNodeMetrics } from '../../utils/nodeMetrics';

jest.mock('@kubernetes/client-node', () => ({
  CustomObjectsApi: jest.fn(),
  Observable: jest.fn(function (promise) {
    this.toPromise = () => promise;
  }),
}));
jest.mock('../../utils/kubernetes', () => ({ getKubernetesClient: jest.fn() }));

const timestamp = '2026-12-06T12:00:00Z';
const unavailable = { status: 'unavailable' };
const pollInterval = 15000;

function node(cpu, memory, sampledAt = timestamp) {
  return { timestamp: sampledAt, usage: { cpu, memory } };
}

describe('subscribeToNodeMetrics', () => {
  let list;
  let subscriptions;

  function subscribe(send = jest.fn()) {
    const unsubscribe = subscribeToNodeMetrics('local', send);
    function close() {
      subscriptions.delete(close);
      unsubscribe();
    }
    subscriptions.add(close);
    return { send, close };
  }

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    list = jest.fn();
    subscriptions = new Set();
    getKubernetesClient.mockReturnValue({ listClusterCustomObject: list });
  });

  afterEach(() => {
    for (const close of subscriptions) {
      close();
    }
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('aggregates decimal quantities and zero usage while skipping malformed node entries', async () => {
    list.mockResolvedValue({
      items: [
        node('+1.25', '1.048576E+6'),
        node('.125', '1048576.'),
        node('125u', '1.048576e06'),
        node('0', '0'),
        null,
        {},
        node(2, '1Gi'),
        node('x:2', '1Gi'),
        node('2!', '1Gi'),
        node('2', '1foo'),
        node('-2', '1Gi'),
        node('2', '-1Gi'),
        node('2', '1Gi', 'invalid'),
      ],
    });

    const { send } = subscribe();
    await jest.advanceTimersByTimeAsync(0);

    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({
      cpuCores: 1.375125,
      memoryMiB: 3,
      sampledAt: Date.parse(timestamp),
      nodeCount: 4,
    });
  });

  it('attaches a request deadline through Kubernetes client middleware', async () => {
    const signal = new AbortController().signal;
    const timeout = jest.spyOn(AbortSignal, 'timeout').mockReturnValue(signal);
    const request = { setSignal: jest.fn() };
    const response = { status: 200 };
    list.mockResolvedValue({ items: [node('1', '1Mi')] });

    const { send } = subscribe();
    await jest.advanceTimersByTimeAsync(0);

    expect(timeout).toHaveBeenCalledWith(10000);
    expect(list).toHaveBeenCalledWith(
      { group: 'metrics.k8s.io', version: 'v1', plural: 'nodes' },
      expect.objectContaining({ middlewareMergeStrategy: 'append' })
    );
    const [middleware] = list.mock.calls[0][1].middleware;
    await expect(middleware.pre(request).toPromise()).resolves.toBe(request);
    await expect(middleware.post(response).toPromise()).resolves.toBe(response);
    expect(request.setSignal).toHaveBeenCalledWith(signal);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ nodeCount: 1 }));
  });

  it('warns once per repeated API error and warns again after recovery', async () => {
    const error = { code: 503, name: 'ApiException' };
    const repeatedError = { code: 503, name: 'ServiceUnavailable' };
    const warning = 'Kubernetes node metrics unavailable';
    list
      .mockRejectedValueOnce(error)
      .mockRejectedValueOnce(repeatedError)
      .mockResolvedValueOnce({ items: [node('1', '1Mi')] })
      .mockRejectedValueOnce(error);

    const { send } = subscribe();
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(pollInterval * 3);

    expect(logger.warn.mock.calls).toEqual([
      [{ err: error }, warning],
      [{ err: error }, warning],
    ]);
    expect(send).toHaveBeenNthCalledWith(3, expect.objectContaining({ nodeCount: 1 }));
    expect(send).toHaveBeenLastCalledWith(unavailable);
  });

  it('reports an absent Metrics API without logging a warning', async () => {
    list.mockRejectedValue({ code: 404 });

    const { send } = subscribe();
    await jest.advanceTimersByTimeAsync(0);

    expect(send).toHaveBeenCalledWith(unavailable);
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('reports malformed responses and tolerates errors without a status code', async () => {
    const timeout = new Error('Request timed out');
    timeout.name = 'TimeoutError';
    list
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(timeout)
      .mockRejectedValueOnce(undefined);

    const { send } = subscribe();
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(pollInterval * 2);

    expect(send.mock.calls).toEqual([[unavailable], [unavailable], [unavailable]]);
    expect(logger.warn.mock.calls.map(([details]) => details.err)).toEqual([
      new Error('Invalid Kubernetes node metrics response'),
      timeout,
      undefined,
    ]);
  });

  it('replays the latest poll to new subscribers and switches back when the beta API disappears', async () => {
    list
      .mockRejectedValueOnce({ code: 404 })
      .mockResolvedValueOnce({ items: [node('1', '1Mi')] })
      .mockRejectedValueOnce({ code: 404 })
      .mockResolvedValue({ items: [node('2', '1Mi')] });

    const first = subscribe();
    await jest.advanceTimersByTimeAsync(0);
    const second = subscribe();
    expect(second.send.mock.calls).toEqual(first.send.mock.calls);
    expect(second.send).toHaveBeenCalledWith(expect.objectContaining({ cpuCores: 1 }));
    expect(list).toHaveBeenCalledTimes(2);

    await jest.advanceTimersByTimeAsync(pollInterval);
    expect(list.mock.calls.map(([request]) => request.version)).toEqual([
      'v1',
      'v1beta1',
      'v1beta1',
      'v1',
    ]);
    expect(second.send).toHaveBeenLastCalledWith(expect.objectContaining({ cpuCores: 2 }));
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('stops after the last subscriber leaves during a poll and starts with a fresh reader', async () => {
    let finishPoll;
    list
      .mockRejectedValueOnce({ code: 404 })
      .mockResolvedValueOnce({ items: [node('1', '1Mi')] })
      .mockImplementationOnce(() => new Promise((resolve) => (finishPoll = resolve)))
      .mockResolvedValue({ items: [node('2', '1Mi')] });

    const first = subscribe();
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(pollInterval);
    first.close();
    finishPoll({ items: [node('1', '1Mi')] });
    await jest.advanceTimersByTimeAsync(pollInterval);
    expect(first.send).toHaveBeenCalledTimes(1);
    expect(list).toHaveBeenCalledTimes(3);

    const second = subscribe();
    expect(second.send).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(0);
    expect(list.mock.calls[3][0].version).toBe('v1');
    expect(second.send).toHaveBeenCalledWith(expect.objectContaining({ cpuCores: 2 }));
  });

  it('starts fresh after all subscribers leave between polls', async () => {
    list.mockRejectedValueOnce({ code: 404 }).mockResolvedValue({ items: [node('1', '1Mi')] });
    const first = subscribe();
    await jest.advanceTimersByTimeAsync(0);
    first.close();

    const second = subscribe();
    expect(second.send).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(0);
    expect(list.mock.calls[2][0].version).toBe('v1');
    expect(second.send).toHaveBeenCalledTimes(1);
  });

  it('shares an in-flight poll with a subscriber who joins after the last tab closes', async () => {
    let finishPoll;
    list
      .mockRejectedValueOnce({ code: 404 })
      .mockImplementationOnce(() => new Promise((resolve) => (finishPoll = resolve)))
      .mockResolvedValue({ items: [node('2', '1Mi')] });

    const first = subscribe();
    await jest.advanceTimersByTimeAsync(0);
    first.close();
    const second = subscribe();
    expect(second.send).not.toHaveBeenCalled();
    expect(list).toHaveBeenCalledTimes(2);

    finishPoll({ items: [node('1', '1Mi')] });
    await jest.advanceTimersByTimeAsync(0);
    expect(first.send).not.toHaveBeenCalled();
    expect(second.send).toHaveBeenCalledWith(expect.objectContaining({ cpuCores: 1 }));

    await jest.advanceTimersByTimeAsync(pollInterval);
    expect(list.mock.calls[2][0].version).toBe('v1beta1');
    expect(second.send).toHaveBeenLastCalledWith(expect.objectContaining({ cpuCores: 2 }));
  });
});
