// Next.js API route for /api/nodes
import logger from '../../utils/logger';
import accessLog from '../../utils/accessLog';
import { getEnvironmentType } from '../../utils/environment';
import { getKubernetesClient } from '../../utils/kubernetes';
import { demoNodes } from '../../utils/demoData';

function hasInvalidConditions(node) {
  const conditions = node?.status?.conditions;
  return (
    conditions !== null &&
    conditions !== undefined &&
    (!Array.isArray(conditions) ||
      conditions.some(
        (condition) => typeof condition?.type !== 'string' || typeof condition.status !== 'string'
      ))
  );
}

export default async function handler(req, res) {
  accessLog(req, res);
  const environmentType = getEnvironmentType();
  if (environmentType === 'demo') {
    res.status(200).json(demoNodes);
    return;
  }

  let result;
  try {
    const k8sApi = getKubernetesClient(environmentType);
    result = await k8sApi.listNode();
  } catch (err) {
    logger.error({ err }, 'Failed to fetch nodes');
    res.status(503).json({ error: 'Failed to fetch nodes' });
    return;
  }

  if (!Array.isArray(result?.items) || result.items.some(hasInvalidConditions)) {
    logger.error('Invalid Kubernetes response for nodes');
    res.status(502).json({ error: 'Failed to fetch nodes' });
    return;
  }

  const nodes = result.items.map((node) => ({
    name: node?.metadata?.name,
    status: node?.status?.conditions?.find((condition) => condition.type === 'Ready')?.status,
    addresses: node?.status?.addresses ?? [],
    capacity: node?.status?.capacity,
    allocatable: node?.status?.allocatable,
    labels: node?.metadata?.labels,
  }));
  res.status(200).json(nodes);
}
