# Deployment Guide — Vercel + Vercel Blob

## What this deploys

- **Next.js app** on Vercel (serverless)
- **Vercel Blob** — stores seen-URLs so same article never appears twice (14-day TTL)
- **Vercel Cron** — 8 scheduled email slots, configurable
- **No database needed** — Blob storage handles all persistence

---

## Step 1 — Push to GitHub

```bash
git init
git add .
git commit -m "initial deploy"
gh repo create pr-intelligence --private --push --source=.
# or: git remote add origin https://github.com/YOU/pr-intelligence.git && git push -u origin main
```

---

## Step 2 — Create Vercel project

1. Go to https://vercel.com/new
2. Import your GitHub repo
3. Framework: **Next.js** (auto-detected)
4. Click **Deploy** — first deploy may fail, that's fine

---

## Step 3 — Set up Vercel Blob (seen-URL storage)

1. Vercel Dashboard → your project → **Storage** tab
2. Click **Create Database** → select **Blob**
3. Name it `pr-intelligence-seen` → Create
4. Vercel automatically adds `BLOB_READ_WRITE_TOKEN` to your project env vars

That's it — the Blob store is now connected.

---

## Step 4 — Set environment variables

Vercel Dashboard → your project → **Settings** → **Environment Variables**

Add these for **Production**, **Preview**, and **Development**:

### Required
| Variable | Value |
|---|---|
| `ANTHROPIC_API_KEY` | `sk-ant-api03-...` (from console.anthropic.com) |
| `ANTHROPIC_MODEL` | `claude-haiku-4-5-20251001` |
| `CRON_SECRET` | Run `openssl rand -hex 32` → paste output |
| `PUBLIC_BASE_URL` | `https://your-project.vercel.app` |

### Email — Microsoft 365 / Outlook SMTP
| Variable | Value |
|---|---|
| `SMTP_HOST` | `smtp.office365.com` |
| `SMTP_PORT` | `587` |
| `SMTP_USER` | `you@yourcompany.com` |
| `SMTP_PASS` | Your M365 app password (see below) |
| `SMTP_FROM` | `"PR Intelligence <you@yourcompany.com>"` |

**Getting M365 App Password:**
1. Go to https://myaccount.microsoft.com
2. Security → Advanced security options → App passwords → Create
3. Use that password as `SMTP_PASS` (not your login password)

### Recipients — per company
Set these to change who gets each company's email.
**No redeploy needed** — Vercel reads them fresh on every cron hit.

| Variable | Example value |
|---|---|
| `RECIPIENTS_GSK` | `analyst@company.com` |
| `RECIPIENTS_GSK_CC` | `manager@company.com` |
| `RECIPIENTS_BEONE` | `analyst@company.com` |
| `RECIPIENTS_AMGEN` | `analyst@company.com` |
| `RECIPIENTS_OTSUKA` | `analyst@company.com` |
| `RECIPIENTS_INDIVIOR` | `analyst@company.com` |
| `RECIPIENTS_MAZDA` | `analyst@company.com` |
| `RECIPIENTS_TRANE` | `analyst@company.com` |
| `DEFAULT_RECIPIENTS` | `fallback@company.com` |

### Optional
| Variable | Purpose |
|---|---|
| `NEWSAPI_KEY` | NewsAPI.org (extra source) |
| `BING_NEWS_API_KEY` | Bing News v7 (extra source) |
| `TWITTER_BEARER_TOKEN` | Twitter/X social monitoring (GSK + BeOne) |
| `FRESHNESS_HOURS` | Lookback window in hours (default: `72`) |

---

## Step 5 — Redeploy

After adding env vars:
Vercel Dashboard → your project → **Deployments** → **Redeploy**

---

## Step 6 — Verify health

Visit: `https://your-project.vercel.app/api/health`

You'll see a JSON response showing which env vars are set and which aren't.
All `Required` items should be `true`.

---

## Step 7 — Check cron jobs registered

Vercel Dashboard → your project → **Cron Jobs** tab

You should see 8 entries with their next scheduled run times.

> ⚠️ **Vercel Pro required** for cron jobs and `maxDuration > 60s`.
> Hobby plan → upgrade to Pro ($20/mo) before crons will fire.

---

## Step 8 — Manual smoke test

Test one slot manually (replace values):

```bash
curl -H "Authorization: Bearer YOUR_CRON_SECRET" \
  "https://your-project.vercel.app/api/cron-send?slot=slot-0500-utc"
```

Response shows each company's status, article count, and email result.
Check recipient inbox for the email + .docx attachment.

---

## Changing the schedule

### Change WHEN a slot fires
Edit `vercel.json` → `crons[].schedule` (UTC cron syntax) → git push → auto-redeploys

```json
{ "path": "/api/cron-send?slot=slot-0500-utc", "schedule": "40 4 * * *" }
//                                                             min  hour (UTC)
// "40 4 * * *" fires at 04:40 UTC = 10:10 AM IST
```

### Change WHICH companies are in a slot
Edit `config/schedule.ts` → `companies: [...]` → git push

### Change WHAT TIME recipients see (IST label)
Edit `config/schedule.ts` → `istTime: "..."` → git push (label only, doesn't affect actual cron time)

### Change WHO receives emails
Update `RECIPIENTS_<COMPANY>` in Vercel env vars → takes effect on next cron run, **no redeploy needed**

---

## Vercel Blob — how seen-URL dedup works

```
Cron fires → agent gathers articles → filterUnseen() reads seen/gsk.json from Blob
→ drops already-sent URLs → ranks remaining → sends email → markSent() writes URLs back to Blob
```

- Storage key: `seen/<company-slug>.json`
- Format: `{ "https://example.com/article": 1234567890 }` (URL → timestamp)
- TTL: 14 days (URLs older than 14 days are pruned on each write)
- Fail-open: if Blob errors, sending continues (avoids blocking emails)

---

## Local development

```bash
npm install
cp .env.example .env.local
# Fill in at minimum: ANTHROPIC_API_KEY

npm run dev
# → http://localhost:3000

# Test cron locally (no CRON_SECRET needed in dev)
curl http://localhost:3000/api/cron-send?slot=slot-0500-utc

# Generate a report and download .docx
curl -X POST http://localhost:3000/api/generate-report \
  -H "Content-Type: application/json" \
  -d '{"company":"GSK","download":true}' \
  --output GSK_Report.docx
```

---

## Cost estimate

| Item | Monthly |
|---|---|
| Anthropic Haiku (16 company-runs/day) | ~$10 |
| AWS SES / Outlook SMTP | ~$0 |
| Vercel Pro | $20 |
| Vercel Blob | Free tier covers this |
| **Total** | **~$30/mo** |

Switch `ANTHROPIC_MODEL` to `claude-sonnet-4-6` for better ranking quality (~10× LLM cost).

---

## File map

```
pr-intelligence/
├── app/
│   ├── page.tsx                     ← Dashboard UI (white/purple theme)
│   └── api/
│       ├── agent-search/route.ts    ← Claude agent loop (tool-use)
│       ├── cron-send/route.ts       ← Cron entrypoint (runs full pipeline)
│       ├── generate-report/route.ts ← On-demand docx generation
│       ├── send-email/route.ts      ← HTML email + docx attachment
│       ├── companies/route.ts       ← List/edit companies
│       ├── status/route.ts          ← Dashboard config status
│       └── health/route.ts          ← Env var diagnostics
├── config/
│   └── schedule.ts                  ← ⭐ Edit slots here
├── data/
│   └── companies.ts                 ← ⭐ Edit companies/keywords/feeds here
├── lib/
│   ├── agent/
│   │   ├── agent.ts                 ← Claude tool-use loop + keyword sweep
│   │   ├── rank.ts                  ← 0.0-1.0 relevance scoring + executive summary
│   │   └── dedupe.ts                ← URL + title dedup
│   ├── report/
│   │   ├── classifier.ts            ← Assigns articles to report sections
│   │   └── docx-builder.ts          ← Word .docx generator per company
│   ├── sources/                     ← RSS, Google News, NewsAPI, Bing, scraper
│   ├── filters.ts                   ← 50+ blocked domains, 60+ stock patterns, non-US filter
│   ├── freshness.ts                 ← 72h lookback filter
│   └── seen.ts                      ← Vercel Blob seen-URL dedup
└── vercel.json                      ← ⭐ Edit cron times here
```
