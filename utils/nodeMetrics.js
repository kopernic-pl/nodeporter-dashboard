import { CustomObjectsApi, Observable } from '@kubernetes/client-node';
import { getKubernetesClient } from './kubernetes';
import logger from './logger';

const POLL_INTERVAL = 15000;
const REQUEST_TIMEOUT = 10000;
const UNAVAILABLE = { status: 'unavailable' };

const quantityFactors = {
  '': 1,
  n: 1e-9,
  u: 1e-6,
  m: 1e-3,
  k: 1e3,
  M: 1e6,
  G: 1e9,
  T: 1e12,
  P: 1e15,
  E: 1e18,
  Ki: 1024,
  Mi: 1024 ** 2,
  Gi: 1024 ** 3,
  Ti: 1024 ** 4,
  Pi: 1024 ** 5,
  Ei: 1024 ** 6,
};

function parseQuantity(value) {
  const parts =
    typeof value === 'string' &&
    /^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)([a-zA-Z]*)$/.exec(value);
  return parts ? Number(parts[1]) * quantityFactors[parts[2]] : NaN;
}

function summarize(items) {
  let cpuCores = 0;
  let memoryBytes = 0;
  let sampledAt = Infinity;
  let nodeCount = 0;

  for (const item of items) {
    const cpu = parseQuantity(item?.usage?.cpu);
    const memory = parseQuantity(item?.usage?.memory);
    const timestamp = Date.parse(item?.timestamp);
    if (
      Number.isFinite(cpu) &&
      cpu >= 0 &&
      Number.isFinite(memory) &&
      memory >= 0 &&
      Number.isFinite(timestamp)
    ) {
      cpuCores += cpu;
      memoryBytes += memory;
      sampledAt = Math.min(sampledAt, timestamp);
      nodeCount += 1;
    }
  }

  return nodeCount
    ? { cpuCores, memoryMiB: Math.round(memoryBytes / 1024 ** 2), sampledAt, nodeCount }
    : UNAVAILABLE;
}

function createReader(environmentType) {
  let version = 'v1';
  let lastError;

  return async function readMetrics() {
    try {
      const api = getKubernetesClient(environmentType, CustomObjectsApi);
      const signal = AbortSignal.timeout(REQUEST_TIMEOUT);
      const options = {
        middlewareMergeStrategy: 'append',
        middleware: [
          {
            pre(request) {
              request.setSignal(signal);
              return new Observable(Promise.resolve(request));
            },
            post(response) {
              return new Observable(Promise.resolve(response));
            },
          },
        ],
      };
      const list = (apiVersion) =>
        api.listClusterCustomObject(
          { group: 'metrics.k8s.io', version: apiVersion, plural: 'nodes' },
          options
        );

      let result;
      try {
        result = await list(version);
      } catch (err) {
        if (err?.code !== 404) {
          throw err;
        }
        const fallback = version === 'v1' ? 'v1beta1' : 'v1';
        result = await list(fallback);
        version = fallback;
      }

      if (!Array.isArray(result?.items)) {
        throw new Error('Invalid Kubernetes node metrics response');
      }
      lastError = undefined;
      return summarize(result.items);
    } catch (err) {
      const error = err?.code ?? err?.name ?? 'unknown';
      if (error !== 404 && error !== lastError) {
        logger.warn({ err }, 'Kubernetes node metrics unavailable');
      }
      lastError = error;
      return UNAVAILABLE;
    }
  };
}

const subscribers = new Set();
let readMetrics;
let latest;
let timer;
let polling = false;

async function poll() {
  polling = true;
  const sample = await readMetrics();
  polling = false;
  if (subscribers.size > 0) {
    latest = sample;
    subscribers.forEach((send) => send(sample));
    timer = setTimeout(poll, POLL_INTERVAL);
  } else {
    readMetrics = undefined;
  }
}

export function subscribeToNodeMetrics(environmentType, send) {
  subscribers.add(send);
  readMetrics ??= createReader(environmentType);
  if (latest) {
    send(latest);
  } else if (!polling) {
    void poll();
  }

  return () => {
    subscribers.delete(send);
    if (subscribers.size === 0) {
      clearTimeout(timer);
      latest = undefined;
      if (!polling) {
        readMetrics = undefined;
      }
    }
  };
}
