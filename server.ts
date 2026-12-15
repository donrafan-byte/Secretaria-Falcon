import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getFalconAnalystPayload,
  getFalconFeedPayload,
  verifyFirebaseBearerToken,
  type VerifiedUser,
} from './lib/falconMonitorCore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

interface AuthenticatedRequest extends Request {
  verifiedUser?: VerifiedUser;
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const result = await verifyFirebaseBearerToken(req.headers.authorization);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  req.verifiedUser = result.user;
  next();
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '512kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'ssc-falcon-monitor' });
});

app.post(
  '/api/falcon-monitor/feed',
  requireFirebaseAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const body =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const result = await getFalconFeedPayload(body);
    res.status(result.status).json(result.body);
  }
);

app.post(
  '/api/falcon-monitor/analyst',
  requireFirebaseAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const body =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const result = await getFalconAnalystPayload(body);
    res.status(result.status).json(result.body);
  }
);

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SSC Falcón server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
