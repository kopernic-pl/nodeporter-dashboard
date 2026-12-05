import { existsSync } from 'node:fs';
import { KubeConfig } from '@kubernetes/client-node';
import envtype from '../../pages/api/envtype';
import nodes from '../../pages/api/nodes';
import services from '../../pages/api/services';

jest.mock('node:fs', () => ({ existsSync: jest.fn() }));
jest.mock('@kubernetes/client-node', () => ({ KubeConfig: jest.fn() }));

describe('development without Kubernetes', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv, NODE_ENV: 'development' };
    delete process.env.KUBECONFIG;
    delete process.env.KUBERNETES_SERVICE_HOST;
    delete process.env.KUBERNETES_SERVICE_PORT;
    delete process.env.NODEPORTER_DEMO;
    existsSync.mockReturnValue(false);
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  async function request(handler) {
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn(), on: jest.fn() };
    await handler({}, res);
    expect(res.status).toHaveBeenCalledWith(200);
    return res.json.mock.calls[0][0];
  }

  it('serves labeled sample data without creating a Kubernetes client', async () => {
    expect(await request(envtype)).toEqual({ envType: 'demo' });
    expect(await request(nodes)).toEqual([expect.objectContaining({ name: 'demo-node' })]);
    expect(await request(services)).toContainEqual(
      expect.objectContaining({ spec: expect.objectContaining({ type: 'NodePort' }) })
    );
    expect(KubeConfig).not.toHaveBeenCalled();
  });

  it('honors configured kubeconfig unless demo mode is requested', async () => {
    process.env.KUBECONFIG = '/configured/kubeconfig';
    expect(await request(envtype)).toEqual({ envType: 'local' });
    delete process.env.KUBECONFIG;
    existsSync.mockReturnValue(true);
    expect(await request(envtype)).toEqual({ envType: 'local' });
    process.env.NODEPORTER_DEMO = '1';
    expect(await request(envtype)).toEqual({ envType: 'demo' });
  });

  it('uses the live environment in cluster and in production', async () => {
    process.env.NODEPORTER_DEMO = '1';
    process.env.KUBERNETES_SERVICE_HOST = 'cluster';
    process.env.KUBERNETES_SERVICE_PORT = '443';
    expect(await request(envtype)).toEqual({ envType: 'in-cluster' });
    delete process.env.KUBERNETES_SERVICE_HOST;
    delete process.env.KUBERNETES_SERVICE_PORT;
    process.env.NODE_ENV = 'production';
    expect(await request(envtype)).toEqual({ envType: 'local' });
  });
});
