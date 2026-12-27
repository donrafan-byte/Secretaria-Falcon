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
import { getFalconTelemetryPayload } from './lib/falconTelemetryCore.ts';
import {
  fetchProxiedMapTile,
  isAllowedTileProvider,
  parseAndValidateTileCoords,
} from './lib/mapTileProxyCore.ts';
import { fetchOpenSkyProxyData } from './api/opensky.js';
import { fetchAisProxyData } from './api/ais.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolvePort(): number {
  const idx = process.argv.indexOf('--port');
  if (idx !== -1 && process.argv[idx + 1]) {
    const cliPort = Number(process.argv[idx + 1]);
    if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
  }
  const envPort = Number(process.env.PORT);
  return Number.isFinite(envPort) && envPort > 0 ? envPort : 3000;
}

const PORT = resolvePort();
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

async function handleMapTileRequest(
  providerRaw: string,
  zRaw: string,
  xRaw: string,
  yRaw: string,
  tsRaw: string,
  res: Response
): Promise<void> {
  const providerParam = providerRaw.trim();
  if (!isAllowedTileProvider(providerParam)) {
    res.status(400).json({ error: 'Proveedor de mapa no permitido' });
    return;
  }

  const coords = parseAndValidateTileCoords(providerParam, zRaw, xRaw, yRaw, tsRaw);
  if (!coords.ok) {
    res.status(400).json({ error: coords.error });
    return;
  }

  const tile = await fetchProxiedMapTile(providerParam, coords.z, coords.x, coords.y, coords.ts);
  res.setHeader('Content-Type', tile.contentType);
  res.setHeader('Cache-Control', tile.cacheControl);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(tile.status).send(tile.buffer);
}

app.get('/api/map-tiles', async (req: Request, res: Response) => {
  await handleMapTileRequest(
    String(req.query.provider ?? ''),
    String(req.query.z ?? ''),
    String(req.query.x ?? ''),
    String(req.query.y ?? ''),
    String(req.query.ts ?? ''),
    res
  );
});

app.get('/api/map-tiles/:provider/:z/:x/:y', async (req: Request, res: Response) => {
  await handleMapTileRequest(
    String(req.params.provider ?? ''),
    String(req.params.z ?? ''),
    String(req.params.x ?? ''),
    String(req.params.y ?? ''),
    String(req.query.ts ?? ''),
    res
  );
});

app.get('/api/opensky', async (_req: Request, res: Response) => {
  const result = await fetchOpenSkyProxyData();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (result.status === 200 && result.body?.ok && !result.body?.stale) {
    res.setHeader('Cache-Control', 'public, s-maxage=15, max-age=0, must-revalidate');
  } else {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(result.status).json(result.body);
});

app.get('/api/ais', async (_req: Request, res: Response) => {
  const result = await fetchAisProxyData();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (result.status === 200 && result.body?.ok && !result.body?.stale) {
    res.setHeader('Cache-Control', 'public, s-maxage=30, max-age=0, must-revalidate');
  } else {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(result.status).json(result.body);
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

app.post(
  '/api/falcon-monitor/telemetry',
  requireFirebaseAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const body =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const result = await getFalconTelemetryPayload(body);
    res.status(result.status).json(result.body);
  }
);

if (!isProduction) {
  const disableHmr = process.env.DISABLE_HMR === 'true';
  const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
    createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: disableHmr ? false : undefined,
        watch: disableHmr ? null : undefined,
      },
      appType: 'spa',
    })
  );

  app.use((req, res, next) => {
    vitePromise
      .then((vite) => vite.middlewares(req, res, next))
      .catch(next);
  });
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
