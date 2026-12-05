import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export function getEnvironmentType() {
  if (process.env.KUBERNETES_SERVICE_HOST && process.env.KUBERNETES_SERVICE_PORT) {
    return 'in-cluster';
  }

  if (
    process.env.NODE_ENV === 'development' &&
    (process.env.NODEPORTER_DEMO === '1' ||
      (!process.env.KUBECONFIG && !existsSync(join(homedir(), '.kube', 'config'))))
  ) {
    return 'demo';
  }

  return 'local';
}
