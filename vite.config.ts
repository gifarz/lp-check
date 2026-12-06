import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

interface CacheEntry {
  status: number;
  body: string;
  endpoint: string;
  mode: 'pro' | 'keyless';
  timestamp: number;
}

const KEYLESS_COMPATIBLE_PREFIXES = [
  '/v1/global-metrics/quotes/latest',
  '/v3/fear-and-greed/latest',
  '/v3/fear-and-greed/historical',
  '/v3/index/cmc100-latest',
  '/v3/index/cmc20-latest',
  '/v3/cryptocurrency/listings/latest',
  '/v2/simple/price',
  '/v4/dex/spot-pairs/latest',
  '/v4/dex/pairs/quotes/latest',
];

function cmcApiProxyPlugin(envKey: string): Plugin {
  const cache = new Map<string, CacheEntry>();
  const CACHE_TTL_MS = 45_000;

  return {
    name: 'cmc-api-proxy',
    configureServer(server) {
      server.middlewares.use('/api/cmc', async (req, res, next) => {
        if (!req.url) return next();

        if (req.url === '/health' || req.url.startsWith('/health?')) {
          const userKey = req.headers['x-user-cmc-key'];
          const hasUserKey = typeof userKey === 'string' && userKey.trim().length > 8;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              ok: true,
              hasEnvKey: Boolean(envKey && envKey.trim().length > 8),
              hasUserKey,
              mode: envKey || hasUserKey ? 'pro' : 'keyless',
            })
          );
          return;
        }

        const start = Date.now();
        const headerKey = req.headers['x-user-cmc-key'];
        const apiKey =
          (typeof headerKey === 'string' && headerKey.trim()) ||
          (envKey && envKey.trim()) ||
          '';

        const cleanPath = req.url.startsWith('/') ? req.url : `/${req.url}`;
        const pathOnly = cleanPath.split('?')[0];
        const usePro = apiKey.length > 0;
        const canUseKeyless = KEYLESS_COMPATIBLE_PREFIXES.some((p) => pathOnly.startsWith(p));

        if (!usePro && !canUseKeyless) {
          res.statusCode = 401;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              status: {
                error_code: 401,
                error_message:
                  'This endpoint requires a CoinMarketCap API key. Add your key in the API Settings drawer or .env.local.',
              },
              _meta: {
                endpoint: `https://pro-api.coinmarketcap.com${cleanPath}`,
                mode: 'keyless',
                latencyMs: Date.now() - start,
                cached: false,
              },
            })
          );
          return;
        }

        const mode: 'pro' | 'keyless' = usePro ? 'pro' : 'keyless';
        const targetUrl = usePro
          ? `https://pro-api.coinmarketcap.com${cleanPath}`
          : `https://pro-api.coinmarketcap.com/public-api${cleanPath}`;

        const cacheKey = `${mode}:${targetUrl}`;
        const existing = cache.get(cacheKey);
        if (existing && Date.now() - existing.timestamp < CACHE_TTL_MS) {
          res.statusCode = existing.status;
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('X-CMC-Endpoint', existing.endpoint);
          res.setHeader('X-CMC-Mode', existing.mode);
          res.setHeader('X-CMC-Cached', 'true');
          res.setHeader('X-CMC-Latency-Ms', '1');
          res.end(existing.body);
          return;
        }

        try {
          const headers: Record<string, string> = {
            Accept: 'application/json',
          };
          if (usePro) {
            headers['X-CMC_PRO_API_KEY'] = apiKey;
          }

          const upstream = await fetch(targetUrl, { headers });
          const rawText = await upstream.text();
          const latencyMs = Date.now() - start;

          if (upstream.ok) {
            cache.set(cacheKey, {
              status: upstream.status,
              body: rawText,
              endpoint: targetUrl,
              mode,
              timestamp: Date.now(),
            });
          }

          res.statusCode = upstream.status;
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('X-CMC-Endpoint', targetUrl);
          res.setHeader('X-CMC-Mode', mode);
          res.setHeader('X-CMC-Cached', 'false');
          res.setHeader('X-CMC-Latency-Ms', String(latencyMs));
          res.end(rawText);
        } catch (err) {
          const latencyMs = Date.now() - start;
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('X-CMC-Endpoint', targetUrl);
          res.setHeader('X-CMC-Mode', mode);
          res.setHeader('X-CMC-Latency-Ms', String(latencyMs));
          res.end(
            JSON.stringify({
              status: {
                error_code: 502,
                error_message: err instanceof Error ? err.message : 'Failed to reach CoinMarketCap API',
              },
            })
          );
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const cmcKey = env.CMC_API_KEY || process.env.CMC_API_KEY || '';

  return {
    plugins: [react(), tailwindcss(), cmcApiProxyPlugin(cmcKey)],
    server: {
      port: 5173,
      strictPort: false,
    },
  };
});
