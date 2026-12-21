import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { BotManager } from './server/botManager.ts';
import type { BotConfig, LogEntry, TelemetryPoint, BotStatusSnapshot } from './server/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

// Security headers suitable for embedded preview and standalone Replit hosting
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const botManager = new BotManager();
const sseClients = new Set<express.Response>();

function broadcastSse(event: string, data: unknown): void {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

botManager.on('status', (status: BotStatusSnapshot) => broadcastSse('status', status));
botManager.on('config', (config: BotConfig) => broadcastSse('config', config));
botManager.on('log', (entry: LogEntry) => broadcastSse('log', entry));
botManager.on('logs_reset', (logs: LogEntry[]) => broadcastSse('logs_reset', logs));
botManager.on('telemetry', (point: TelemetryPoint) => broadcastSse('telemetry', point));

// API routes
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, uptimeSec: Math.round(process.uptime()) });
});

app.get('/api/state', (_req, res) => {
  res.json(botManager.getStatePayload());
});

app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  sseClients.add(res);
  res.write(`event: init\ndata: ${JSON.stringify(botManager.getStatePayload())}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch {
      clearInterval(keepAlive);
      sseClients.delete(res);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

app.put('/api/config', (req, res) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Invalid configuration payload.' });
      return;
    }
    const saved = botManager.updateConfig(body as Partial<BotConfig>);
    res.json({ ok: true, config: saved });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save configuration.' });
  }
});

app.post('/api/bot/toggle', (req, res) => {
  try {
    const { key, value } = (req.body ?? {}) as { key?: string; value?: unknown };
    const allowedKeys = new Set(['autoReconnect', 'highLoadProtection', 'serverPermitsAutomation']);
    if (!key || !allowedKeys.has(key) || typeof value !== 'boolean') {
      res.status(400).json({ error: 'Invalid toggle request.' });
      return;
    }
    const saved = botManager.updateConfig({ [key]: value } as Partial<BotConfig>);
    res.json({ ok: true, config: saved });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update toggle.' });
  }
});

app.post('/api/bot/start', async (_req, res) => {
  try {
    const result = await botManager.startBot('manual');
    res.status(result.ok ? 200 : 409).json(result);
  } catch (err) {
    res.status(500).json({ ok: false, message: err instanceof Error ? err.message : 'Failed to start bot.' });
  }
});

app.post('/api/bot/stop', async (_req, res) => {
  try {
    const result = await botManager.stopBot('Stopped by user');
    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, message: err instanceof Error ? err.message : 'Failed to stop bot.' });
  }
});

app.post('/api/bot/reconnect', async (_req, res) => {
  try {
    const result = await botManager.reconnectBot();
    res.status(result.ok ? 200 : 409).json(result);
  } catch (err) {
    res.status(500).json({ ok: false, message: err instanceof Error ? err.message : 'Failed to reconnect bot.' });
  }
});

app.post('/api/server/check', async (_req, res) => {
  try {
    const result = await botManager.checkServer();
    res.json({ ok: true, result });
  } catch (err) {
    res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Could not check server.' });
  }
});

app.delete('/api/logs', (_req, res) => {
  botManager.clearLogs();
  res.json({ ok: true });
});

async function startServer(): Promise<void> {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.resolve(distDir, 'index.html');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) return next();
        if (fs.existsSync(indexHtml)) {
          res.sendFile(indexHtml);
        } else {
          res.status(404).send('Build not found. Run npm run build first.');
        }
      });
    }
  }

  const httpServer = app.listen(PORT, HOST, () => {
    console.log(`CraftGuard Bot Manager listening on http://${HOST}:${PORT}`);
  });

  // Graceful shutdown for SIGINT (Ctrl+C) and SIGTERM (Replit/container stop)
  let shuttingDown = false;
  const handleShutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}. Shutting down gracefully...`);

    for (const client of sseClients) {
      try {
        client.end();
      } catch {
        // Ignore
      }
    }
    sseClients.clear();

    await botManager.shutdown();
    httpServer.close(() => {
      process.exit(0);
    });
    // Force exit fallback after 5 seconds if sockets hang
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.on('SIGINT', () => void handleShutdown('SIGINT'));
  process.on('SIGTERM', () => void handleShutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
