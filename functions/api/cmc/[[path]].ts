interface Env {
  CMC_API_KEY?: string;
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

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env, params } = context;
  const url = new URL(request.url);
  const pathSegments = Array.isArray(params.path)
    ? params.path
    : params.path
      ? [params.path]
      : [];
  const subPath = '/' + pathSegments.join('/');
  const cleanPath = subPath + url.search;

  if (subPath === '/health') {
    const userKey = request.headers.get('x-user-cmc-key') || '';
    const hasEnvKey = Boolean(env.CMC_API_KEY && env.CMC_API_KEY.trim().length > 8);
    const hasUserKey = userKey.trim().length > 8;
    return new Response(
      JSON.stringify({
        ok: true,
        hasEnvKey,
        hasUserKey,
        mode: hasEnvKey || hasUserKey ? 'pro' : 'keyless',
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  const start = Date.now();
  const userKey = (request.headers.get('x-user-cmc-key') || '').trim();
  const envKey = (env.CMC_API_KEY || '').trim();
  const apiKey = userKey || envKey;
  const usePro = apiKey.length > 0;
  const canUseKeyless = KEYLESS_COMPATIBLE_PREFIXES.some((p) => subPath.startsWith(p));

  if (!usePro && !canUseKeyless) {
    return new Response(
      JSON.stringify({
        status: {
          error_code: 401,
          error_message:
            'This endpoint requires a CoinMarketCap API key. Add your key in the CMC Key drawer.',
        },
      }),
      {
        status: 401,
        headers: {
          'Content-Type': 'application/json',
          'X-CMC-Endpoint': `https://pro-api.coinmarketcap.com${cleanPath}`,
          'X-CMC-Mode': 'keyless',
          'X-CMC-Cached': 'false',
          'X-CMC-Latency-Ms': String(Date.now() - start),
        },
      }
    );
  }

  const mode = usePro ? 'pro' : 'keyless';
  const targetUrl = usePro
    ? `https://pro-api.coinmarketcap.com${cleanPath}`
    : `https://pro-api.coinmarketcap.com/public-api${cleanPath}`;

  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (usePro) {
      headers['X-CMC_PRO_API_KEY'] = apiKey;
    }

    const upstream = await fetch(targetUrl, {
      headers,
      cf: { cacheTtl: 45, cacheEverything: true },
    });
    const rawText = await upstream.text();
    const latencyMs = Date.now() - start;

    return new Response(rawText, {
      status: upstream.status,
      headers: {
        'Content-Type': 'application/json',
        'X-CMC-Endpoint': targetUrl,
        'X-CMC-Mode': mode,
        'X-CMC-Cached': 'false',
        'X-CMC-Latency-Ms': String(latencyMs),
        'Cache-Control': 'public, max-age=45',
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        status: {
          error_code: 502,
          error_message: err instanceof Error ? err.message : 'Failed to reach CoinMarketCap API',
        },
      }),
      {
        status: 502,
        headers: {
          'Content-Type': 'application/json',
          'X-CMC-Endpoint': targetUrl,
          'X-CMC-Mode': mode,
          'X-CMC-Latency-Ms': String(Date.now() - start),
        },
      }
    );
  }
};
