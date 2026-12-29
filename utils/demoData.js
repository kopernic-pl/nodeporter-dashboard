const cpuCores = 4;
const memoryGiB = 8;
const capacity = { cpu: String(cpuCores), memory: `${memoryGiB}Gi` };

export function sampleDemoMetrics() {
  return {
    cpuCores: Math.round(cpuCores * (0.15 + Math.random() * 0.65) * 100) / 100,
    memoryMiB: Math.round(memoryGiB * 1024 * (0.25 + Math.random() * 0.55)),
    sampledAt: Date.now(),
  };
}

export const demoNodes = [
  {
    name: 'demo-node',
    status: 'True',
    addresses: [{ type: 'InternalIP', address: '192.0.2.10' }],
    capacity,
    allocatable: capacity,
    labels: {},
  },
];

export const demoServices = [
  {
    metadata: { name: 'demo-web', namespace: 'default' },
    spec: {
      type: 'NodePort',
      clusterIP: '192.0.2.20',
      ports: [{ port: 80, protocol: 'TCP', nodePort: 30080 }],
    },
  },
  {
    metadata: { name: 'demo-metrics', namespace: 'monitoring' },
    spec: {
      type: 'ClusterIP',
      clusterIP: '192.0.2.21',
      ports: [{ port: 9090, protocol: 'TCP' }],
    },
  },
];
