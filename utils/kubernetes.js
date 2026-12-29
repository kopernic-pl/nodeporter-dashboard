import { KubeConfig, CoreV1Api } from '@kubernetes/client-node';

export function getKubernetesClient(environmentType, Api = CoreV1Api) {
  const config = new KubeConfig();
  if (environmentType === 'in-cluster') {
    config.loadFromCluster();
  } else {
    config.loadFromDefault();
  }
  return config.makeApiClient(Api);
}
