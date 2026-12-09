import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { handleMiddlewareRequest, type Env } from '../functions/_middleware';

const distDir = path.resolve(process.cwd(), 'dist');
const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'));

const env: Env = {
  SITE_VISIBILITY: 'public',
  OWNER_SUB: 'owner-sub-loadtest',
  ENVIRONMENT: 'staging',
  MAX_CONCURRENT_REQUESTS: '120',
};

function createServer() {
  return http.createServer(async (req, res) => {
    const url = `http://127.0.0.1${req.url ?? '/'}`;
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (typeof v === 'string') headers.set(k, v);
    }
    const webReq = new Request(url, { method: req.method, headers });

    const webRes = await handleMiddlewareRequest(webReq, env, async () => {
      return new Response(indexHtml, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    });

    res.statusCode = webRes.status;
    webRes.headers.forEach((v, k) => res.setHeader(k, v));
    const buf = Buffer.from(await webRes.arrayBuffer());
    res.end(buf);
  });
}

async function runBatch(
  baseUrl: string,
  batchId: number,
  concurrency: number,
  durationMs: number,
  mixBlocked: boolean
) {
  const start = Date.now();
  const latencies: number[] = [];
  let okCount = 0;
  let rateLimitedCount = 0;
  let overloadedCount = 0;
  let blockedAuthCount = 0;
  let otherErrCount = 0;
  let reqCounter = 0;

  async function worker() {
    while (Date.now() - start < durationMs) {
      const idx = reqCounter++;
      const isBlockedHit = mixBlocked && idx % 5 === 0;
      const targetPath = isBlockedHit ? '/api/verify' : '/';
      // Unique simulated client IPs per batch for public traffic; single IP for blocked auth probe
      const ip = isBlockedHit
        ? '198.51.100.10'
        : `10.${batchId}.${Math.floor(idx / 250) % 250}.${idx % 250}`;
      const t0 = performance.now();
      try {
        const res = await fetch(`${baseUrl}${targetPath}`, {
          headers: { 'CF-Connecting-IP': ip },
        });
        const dt = performance.now() - t0;
        latencies.push(dt);
        if (res.status === 200) okCount++;
        else if (res.status === 401 || res.status === 403) blockedAuthCount++;
        else if (res.status === 429) rateLimitedCount++;
        else if (res.status === 503) overloadedCount++;
        else otherErrCount++;
      } catch {
        otherErrCount++;
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const elapsedSec = (Date.now() - start) / 1000;
  latencies.sort((a, b) => a - b);
  const p50 = latencies[Math.floor(latencies.length * 0.5)] ?? 0;
  const p95 = latencies[Math.floor(latencies.length * 0.95)] ?? 0;
  const p99 = latencies[Math.floor(latencies.length * 0.99)] ?? 0;
  const total = latencies.length;
  const rps = total / elapsedSec;

  return {
    concurrency,
    total,
    rps: Math.round(rps),
    p50Ms: Number(p50.toFixed(2)),
    p95Ms: Number(p95.toFixed(2)),
    p99Ms: Number(p99.toFixed(2)),
    okCount,
    blockedAuthCount,
    rateLimitedCount,
    overloadedCount,
    otherErrCount,
  };
}

async function main() {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  console.log('=== LOCAL LOAD TEST (NOT VERIFIED PRODUCTION CAPACITY) ===');
  const baseline = await runBatch(baseUrl, 1, 5, 1000, false);
  console.log('Baseline (c=5):', baseline);

  const ramp25 = await runBatch(baseUrl, 2, 25, 1000, true);
  console.log('Ramp (c=25, mixed auth+blocked):', ramp25);

  const ramp80 = await runBatch(baseUrl, 3, 80, 1000, true);
  console.log('Ramp (c=80, mixed auth+blocked):', ramp80);

  const spike150 = await runBatch(baseUrl, 4, 150, 1000, true);
  console.log('Spike (c=150, > MAX_CONCURRENT_REQUESTS=120):', spike150);

  const recovery = await runBatch(baseUrl, 5, 10, 1000, false);
  console.log('Recovery (c=10):', recovery);

  server.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
