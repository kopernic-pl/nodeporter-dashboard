import React from 'react';
import { useMetrics } from '../hooks/useMetrics';
import ClusterSummary from './ClusterSummary';

export default function UsageMetrics({ demo }) {
  const { sample, status } = useMetrics(demo);
  const sampledAt = sample && new Date(sample.sampledAt);
  const statusText = {
    connecting: 'Connecting…',
    live: 'Live',
    reconnecting: sample ? 'Showing last reading while reconnecting…' : 'Reconnecting…',
    unavailable: sample ? 'Metrics unavailable. Showing last reading.' : 'Metrics unavailable',
    unsupported: 'Live updates unavailable',
  };

  return (
    <ClusterSummary>
      <b>{demo ? 'Demo usage' : 'Node usage'}</b>{' '}
      {sample && (
        <>
          {sample.cpuCores.toFixed(2)} CPU cores, {sample.memoryMiB.toLocaleString()} MiB memory
          {sample.nodeCount &&
            ` across ${sample.nodeCount} reporting ${sample.nodeCount === 1 ? 'node' : 'nodes'}`}
          {', sampled at '}
          <time dateTime={sampledAt.toISOString()}>{sampledAt.toLocaleTimeString()}</time>{' '}
        </>
      )}
      <span role="status">{statusText[status]}</span>
    </ClusterSummary>
  );
}
