/**
 * POST /api/generate-report
 * Runs the agent, classifies articles into report sections, builds .docx.
 * Returns the file as a download OR JSON preview.
 *
 * Body: { company: "GSK", download?: boolean }
 */

import Anthropic from '@anthropic-ai/sdk';
import { NextRequest, NextResponse } from 'next/server';
import { getCompany } from '@/data/companies';
import { runAgentLoop } from '@/lib/agent/agent';
import { dedupeArticles } from '@/lib/agent/dedupe';
import { rankArticles, writeExecutiveSummary } from '@/lib/agent/rank';
import { applyFreshness, getLookbackHours } from '@/lib/freshness';
import { applySourceFilters } from '@/lib/filters';
import { classifyArticlesForReport } from '@/lib/report/classifier';
import { buildDocxReport } from '@/lib/report/docx-builder';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 300;

const DEFAULT_MODEL = 'claude-haiku-4-5-20251001';

export async function POST(req: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'ANTHROPIC_API_KEY not set' }, { status: 500 });

  let body: { company?: string; download?: boolean; rankedArticles?: import('@/lib/types').Article[] };
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const company = getCompany(body.company ?? '');
  if (!company) return NextResponse.json({ error: `Unknown company: ${body.company}` }, { status: 404 });

  const client = new Anthropic({ apiKey });
  const model  = process.env.ANTHROPIC_MODEL ?? DEFAULT_MODEL;
  const lookbackHours = getLookbackHours();
  const download = body.download !== false;

  try {
    let ranked: import('@/lib/types').Article[];
    let trace: string[] = [];
    let gatherStats = { gathered: 0, deduped: 0, filtered: 0 };

    if (Array.isArray(body.rankedArticles) && body.rankedArticles.length > 0) {
      // Use pre-ranked articles from client cache — skip the 2-3 min agent loop
      ranked = body.rankedArticles;
    } else {
      // Full pipeline: agent loop → dedupe → freshness → source filters → rank
      const { articles: gathered, trace: t } = await runAgentLoop(client, model, company);
      trace = t;
      const deduped = dedupeArticles(gathered);
      const { kept: fresh } = applyFreshness(deduped, lookbackHours);
      const { kept: filtered } = applySourceFilters(fresh, company.name);
      ranked = await rankArticles(client, model, company.name, company.keywords, filtered);
      gatherStats = { gathered: gathered.length, deduped: deduped.length, filtered: filtered.length };
    }

    // Executive summary
    const executiveSummary = await writeExecutiveSummary(client, model, company.name, ranked);

    // Classify into report sections + categories
    const classified = await classifyArticlesForReport(client, model, company, ranked);

    // Build docx
    const dateStr = new Date().toLocaleDateString('en-US', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    });
    const docxBuffer = await buildDocxReport({ company, articles: classified, executiveSummary, dateStr });

    if (download) {
      const filename = `${company.name}_Report_${new Date().toISOString().slice(0, 10)}.docx`;
      return new NextResponse(new Uint8Array(docxBuffer), {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'Content-Disposition': `attachment; filename="${filename}"`,
        },
      });
    }

    return NextResponse.json({
      company: company.name,
      executiveSummary,
      articleCount: classified.length,
      trace,
      stats: { ...gatherStats, ranked: ranked.length },
    });

  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed' }, { status: 500 });
  }
}
