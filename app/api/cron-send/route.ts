/**
 * GET /api/cron-send?slot=<slot-id>
 * Called by Vercel Cron on schedule.
 * For each company in the slot:
 *  1. Runs Claude agent loop (tool-use: RSS + Google News + scrape + keyword sweep)
 *  2. Dedupes, freshness filter, source filters (50+ blocked domains, 60+ stock patterns)
 *  3. Filters already-sent URLs (Vercel Blob, 14-day TTL)
 *  4. Claude ranks 0.0-1.0 with whyPicked reason
 *  5. Claude writes executive summary
 *  6. Claude classifies into report sections (shingles/meningitis/RSV etc.)
 *  7. Builds Word .docx in exact analyst format
 *  8. Sends HTML email + attaches .docx
 *  9. Marks URLs as seen in Blob store
 */

import Anthropic from '@anthropic-ai/sdk';
import { NextRequest, NextResponse } from 'next/server';
import { getSlot, resolveRecipients, SCHEDULE } from '@/config/schedule';
import { getCompany } from '@/data/companies';
import { runAgentLoop } from '@/lib/agent/agent';
import { dedupeArticles } from '@/lib/agent/dedupe';
import { rankArticles, writeExecutiveSummary } from '@/lib/agent/rank';
import { applyFreshness, getLookbackHours } from '@/lib/freshness';
import { applySourceFilters } from '@/lib/filters';
import { filterUnseen, markSent } from '@/lib/seen';
import { classifyArticlesForReport } from '@/lib/report/classifier';
import { buildDocxReport } from '@/lib/report/docx-builder';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 300;

const DEFAULT_MODEL = 'claude-haiku-4-5-20251001';

function verifyCronAuth(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) { console.warn('[cron] CRON_SECRET not set — endpoint is unprotected'); return true; }
  const header = req.headers.get('authorization') ?? '';
  if (header === `Bearer ${secret}`) return true;
  const token = req.nextUrl.searchParams.get('token');
  return token === secret;
}

function baseUrl(req: NextRequest): string {
  if (process.env.PUBLIC_BASE_URL) return process.env.PUBLIC_BASE_URL.replace(/\/$/, '');
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return req.nextUrl.origin;
}

export async function GET(req: NextRequest) {
  if (!verifyCronAuth(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const slotId = req.nextUrl.searchParams.get('slot');
  const slot   = getSlot(slotId);
  if (!slot) return NextResponse.json({ error: 'unknown_slot', validSlots: SCHEDULE.map((s) => s.id) }, { status: 400 });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'ANTHROPIC_API_KEY not set' }, { status: 500 });

  const client      = new Anthropic({ apiKey });
  const model       = process.env.ANTHROPIC_MODEL ?? DEFAULT_MODEL;
  const origin      = baseUrl(req);
  const lookback    = slot.lookbackHours ?? getLookbackHours();
  const startedAt   = new Date().toISOString();
  const results: Record<string, unknown>[] = [];

  for (const companyName of slot.companies) {
    const t0 = Date.now();
    const company = getCompany(companyName);
    if (!company) {
      results.push({ company: companyName, status: 'error', error: 'Not found in companies config' });
      continue;
    }

    try {
      // ── 1. Agent loop ─────────────────────────────────────────────────────
      const { articles: gathered, sourcesUsed, trace } = await runAgentLoop(client, model, company);

      // ── 2. Dedupe ─────────────────────────────────────────────────────────
      const deduped = dedupeArticles(gathered);

      // ── 3. Freshness ──────────────────────────────────────────────────────
      const { kept: fresh, stats: freshStats } = applyFreshness(deduped, lookback);

      // ── 4. Source filters ─────────────────────────────────────────────────
      const filtered = applySourceFilters(fresh, companyName);

      // ── 5. Seen-URL filter ────────────────────────────────────────────────
      const { unseen, skipped } = await filterUnseen(companyName, filtered.kept);
      const isEmpty = unseen.length === 0;

      // ── 6. Rank ───────────────────────────────────────────────────────────
      const ranked = await rankArticles(client, model, companyName, company.keywords, unseen);

      // ── 7. Executive summary ──────────────────────────────────────────────
      const executiveSummary = isEmpty
        ? `No significant ${companyName} news in the last ${lookback} hours.`
        : await writeExecutiveSummary(client, model, companyName, ranked);

      // ── 8. Classify into report sections ──────────────────────────────────
      const classified = await classifyArticlesForReport(client, model, company, ranked);

      // ── 9. Build .docx ────────────────────────────────────────────────────
      const dateStr = new Date().toLocaleDateString('en-US', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
      });
      const docxBuffer = await buildDocxReport({ company, articles: classified, executiveSummary, dateStr });

      // ── 10. Resolve recipients ────────────────────────────────────────────
      const { to, cc } = resolveRecipients(companyName);
      if (to.length === 0) {
        results.push({ company: companyName, status: 'skipped_no_recipients', articleCount: classified.length, ms: Date.now() - t0 });
        continue;
      }

      // ── 11. Send email + docx attachment ──────────────────────────────────
      const emailRes = await fetch(`${origin}/api/send-email`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          to: to.join(', '),
          cc: cc.length ? cc.join(', ') : undefined,
          company: companyName,
          articles: classified,
          keywords: company.keywords,
          executiveSummary,
          slotLabel: slot.label,
          isEmpty,
          // Pass docx as byte array (JSON serialisable)
          docxBuffer: Array.from(docxBuffer),
        }),
        cache: 'no-store',
      });

      // ── 12. Mark URLs as seen ─────────────────────────────────────────────
      if (emailRes.ok && classified.length > 0) {
        await markSent(companyName, classified.map((a) => a.link)).catch((e) =>
          console.warn(`[cron] markSent failed for ${companyName}:`, e),
        );
      }

      results.push({
        company: companyName,
        status: emailRes.ok ? 'sent' : 'email_failed',
        articleCount: classified.length,
        alreadySeenSkipped: skipped,
        droppedByDomain: filtered.droppedByDomain,
        droppedByStockPattern: filtered.droppedByStockPattern,
        droppedByNonUS: filtered.droppedByNonUS,
        droppedByStrictAllowlist: filtered.droppedByStrictAllowlist,
        droppedAsStale: freshStats.dropped,
        isEmpty,
        sourcesUsed,
        recipients: { to, cc },
        emailStatus: emailRes.status,
        ms: Date.now() - t0,
      });

    } catch (err) {
      results.push({
        company: companyName,
        status: 'error',
        error: err instanceof Error ? err.message : String(err),
        ms: Date.now() - t0,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    slot: slot.id,
    label: slot.label,
    startedAt,
    finishedAt: new Date().toISOString(),
    lookbackHours: lookback,
    results,
  });
}

export const POST = GET;
