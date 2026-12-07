import { getLiveMarketSnapshot } from '../../src/server/liveMarketService.mjs';

let lastManualRefreshMs = 0;
const MANUAL_REFRESH_COOLDOWN_MS = 5000;

export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  try {
    const now = Date.now();
    const force = now - lastManualRefreshMs >= MANUAL_REFRESH_COOLDOWN_MS;
    if (force) {
      lastManualRefreshMs = now;
    }
    const snapshot = await getLiveMarketSnapshot(force);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(snapshot));
  } catch (err) {
    console.error('Refresh handler error:', err);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(
      JSON.stringify({
        error: 'Unable to refresh live NSE market quotes right now.',
      })
    );
  }
}
