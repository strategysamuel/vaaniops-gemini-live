import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, type WebSocket } from 'ws';
import { operationalStore } from './server/store.ts';
import { attachGeminiLiveBridge } from './server/geminiLive.ts';
import { clearDemoPending, processDemoTurn } from './server/demoEngine.ts';
import { analyzeFarmerImage } from './server/visionAnalyzer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  // Multimodal camera & field photo inspection (registered before 256kb global JSON parser)
  app.post('/api/vision/analyze', express.json({ limit: '6mb' }), async (req, res) => {
    try {
      const body = req.body as {
        imageBase64?: unknown;
        mimeType?: unknown;
        question?: unknown;
        language?: unknown;
        sessionId?: unknown;
      };
      const imageBase64 = typeof body?.imageBase64 === 'string' ? body.imageBase64 : '';
      const mimeType = typeof body?.mimeType === 'string' ? body.mimeType : 'image/jpeg';
      const question = typeof body?.question === 'string' ? body.question : '';
      const language = typeof body?.language === 'string' ? body.language : 'auto';
      const sessionId = typeof body?.sessionId === 'string' ? body.sessionId : 'VISION-CAM';

      if (!imageBase64.trim()) {
        res.status(400).json({ error: 'No camera image received. Please capture or upload a photo.' });
        return;
      }

      const record = await analyzeFarmerImage({
        imageBase64,
        mimeType,
        question,
        language,
        sessionId,
      });
      res.json({
        record,
        snapshot: operationalStore.getSnapshot(),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Camera image analysis failed.';
      res.status(500).json({ error: msg });
    }
  });

  app.use(express.json({ limit: '256kb' }));

  // Operational state snapshot API
  app.get('/api/state', (_req, res) => {
    res.json(operationalStore.getSnapshot());
  });

  // Reset seeded FPO operational data (for clean demo replays)
  app.post('/api/reset', (_req, res) => {
    const snapshot = operationalStore.reset();
    res.json(snapshot);
  });

  // Demo mode conversational turn endpoint (uses real backend tools & store)
  app.post('/api/demo/turn', async (req, res) => {
    const body = req.body as { sessionId?: unknown; text?: unknown };
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    const sessionId =
      typeof body?.sessionId === 'string' && body.sessionId.trim().length > 0
        ? body.sessionId.trim().slice(0, 64)
        : 'DEMO-SESSION';

    if (!text || text.length > 1000) {
      res.status(400).json({ error: 'Please provide a valid spoken or typed command.' });
      return;
    }

    const result = await processDemoTurn(sessionId, text);
    res.json({
      ...result,
      snapshot: operationalStore.getSnapshot(),
    });
  });

  app.post('/api/demo/interrupt', (req, res) => {
    const body = req.body as { sessionId?: unknown };
    const sessionId =
      typeof body?.sessionId === 'string' && body.sessionId.trim().length > 0
        ? body.sessionId.trim().slice(0, 64)
        : 'DEMO-SESSION';
    clearDemoPending(sessionId);
    res.json({ ok: true, snapshot: operationalStore.getSnapshot() });
  });

  // Health check for Cloud Run
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'vaaniops',
      geminiConfigured: operationalStore.getSnapshot().serverConfigured,
    });
  });

  // Mount Vite dev middleware in development or static dist/ in production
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

  const httpServer = http.createServer(app);

  // Separate WebSocketServers using noServer so they never interfere with Vite
  const liveWss = new WebSocketServer({ noServer: true });
  const stateWss = new WebSocketServer({ noServer: true });

  const stateClients = new Set<WebSocket>();

  operationalStore.subscribe((snapshot) => {
    const payload = JSON.stringify({ type: 'snapshot', snapshot });
    for (const client of stateClients) {
      if (client.readyState === client.OPEN) {
        client.send(payload);
      }
    }
  });

  stateWss.on('connection', (ws) => {
    stateClients.add(ws);
    ws.send(JSON.stringify({ type: 'snapshot', snapshot: operationalStore.getSnapshot() }));
    ws.on('close', () => {
      stateClients.delete(ws);
    });
  });

  liveWss.on('connection', (ws) => {
    void attachGeminiLiveBridge(ws);
  });

  httpServer.on('upgrade', (request, socket, head) => {
    const urlPath = (request.url ?? '').split('?')[0];
    if (urlPath === '/ws/live') {
      liveWss.handleUpgrade(request, socket, head, (ws) => {
        liveWss.emit('connection', ws, request);
      });
    } else if (urlPath === '/ws/state') {
      stateWss.handleUpgrade(request, socket, head, (ws) => {
        stateWss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`VaaniOps server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
