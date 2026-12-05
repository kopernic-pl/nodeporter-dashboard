import { CoreV1Api, KubeConfig } from '@kubernetes/client-node';
import { getKubernetesClient } from '../../utils/kubernetes';

jest.mock('@kubernetes/client-node', () => ({
  CoreV1Api: jest.fn(),
  KubeConfig: jest.fn(),
}));

describe('getKubernetesClient', () => {
  beforeEach(() => {
    KubeConfig.mockClear();
  });

  it.each([
    ['in-cluster', 'loadFromCluster', 'loadFromDefault'],
    ['local', 'loadFromDefault', 'loadFromCluster'],
  ])('loads the %s config before creating the CoreV1Api client', (environment, loader, other) => {
    const client = {};
    const config = {
      loadFromCluster: jest.fn(),
      loadFromDefault: jest.fn(),
      makeApiClient: jest.fn().mockReturnValue(client),
    };
    KubeConfig.mockReturnValueOnce(config);

    expect(getKubernetesClient(environment)).toBe(client);

    expect(KubeConfig).toHaveBeenCalledTimes(1);
    expect(config[loader]).toHaveBeenCalledTimes(1);
    expect(config[other]).not.toHaveBeenCalled();
    expect(config.makeApiClient).toHaveBeenCalledTimes(1);
    expect(config.makeApiClient).toHaveBeenCalledWith(CoreV1Api);
    expect(config[loader].mock.invocationCallOrder[0]).toBeLessThan(
      config.makeApiClient.mock.invocationCallOrder[0]
    );
  });
});
