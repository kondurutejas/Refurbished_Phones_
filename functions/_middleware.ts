import { createRemoteJWKSet, jwtVerify } from 'jose';

export interface Env {
  SITE_VISIBILITY?: 'private' | 'public';
  OWNER_SUB?: string;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  ENVIRONMENT?: string;
  LOCAL_DEV_BYPASS?: string;
  MAX_CONCURRENT_REQUESTS?: string;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

// Per-isolate sliding-window rate limiter (edge-level Cloudflare WAF rules
// should complement this in production; see wrangler.toml / owner-init.md).
const rateBuckets = new Map<string, RateBucket>();
let activeRequests = 0;

function plainErrorResponse(status: 429 | 503, retryAfterSeconds: number): Response {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${status === 429 ? 'Too Many Requests' : 'Service Unavailable'}</title></head><body><h1>Please try again shortly</h1><p>Status ${status}. Retry after ${retryAfterSeconds} seconds.</p></body></html>`,
    {
      status,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Retry-After': String(retryAfterSeconds),
        'Cache-Control': 'private, no-store',
      },
    }
  );
}

function checkRateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfter: 0 };
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    return { allowed: false, retryAfter };
  }
  return { allowed: true, retryAfter: 0 };
}

function isLocalhostRequest(request: Request): boolean {
  try {
    const url = new URL(request.url);
    return url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

export async function verifyOwnerAccess(request: Request, env: Env): Promise<{ ok: boolean; status: number; reason: string }> {
  // Localhost-only dev bypass, strictly disabled in production
  if (
    env.ENVIRONMENT !== 'production' &&
    env.LOCAL_DEV_BYPASS === 'true' &&
    isLocalhostRequest(request)
  ) {
    return { ok: true, status: 200, reason: 'local-dev-bypass' };
  }

  // Fail closed if OWNER_SUB is not configured
  if (!env.OWNER_SUB || env.OWNER_SUB.trim() === '') {
    return { ok: false, status: 403, reason: 'OWNER_SUB missing; denying everyone' };
  }

  const jwt = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!jwt) {
    return { ok: false, status: 401, reason: 'Missing Cloudflare Access JWT' };
  }

  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) {
    return { ok: false, status: 403, reason: 'Access team domain or audience not configured' };
  }

  try {
    const jwksUrl = new URL(`https://${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`);
    const JWKS = createRemoteJWKSet(jwksUrl);
    const { payload } = await jwtVerify(jwt, JWKS, {
      audience: env.ACCESS_AUD,
      issuer: `https://${env.ACCESS_TEAM_DOMAIN}`,
    });

    if (typeof payload.sub !== 'string' || payload.sub !== env.OWNER_SUB) {
      return { ok: false, status: 403, reason: 'Subject ID does not match OWNER_SUB' };
    }

    return { ok: true, status: 200, reason: 'verified-owner' };
  } catch {
    return { ok: false, status: 401, reason: 'Invalid or expired Access JWT' };
  }
}

export async function handleMiddlewareRequest(
  request: Request,
  env: Env,
  next: () => Promise<Response>
): Promise<Response> {
  const maxConcurrent = Number(env.MAX_CONCURRENT_REQUESTS ?? '200');
  if (activeRequests >= maxConcurrent) {
    return plainErrorResponse(503, 15);
  }

  activeRequests += 1;
  try {
    const url = new URL(request.url);
    const clientIp = request.headers.get('CF-Connecting-IP') ?? 'local';

    const isAuthOrEditorRoute =
      url.pathname.startsWith('/cdn-cgi/access') ||
      url.pathname.startsWith('/api/admin') ||
      url.pathname.startsWith('/api/verify');

    // Strictest rate limits on auth/editor routes
    const rateCheck = isAuthOrEditorRoute
      ? checkRateLimit(`auth:${clientIp}`, 10, 60_000)
      : checkRateLimit(`req:${clientIp}`, 120, 60_000);

    if (!rateCheck.allowed) {
      return plainErrorResponse(429, rateCheck.retryAfter);
    }

    const visibility = env.SITE_VISIBILITY ?? 'private';
    const requiresOwnerAuth = visibility !== 'public' || isAuthOrEditorRoute;

    if (requiresOwnerAuth) {
      const auth = await verifyOwnerAccess(request, env);
      if (!auth.ok) {
        return new Response(
          auth.status === 401
            ? 'Authentication required.'
            : 'Access denied.',
          {
            status: auth.status,
            headers: {
              'Content-Type': 'text/plain; charset=utf-8',
              'Cache-Control': 'private, no-store',
            },
          }
        );
      }
    }

    const response = await next();
    const headers = new Headers(response.headers);

    if (visibility !== 'public' || isAuthOrEditorRoute) {
      headers.set('Cache-Control', 'private, no-store');
    } else if (url.pathname.startsWith('/assets/')) {
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    } else {
      headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
    }

    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } finally {
    activeRequests = Math.max(0, activeRequests - 1);
  }
}

export const onRequest = async (context: {
  request: Request;
  env: Env;
  next: () => Promise<Response>;
}): Promise<Response> => {
  return handleMiddlewareRequest(context.request, context.env, context.next);
};
