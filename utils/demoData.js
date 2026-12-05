const capacity = { cpu: '4', memory: '8Gi' };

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
