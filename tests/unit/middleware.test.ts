import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleMiddlewareRequest, type Env } from '../../functions/_middleware';

vi.mock('jose', () => ({
  createRemoteJWKSet: vi.fn(() => 'mock-jwks'),
  jwtVerify: vi.fn(async (token: string) => {
    if (token === 'owner-token') {
      return { payload: { sub: 'owner-sub-123' } };
    }
    if (token === 'other-user-token') {
      return { payload: { sub: 'other-sub-999' } };
    }
    throw new Error('invalid token');
  }),
}));

const okNext = async () =>
  new Response('OK', { status: 200, headers: { 'Content-Type': 'text/plain' } });

describe('Cloudflare Pages middleware access control and caching', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const basePrivateEnv: Env = {
    SITE_VISIBILITY: 'private',
    OWNER_SUB: 'owner-sub-123',
    ACCESS_TEAM_DOMAIN: 'example.cloudflareaccess.com',
    ACCESS_AUD: 'aud-123',
    ENVIRONMENT: 'production',
  };

  it('denies everyone when OWNER_SUB is missing', async () => {
    const req = new Request('https://example.pages.dev/', {
      headers: { 'Cf-Access-Jwt-Assertion': 'owner-token', 'CF-Connecting-IP': '10.0.0.1' },
    });
    const res = await handleMiddlewareRequest(
      req,
      { ...basePrivateEnv, OWNER_SUB: undefined },
      okNext
    );
    expect(res.status).toBe(403);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
  });

  it('returns 401 when signed-out (no JWT) in private mode', async () => {
    const req = new Request('https://example.pages.dev/data/phones.json', {
      headers: { 'CF-Connecting-IP': '10.0.0.2' },
    });
    const res = await handleMiddlewareRequest(req, basePrivateEnv, okNext);
    expect(res.status).toBe(401);
  });

  it('returns 403 for another authenticated account', async () => {
    const req = new Request('https://example.pages.dev/', {
      headers: { 'Cf-Access-Jwt-Assertion': 'other-user-token', 'CF-Connecting-IP': '10.0.0.3' },
    });
    const res = await handleMiddlewareRequest(req, basePrivateEnv, okNext);
    expect(res.status).toBe(403);
  });

  it('allows owner with valid JWT and sets private, no-store', async () => {
    const req = new Request('https://example.pages.dev/', {
      headers: { 'Cf-Access-Jwt-Assertion': 'owner-token', 'CF-Connecting-IP': '10.0.0.4' },
    });
    const res = await handleMiddlewareRequest(req, basePrivateEnv, okNext);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
  });

  it('allows public pages in public mode with immutable cache on /assets/, while keeping /api/verify owner-only', async () => {
    const publicEnv: Env = { ...basePrivateEnv, SITE_VISIBILITY: 'public' };
    const assetReq = new Request('https://example.pages.dev/assets/app-abc123.js', {
      headers: { 'CF-Connecting-IP': '10.0.0.5' },
    });
    const assetRes = await handleMiddlewareRequest(assetReq, publicEnv, okNext);
    expect(assetRes.status).toBe(200);
    expect(assetRes.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');

    const editorReq = new Request('https://example.pages.dev/api/verify', {
      headers: { 'CF-Connecting-IP': '10.0.0.5' },
    });
    const editorRes = await handleMiddlewareRequest(editorReq, publicEnv, okNext);
    expect(editorRes.status).toBe(401);
  });

  it('rate-limits repeated auth/editor hits with 429 and Retry-After', async () => {
    const publicEnv: Env = { ...basePrivateEnv, SITE_VISIBILITY: 'public' };
    let lastRes: Response | null = null;
    for (let i = 0; i < 12; i++) {
      const req = new Request('https://example.pages.dev/api/verify', {
        headers: { 'CF-Connecting-IP': '10.0.0.99' },
      });
      lastRes = await handleMiddlewareRequest(req, publicEnv, okNext);
    }
    expect(lastRes?.status).toBe(429);
    expect(lastRes?.headers.get('Retry-After')).toBeTruthy();
    expect(await lastRes?.text()).toContain('Please try again shortly');
  });
});
