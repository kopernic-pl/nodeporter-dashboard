import { EventEmitter } from 'node:events';
import { CustomObjectsApi } from '@kubernetes/client-node';
import handler from '../../pages/api/metrics';
import { getEnvironmentType } from '../../utils/environment';
import { getKubernetesClient } from '../../utils/kubernetes';

jest.mock('@kubernetes/client-node', () => ({ CustomObjectsApi: jest.fn() }));
jest.mock('../../utils/environment', () => ({ getEnvironmentType: jest.fn() }));
jest.mock('../../utils/kubernetes', () => ({ getKubernetesClient: jest.fn() }));

function response() {
  return Object.assign(new EventEmitter(), {
    status: jest.fn().mockReturnThis(),
    setHeader: jest.fn(),
    end: jest.fn(),
    flushHeaders: jest.fn(),
    writeHead: jest.fn(),
    write: jest.fn(),
  });
}

describe('/api/metrics', () => {
  beforeEach(() => {
    getEnvironmentType.mockReturnValue('demo');
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('sends fresh demo samples immediately and every five seconds until the client disconnects', async () => {
    jest.useFakeTimers({ now: 0 });
    jest.spyOn(Math, 'random').mockReturnValue(0).mockReturnValueOnce(0.5);
    const res = response();
    const stream = handler({ method: 'GET' }, res);

    expect(res.writeHead).toHaveBeenCalledWith(
      200,
      expect.objectContaining({ 'Content-Type': 'text/event-stream; charset=utf-8' })
    );
    expect(res.write).toHaveBeenCalledWith(
      'data: {"cpuCores":1.9,"memoryMiB":2048,"sampledAt":0}\n\n'
    );
    jest.advanceTimersByTime(5000);
    expect(res.write).toHaveBeenLastCalledWith(
      'data: {"cpuCores":0.6,"memoryMiB":2048,"sampledAt":5000}\n\n'
    );

    res.emit('close');
    await stream;
    jest.advanceTimersByTime(5000);
    expect(res.write).toHaveBeenCalledTimes(2);
    expect(getKubernetesClient).not.toHaveBeenCalled();
  });

  it('rejects methods other than GET', async () => {
    const res = response();
    await handler({ method: 'POST' }, res);
    expect(res.setHeader).toHaveBeenCalledWith('Allow', 'GET');
    expect(res.status).toHaveBeenCalledWith(405);
    expect(res.writeHead).not.toHaveBeenCalled();
  });

  it('shares the native metrics poll across tabs, aggregates quantities and stops with no clients', async () => {
    jest.useFakeTimers();
    getEnvironmentType.mockReturnValue('in-cluster');
    const listClusterCustomObject = jest.fn().mockResolvedValue({
      items: [
        { timestamp: '2026-12-06T12:00:15Z', usage: { cpu: '750000000n', memory: '512Mi' } },
        { timestamp: '2026-12-06T12:00:10Z', usage: { cpu: '250m', memory: '1048576Ki' } },
        { timestamp: '2026-12-06T12:00:10Z', usage: { cpu: 'invalid', memory: '1Gi' } },
      ],
    });
    getKubernetesClient.mockReturnValue({ listClusterCustomObject });

    const first = response();
    const second = response();
    const streams = [handler({ method: 'GET' }, first), handler({ method: 'GET' }, second)];
    await jest.advanceTimersByTimeAsync(0);

    expect(getKubernetesClient).toHaveBeenCalledWith('in-cluster', CustomObjectsApi);
    expect(listClusterCustomObject).toHaveBeenCalledTimes(1);
    expect(listClusterCustomObject).toHaveBeenCalledWith(
      { group: 'metrics.k8s.io', version: 'v1', plural: 'nodes' },
      expect.any(Object)
    );
    const sample = {
      cpuCores: 1,
      memoryMiB: 1536,
      sampledAt: Date.parse('2026-12-06T12:00:10Z'),
      nodeCount: 2,
    };
    expect(first.write).toHaveBeenLastCalledWith(`data: ${JSON.stringify(sample)}\n\n`);
    expect(second.write).toHaveBeenLastCalledWith(`data: ${JSON.stringify(sample)}\n\n`);

    first.emit('close');
    await jest.advanceTimersByTimeAsync(15000);
    expect(listClusterCustomObject).toHaveBeenCalledTimes(2);
    expect(first.write).toHaveBeenCalledTimes(1);
    expect(second.write).toHaveBeenCalledTimes(2);

    second.emit('close');
    await Promise.all(streams);
    await jest.advanceTimersByTimeAsync(15000);
    expect(listClusterCustomObject).toHaveBeenCalledTimes(2);
  });

  it('reports an absent provider, recovers on the same stream and remembers the beta version', async () => {
    jest.useFakeTimers();
    getEnvironmentType.mockReturnValue('local');
    const listClusterCustomObject = jest
      .fn()
      .mockRejectedValueOnce({ code: 404 })
      .mockRejectedValueOnce({ code: 404 })
      .mockRejectedValueOnce({ code: 404 })
      .mockResolvedValue({
        items: [{ timestamp: '2026-12-06T12:00:00Z', usage: { cpu: '500m', memory: '1Gi' } }],
      });
    getKubernetesClient.mockReturnValue({ listClusterCustomObject });
    const res = response();
    const stream = handler({ method: 'GET' }, res);
    await jest.advanceTimersByTimeAsync(0);
    expect(res.write).toHaveBeenLastCalledWith('data: {"status":"unavailable"}\n\n');

    await jest.advanceTimersByTimeAsync(15000);
    expect(res.write).toHaveBeenLastCalledWith(expect.stringContaining('"memoryMiB":1024'));
    await jest.advanceTimersByTimeAsync(15000);
    expect(listClusterCustomObject.mock.calls.map(([request]) => request.version)).toEqual([
      'v1',
      'v1beta1',
      'v1',
      'v1beta1',
      'v1beta1',
    ]);

    res.emit('close');
    await stream;
  });

  it.each([{ code: 403 }, { code: 503 }])(
    'reports Kubernetes error $code without closing the stream',
    async (error) => {
      jest.useFakeTimers();
      getEnvironmentType.mockReturnValue('local');
      const listClusterCustomObject = jest
        .fn()
        .mockRejectedValueOnce(error)
        .mockResolvedValue({ items: [] });
      getKubernetesClient.mockReturnValue({ listClusterCustomObject });
      const res = response();
      const stream = handler({ method: 'GET' }, res);

      await jest.advanceTimersByTimeAsync(0);
      expect(res.write).toHaveBeenCalledWith('data: {"status":"unavailable"}\n\n');
      expect(listClusterCustomObject).toHaveBeenCalledTimes(1);
      await jest.advanceTimersByTimeAsync(15000);
      expect(res.write).toHaveBeenCalledTimes(2);
      expect(res.write).toHaveBeenLastCalledWith('data: {"status":"unavailable"}\n\n');

      res.emit('close');
      await stream;
    }
  );
});
