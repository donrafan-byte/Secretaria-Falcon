import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  fetchProxiedMapTile,
  isAllowedTileProvider,
  parseAndValidateTileCoords,
} from '../lib/mapTileProxyCore.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || '/api/map-tiles', 'http://localhost');
  const providerParam = (parsedUrl.searchParams.get('provider') ?? '').trim();
  if (!isAllowedTileProvider(providerParam)) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Proveedor de mapa no permitido' }));
    return;
  }

  const coords = parseAndValidateTileCoords(
    providerParam,
    parsedUrl.searchParams.get('z') ?? '',
    parsedUrl.searchParams.get('x') ?? '',
    parsedUrl.searchParams.get('y') ?? '',
    parsedUrl.searchParams.get('ts') ?? ''
  );
  if (!coords.ok) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: coords.error }));
    return;
  }

  const tile = await fetchProxiedMapTile(providerParam, coords.z, coords.x, coords.y, coords.ts);
  res.statusCode = tile.status;
  res.setHeader('Content-Type', tile.contentType);
  res.setHeader('Cache-Control', tile.cacheControl);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(tile.buffer);
}
