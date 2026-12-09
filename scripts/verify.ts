import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { CatalogSchema, type PhoneRecord } from '../src/data/schema';

interface ExtractedGuideTool {
  name: string;
  optional: boolean;
}

interface VerificationDraft {
  id: string;
  model: string;
  checkedAt: string;
  devicePage: {
    url: string;
    status: number | null;
    score: number | null;
    rubricVersion: string | null;
    provisional: boolean | null;
    error?: string;
  };
  guidePage: {
    url: string;
    canonicalUrl: string | null;
    guideId: number | null;
    status: number | null;
    lastUpdated: string | null;
    tools: ExtractedGuideTool[];
    error?: string;
  };
  diffs: string[];
}

const USER_AGENT = 'PhoneRepairComparisonVerifier/1.0 (+https://ifixit.com)';

async function fetchHtml(url: string): Promise<{ status: number; html: string; finalUrl: string }> {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
    redirect: 'follow',
  });
  const html = await res.text();
  return { status: res.status, html, finalUrl: res.url };
}

function extractDeviceInfo(html: string): {
  score: number | null;
  rubricVersion: string | null;
  provisional: boolean | null;
} {
  const $ = cheerio.load(html);
  const bodyText = $('body').text();

  let score: number | null = null;
  const scoreMatch = bodyText.match(/Repairability\s*Score[:\s]*(\d+(?:\.\d+)?)\s*(?:\/\s*10|out of 10)/i)
    ?? bodyText.match(/(\d+)\s*\/\s*10/);
  if (scoreMatch) {
    score = Number(scoreMatch[1]);
  }

  let rubricVersion: string | null = null;
  const rubricMatch = bodyText.match(/rubric\s*(v\d+\.\d+)/i)
    ?? html.match(/Repairability_Scoring_Rubric_(v\d+\.\d+)/i);
  if (rubricMatch) {
    rubricVersion = rubricMatch[1].toLowerCase();
  }

  const provisional = /provisional/i.test(
    $('[class*="provisional"], [class*="score"], main').text()
  );

  return { score, rubricVersion, provisional };
}

function extractGuideInfo(html: string, finalUrl: string): {
  canonicalUrl: string | null;
  guideId: number | null;
  lastUpdated: string | null;
  tools: ExtractedGuideTool[];
} {
  const $ = cheerio.load(html);
  const canonicalUrl = $('link[rel="canonical"]').attr('href') ?? finalUrl;

  let guideId: number | null = null;
  const idMatch = canonicalUrl.match(/\/(\d+)(?:$|[?#])/);
  if (idMatch) {
    guideId = Number(idMatch[1]);
  }

  let lastUpdated: string | null = null;
  const timeEl = $('time[datetime]').first().attr('datetime');
  if (timeEl && /^\d{4}-\d{2}-\d{2}/.test(timeEl)) {
    lastUpdated = timeEl.slice(0, 10);
  }

  const tools: ExtractedGuideTool[] = [];
  $('.tools-list li, [data-testid="tools-list"] li, .guide-tools li').each((_, el) => {
    const rawText = $(el).text().replace(/\s+/g, ' ').trim();
    if (!rawText) return;
    const optional = /\(optional\)/i.test(rawText) || $(el).find('.optional').length > 0;
    const name = rawText.replace(/\s*\(optional\)\s*/i, '').trim();
    if (name) {
      tools.push({ name, optional });
    }
  });

  return { canonicalUrl, guideId, lastUpdated, tools };
}

async function verifyPhone(phone: PhoneRecord): Promise<VerificationDraft> {
  const checkedAt = new Date().toISOString().slice(0, 10);
  const diffs: string[] = [];

  const draft: VerificationDraft = {
    id: phone.id,
    model: phone.model,
    checkedAt,
    devicePage: {
      url: phone.grade.sourceUrl,
      status: null,
      score: null,
      rubricVersion: null,
      provisional: null,
    },
    guidePage: {
      url: phone.tools.sourceUrl,
      canonicalUrl: null,
      guideId: null,
      status: null,
      lastUpdated: null,
      tools: [],
    },
    diffs,
  };

  try {
    const dev = await fetchHtml(phone.grade.sourceUrl);
    draft.devicePage.status = dev.status;
    if (dev.status >= 200 && dev.status < 300) {
      const info = extractDeviceInfo(dev.html);
      draft.devicePage.score = info.score;
      draft.devicePage.rubricVersion = info.rubricVersion;
      draft.devicePage.provisional = info.provisional;

      if (info.score !== null && info.score !== phone.grade.value) {
        diffs.push(`GRADE_CHANGED: stored=${phone.grade.value}, fetched=${info.score}`);
      }
      if (info.rubricVersion && info.rubricVersion !== phone.grade.rubricVersion) {
        diffs.push(`RUBRIC_CHANGED: stored=${phone.grade.rubricVersion}, fetched=${info.rubricVersion}`);
      }
      if (info.provisional !== null && info.provisional !== phone.grade.provisional) {
        diffs.push(`PROVISIONAL_CHANGED: stored=${phone.grade.provisional}, fetched=${info.provisional}`);
      }
      if (phone.grade.confirmed === false && info.score === null) {
        diffs.push('UNCONFIRMED_GRADE: could not extract score from device page HTML');
      }
    } else {
      draft.devicePage.error = `HTTP ${dev.status}`;
      diffs.push(`DEVICE_PAGE_HTTP_${dev.status}`);
    }
  } catch (err) {
    draft.devicePage.error = err instanceof Error ? err.message : String(err);
    diffs.push(`DEVICE_PAGE_ERROR: ${draft.devicePage.error}`);
  }

  try {
    const guide = await fetchHtml(phone.tools.sourceUrl);
    draft.guidePage.status = guide.status;
    if (guide.status >= 200 && guide.status < 300) {
      const gInfo = extractGuideInfo(guide.html, guide.finalUrl);
      draft.guidePage.canonicalUrl = gInfo.canonicalUrl;
      draft.guidePage.guideId = gInfo.guideId;
      draft.guidePage.lastUpdated = gInfo.lastUpdated;
      draft.guidePage.tools = gInfo.tools;

      if (gInfo.guideId && gInfo.guideId !== phone.tools.guideId) {
        diffs.push(`GUIDE_ID_MISMATCH: stored=${phone.tools.guideId}, fetched=${gInfo.guideId}`);
      }
      if (gInfo.tools.length > 0) {
        const fetchedReq = gInfo.tools.filter((t) => !t.optional).map((t) => t.name);
        const fetchedOpt = gInfo.tools.filter((t) => t.optional).map((t) => t.name);
        if (JSON.stringify(fetchedReq) !== JSON.stringify(phone.tools.required)) {
          diffs.push(`REQUIRED_TOOLS_DIFF: fetched=${JSON.stringify(fetchedReq)}`);
        }
        if (JSON.stringify(fetchedOpt) !== JSON.stringify(phone.tools.optional)) {
          diffs.push(`OPTIONAL_TOOLS_DIFF: fetched=${JSON.stringify(fetchedOpt)}`);
        }
      }
    } else {
      draft.guidePage.error = `HTTP ${guide.status}`;
      diffs.push(`GUIDE_PAGE_HTTP_${guide.status}`);
    }
  } catch (err) {
    draft.guidePage.error = err instanceof Error ? err.message : String(err);
    diffs.push(`GUIDE_PAGE_ERROR: ${draft.guidePage.error}`);
  }

  return draft;
}

async function main() {
  const dataPath = path.resolve(process.cwd(), 'src/data/phones.json');
  const parsed = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
  const phones = CatalogSchema.parse(parsed);

  const drafts: VerificationDraft[] = [];
  for (const phone of phones) {
    console.log(`Verifying ${phone.model} (${phone.id})...`);
    const draft = await verifyPhone(phone);
    drafts.push(draft);
    console.log(`  Device HTTP: ${draft.devicePage.status ?? 'ERR'}, Guide HTTP: ${draft.guidePage.status ?? 'ERR'}`);
    if (draft.diffs.length > 0) {
      console.log(`  Diffs/Flags:`);
      for (const d of draft.diffs) {
        console.log(`    - ${d}`);
      }
    } else {
      console.log(`  No diffs detected.`);
    }
  }

  const outDir = path.resolve(process.cwd(), 'scripts/output');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'verify-draft.json');
  fs.writeFileSync(outPath, JSON.stringify(drafts, null, 2));
  console.log(`\nWrote verification draft (approved records untouched) to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
