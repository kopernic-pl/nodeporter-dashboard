import accessLog from '../../utils/accessLog';
import { sampleDemoMetrics } from '../../utils/demoData';
import { getEnvironmentType } from '../../utils/environment';
import { subscribeToNodeMetrics } from '../../utils/nodeMetrics';

export const config = { api: { responseLimit: false } };

export default async function handler(req, res) {
  accessLog(req, res);

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).end();
    return;
  }
  const environmentType = getEnvironmentType();

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store, no-transform',
    'X-Accel-Buffering': 'no',
  });

  function sendSample(sample) {
    if (!res.destroyed && !res.writableNeedDrain) {
      res.write(`data: ${JSON.stringify(sample)}\n\n`);
    }
  }

  await new Promise((resolve) => {
    if (environmentType === 'demo') {
      const timer = setInterval(() => sendSample(sampleDemoMetrics()), 5000);
      res.once('close', () => {
        clearInterval(timer);
        resolve();
      });
      sendSample(sampleDemoMetrics());
    } else {
      const unsubscribe = subscribeToNodeMetrics(environmentType, sendSample);
      res.once('close', () => {
        unsubscribe();
        resolve();
      });
      res.flushHeaders();
    }
  });
}
