/**
 * POST /api/send-email
 * Sends HTML email + attaches Word .docx report.
 * HTML format: Georgia serif, cream bg, keyword highlighting, age badges.
 */

import nodemailer from 'nodemailer';
import { NextRequest, NextResponse } from 'next/server';
import type { Article } from '@/lib/types';
import { getLookbackHours } from '@/lib/freshness';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

function escHtml(s: string) {
  return (s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function highlightKeywords(text: string, keywords: string[]): string {
  let out = escHtml(text);
  for (const k of keywords) {
    if (!k) continue;
    const re = new RegExp(`\\b(${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\b`, 'gi');
    out = out.replace(re, '<mark style="background:#FFF4D6;padding:0 2px;">$1</mark>');
  }
  return out;
}

function buildHtml(opts: {
  company: string;
  executiveSummary: string;
  articles: Article[];
  keywords: string[];
  slotLabel?: string;
  isEmpty?: boolean;
}): string {
  const dateStr = new Date().toLocaleString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });

  const emptyBanner = opts.isEmpty ? `
    <div style="padding:16px;background:#FAF7F2;border-left:4px solid #C9A961;margin-bottom:24px;font-family:Georgia,serif;color:#0A2540;">
      <strong>No significant news in the last ${getLookbackHours()} hours.</strong><br/>
      This is your scheduled briefing — keeping you in the loop even on quiet days.
    </div>` : '';

  const rows = opts.articles.slice(0, 30).map((a) => {
    const ageBadge = a.undated
      ? `<span style="font-size:11px;color:#6B7280;background:#F4EFE6;padding:2px 6px;border-radius:3px;margin-left:6px;">undated</span>`
      : (a.ageHours != null && a.ageHours < 24)
        ? `<span style="font-size:11px;color:#0F7B5F;background:#E7F4EE;padding:2px 6px;border-radius:3px;margin-left:6px;">${Math.round(a.ageHours)}h ago</span>`
        : '';

    const srcLabel = a.sourceType === 'google_news'
      ? `${escHtml(a.source)} via Google News`
      : a.sourceType === 'scrape' ? `${escHtml(a.source)} (scraped)` : escHtml(a.source);

    const srcBadge = `<span style="font-size:11px;color:#0A2540;background:#E5DFD3;padding:2px 6px;border-radius:3px;">${srcLabel}</span>`;

    const dateDisplay = a.publishedAt
      ? new Date(a.publishedAt).toLocaleString('en-US', { month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit' })
      : '';

    return `
      <tr><td style="padding:16px 0;border-bottom:1px solid #E5DFD3;">
        <div style="margin-bottom:6px;">${srcBadge}${ageBadge}</div>
        <a href="${escHtml(a.link)}" style="font-family:Georgia,serif;font-size:17px;color:#0A2540;font-weight:600;text-decoration:none;line-height:1.4;">
          ${highlightKeywords(a.title, opts.keywords)}
        </a>
        ${a.author ? `<div style="font-family:Georgia,serif;font-size:12px;color:#6B7280;margin-top:4px;">by ${escHtml(a.author)}${dateDisplay ? ' · ' + escHtml(dateDisplay) : ''}</div>` : (dateDisplay ? `<div style="font-family:Georgia,serif;font-size:12px;color:#6B7280;margin-top:4px;">${escHtml(dateDisplay)}</div>` : '')}
        ${a.whyPicked ? `<div style="font-family:Georgia,serif;font-size:14px;color:#1A1A1A;margin-top:8px;line-height:1.5;border-left:2px solid #C9A961;padding-left:10px;font-style:italic;">${escHtml(a.whyPicked)}</div>` : ''}
        ${a.snippet ? `<div style="font-family:Georgia,serif;font-size:13px;color:#6B7280;margin-top:8px;line-height:1.45;">${highlightKeywords((a.snippet ?? '').slice(0,400), opts.keywords)}${(a.snippet?.length ?? 0) > 400 ? '…' : ''}</div>` : ''}
      </td></tr>`;
  }).join('');

  return `<!doctype html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#FAF7F2;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF7F2;padding:24px 0;">
    <tr><td align="center">
      <table role="presentation" width="640" cellpadding="0" cellspacing="0"
        style="background:#FFFFFF;border:1px solid #E5DFD3;border-radius:6px;padding:36px;max-width:640px;">
        <tr><td>
          <div style="font-family:Georgia,serif;font-size:13px;color:#6B7280;letter-spacing:1px;text-transform:uppercase;margin-bottom:6px;">
            PR Intelligence · ${escHtml(opts.slotLabel ?? 'Daily Brief')}
          </div>
          <h1 style="font-family:Georgia,serif;font-size:28px;color:#0A2540;margin:0 0 4px 0;">${escHtml(opts.company)} — Daily Brief</h1>
          <div style="font-family:Georgia,serif;font-size:14px;color:#6B7280;margin-bottom:24px;">${dateStr}</div>
          ${emptyBanner}
          ${opts.executiveSummary ? `
          <div style="font-family:Georgia,serif;font-size:15px;color:#1A1A1A;line-height:1.6;padding:16px;background:#FAF7F2;border-left:3px solid #C9A961;margin-bottom:24px;">
            ${escHtml(opts.executiveSummary)}
          </div>` : ''}
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
          <div style="font-family:Georgia,serif;font-size:12px;color:#6B7280;margin-top:32px;padding-top:16px;border-top:1px solid #E5DFD3;">
            Generated by PR Intelligence · ${opts.articles.length} article${opts.articles.length !== 1 ? 's' : ''} · last ${getLookbackHours()} hours
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

export async function POST(req: NextRequest) {
  let body: {
    to?: string; cc?: string; company?: string;
    articles?: Article[]; keywords?: string[];
    executiveSummary?: string; slotLabel?: string;
    isEmpty?: boolean; docxBuffer?: number[];
  };
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  if (!body.to || !body.company || !Array.isArray(body.articles)) {
    return NextResponse.json({ error: 'to, company, articles required' }, { status: 400 });
  }

  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM ?? user;
  const port = Number(process.env.SMTP_PORT ?? 587);
  if (!host || !user || !pass || !from) {
    return NextResponse.json({ error: 'SMTP_* env vars not configured' }, { status: 500 });
  }

  const transport = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
  const html = buildHtml({
    company: body.company, executiveSummary: body.executiveSummary ?? '',
    articles: body.articles, keywords: body.keywords ?? [],
    slotLabel: body.slotLabel, isEmpty: body.isEmpty,
  });

  const mailOpts: nodemailer.SendMailOptions = {
    from, to: body.to, cc: body.cc,
    subject: `${body.company} — Daily Brief · ${new Date().toLocaleDateString('en-US')}`,
    html,
  };

  // Attach docx if provided
  if (body.docxBuffer) {
    mailOpts.attachments = [{
      filename: `${body.company}_Report_${new Date().toISOString().slice(0, 10)}.docx`,
      content: Buffer.from(body.docxBuffer),
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    }];
  }

  try {
    const info = await transport.sendMail(mailOpts);
    return NextResponse.json({ ok: true, messageId: info.messageId });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'send failed' }, { status: 500 });
  }
}
