import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { getLiveMarketSnapshot } from './src/server/liveMarketService.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

let lastManualRefreshMs = 0;
const MANUAL_REFRESH_COOLDOWN_MS = 5000;

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Live NSE F&O Snapshot Endpoint
  app.get('/api/market/snapshot', async (_req, res) => {
    try {
      const snapshot = await getLiveMarketSnapshot(false);
      res.setHeader('Cache-Control', 'no-store');
      res.json(snapshot);
    } catch {
      res.status(503).json({
        error: 'Unable to fetch live NSE market quotes right now.',
      });
    }
  });

  // On-demand manual refresh with server-side rate cooldown
  app.post('/api/market/refresh', async (_req, res) => {
    try {
      const now = Date.now();
      const force = now - lastManualRefreshMs >= MANUAL_REFRESH_COOLDOWN_MS;
      if (force) {
        lastManualRefreshMs = now;
      }
      const snapshot = await getLiveMarketSnapshot(force);
      res.setHeader('Cache-Control', 'no-store');
      res.json(snapshot);
    } catch {
      res.status(503).json({
        error: 'Unable to refresh live NSE market quotes right now.',
      });
    }
  });

  // Real-Time Server-Sent Events (SSE) Stream pushing fresh NSE snapshots every 25s
  app.get('/api/market/stream', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let closed = false;

    const sendSnapshot = async (force: boolean) => {
      if (closed) return;
      try {
        const snapshot = await getLiveMarketSnapshot(force);
        if (!closed) {
          res.write(`event: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`);
        }
      } catch {
        if (!closed) {
          res.write(`event: status\ndata: ${JSON.stringify({ ok: false })}\n\n`);
        }
      }
    };

    // Push immediate live snapshot on connect
    await sendSnapshot(false);

    const pollTimer = setInterval(() => {
      void sendSnapshot(true);
    }, 25000);

    const heartbeatTimer = setInterval(() => {
      if (!closed) {
        res.write(': keep-alive\n\n');
      }
    }, 15000);

    req.on('close', () => {
      closed = true;
      clearInterval(pollTimer);
      clearInterval(heartbeatTimer);
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OrderBlock live market server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start OrderBlock server:', err);
  process.exit(1);
});
