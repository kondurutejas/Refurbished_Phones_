/**
 * POST /api/compare  — body: { a: {id, ageMonths, batteryHealth?}, b: {...}, usage }
 * GET  /api/compare  — the list of phones the engine knows.
 *
 * Runs behind functions/_middleware.ts (access control, rate limits).
 */
import { CompareInputError, REFURB_SPECS, handleCompareBody } from '../../src/lib/refurbEngine';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });

export const onRequestGet = async (): Promise<Response> => json({ phones: REFURB_SPECS });

export const onRequestPost = async (context: { request: Request }): Promise<Response> => {
  let body: unknown;
  try {
    body = await context.request.json();
  } catch {
    return json({ error: 'Body must be valid JSON' }, 400);
  }
  try {
    return json(handleCompareBody(body));
  } catch (err) {
    if (err instanceof CompareInputError) return json({ error: err.message }, 400);
    return json({ error: 'Comparison failed' }, 500);
  }
};
