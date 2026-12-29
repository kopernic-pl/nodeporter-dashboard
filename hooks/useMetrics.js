import { useEffect, useState } from 'react';

const INITIAL_RETRY_DELAY = 1000;
const MAX_RETRY_DELAY = 30000;

function parseSample(data) {
  try {
    const sample = JSON.parse(data);
    if (sample?.status === 'unavailable') {
      return sample;
    }
    if (
      Number.isFinite(sample?.cpuCores) &&
      sample.cpuCores >= 0 &&
      Number.isFinite(sample.memoryMiB) &&
      sample.memoryMiB >= 0 &&
      Number.isSafeInteger(sample.sampledAt) &&
      Number.isFinite(new Date(sample.sampledAt).getTime()) &&
      (sample.nodeCount === undefined ||
        (Number.isSafeInteger(sample.nodeCount) && sample.nodeCount > 0))
    ) {
      return sample;
    }
  } catch {
    // A malformed event is ignored. The timeout still requires a valid message.
  }
  return null;
}

export function useMetrics(demo) {
  const supported = typeof EventSource !== 'undefined';
  const [metrics, setMetrics] = useState({ status: 'connecting', sample: null });
  const streamTimeout = demo ? 15000 : 45000;

  useEffect(() => {
    if (!supported) {
      return;
    }

    let source;
    let timer;
    let retryDelay = INITIAL_RETRY_DELAY;

    function disconnect() {
      clearTimeout(timer);
      if (source) {
        source.onmessage = null;
        source.onerror = null;
        source.close();
        source = null;
      }
    }

    function retry() {
      disconnect();
      setMetrics((current) => ({ ...current, status: 'reconnecting' }));
      timer = setTimeout(connect, retryDelay);
      retryDelay = Math.min(retryDelay * 2, MAX_RETRY_DELAY);
    }

    function connect() {
      source = new EventSource('/api/metrics');
      source.onerror = retry;
      source.onmessage = (event) => {
        const nextSample = parseSample(event.data);
        if (nextSample) {
          clearTimeout(timer);
          timer = setTimeout(retry, streamTimeout);
          retryDelay = INITIAL_RETRY_DELAY;
          if (nextSample.status === 'unavailable') {
            setMetrics((current) => ({ ...current, status: 'unavailable' }));
          } else {
            setMetrics({ status: 'live', sample: nextSample });
          }
        }
      };
      timer = setTimeout(retry, streamTimeout);
    }

    connect();
    return disconnect;
  }, [supported, streamTimeout]);

  return supported ? metrics : { ...metrics, status: 'unsupported' };
}
