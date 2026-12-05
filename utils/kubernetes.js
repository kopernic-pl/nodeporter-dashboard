import { KubeConfig, CoreV1Api } from '@kubernetes/client-node';

export function getKubernetesClient(environmentType) {
  const config = new KubeConfig();
  if (environmentType === 'in-cluster') {
    config.loadFromCluster();
  } else {
    config.loadFromDefault();
  }
  return config.makeApiClient(CoreV1Api);
}
