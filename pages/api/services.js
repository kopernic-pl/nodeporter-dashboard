// Next.js API route for /api/services
import logger from '../../utils/logger';
import accessLog from '../../utils/accessLog';
import { getEnvironmentType } from '../../utils/environment';
import { getKubernetesClient } from '../../utils/kubernetes';
import { demoServices } from '../../utils/demoData';

export default async function handler(req, res) {
  accessLog(req, res);
  const environmentType = getEnvironmentType();
  if (environmentType === 'demo') {
    res.status(200).json(demoServices);
    return;
  }

  let result;
  try {
    const k8sApi = getKubernetesClient(environmentType);
    result = await k8sApi.listServiceForAllNamespaces();
  } catch (err) {
    logger.error({ err }, 'Failed to fetch services');
    res.status(503).json({ error: 'Failed to fetch services' });
    return;
  }

  if (!Array.isArray(result?.items)) {
    logger.error('Invalid Kubernetes response for services');
    res.status(502).json({ error: 'Failed to fetch services' });
    return;
  }

  res.status(200).json(result.items);
}
