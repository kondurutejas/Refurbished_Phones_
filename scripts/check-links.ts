import fs from 'node:fs';
import path from 'node:path';
import { CatalogSchema } from '../src/data/schema';

interface LinkCheckResult {
  phoneId: string;
  field: string;
  url: string;
  status: number | null;
  finalUrl?: string;
  ok: boolean;
  error?: string;
}

async function checkUrl(url: string): Promise<{ status: number | null; finalUrl?: string; ok: boolean; error?: string }> {
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      headers: { 'User-Agent': 'PhoneRepairComparisonLinkChecker/1.0' },
    });
    if (res.status === 405 || res.status === 403) {
      const getRes = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        headers: { 'User-Agent': 'PhoneRepairComparisonLinkChecker/1.0' },
      });
      return { status: getRes.status, finalUrl: getRes.url, ok: getRes.status >= 200 && getRes.status < 400 };
    }
    return { status: res.status, finalUrl: res.url, ok: res.status >= 200 && res.status < 400 };
  } catch (err) {
    return { status: null, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

async function main() {
  const dataPath = path.resolve(process.cwd(), 'src/data/phones.json');
  const phones = CatalogSchema.parse(JSON.parse(fs.readFileSync(dataPath, 'utf-8')));

  const checks: Array<{ phoneId: string; field: string; url: string }> = [];
  for (const p of phones) {
    checks.push({ phoneId: p.id, field: 'grade.sourceUrl', url: p.grade.sourceUrl });
    checks.push({ phoneId: p.id, field: 'grade.listUrl', url: p.grade.listUrl });
    checks.push({ phoneId: p.id, field: 'grade.methodologyUrl', url: p.grade.methodologyUrl });
    if (p.grade.provisionalUrl) checks.push({ phoneId: p.id, field: 'grade.provisionalUrl', url: p.grade.provisionalUrl });
    if (p.grade.history) checks.push({ phoneId: p.id, field: 'grade.history.sourceUrl', url: p.grade.history.sourceUrl });
    checks.push({ phoneId: p.id, field: 'battery.sourceUrl', url: p.battery.sourceUrl });
    if (p.battery.listingUrl) checks.push({ phoneId: p.id, field: 'battery.listingUrl', url: p.battery.listingUrl });
    checks.push({ phoneId: p.id, field: 'tools.sourceUrl', url: p.tools.sourceUrl });
    if (p.tools.pdfUrl) checks.push({ phoneId: p.id, field: 'tools.pdfUrl', url: p.tools.pdfUrl });
  }

  const results: LinkCheckResult[] = [];
  for (const item of checks) {
    const res = await checkUrl(item.url);
    results.push({ ...item, ...res });
    const badge = res.ok ? '✅' : '⚠️';
    console.log(`${badge} [${item.phoneId}] ${item.field}: ${res.status ?? res.error} (${item.url})`);
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\nChecked ${results.length} URLs: ${results.length - failed.length} reachable, ${failed.length} failed/blocked.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
