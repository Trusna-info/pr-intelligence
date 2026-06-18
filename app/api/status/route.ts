import { NextResponse } from 'next/server';
import { SCHEDULE } from '@/config/schedule';
import { getAllCompanyNames } from '@/data/companies';

export const dynamic = 'force-dynamic';

export async function GET() {
  const smtpOk = Boolean(
    process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS &&
    !process.env.SMTP_USER?.includes('yourcompany'),
  );
  const companies = getAllCompanyNames();
  const recipientsConfigured = companies.filter((c) => {
    const key = c.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
    return Boolean(process.env[`RECIPIENTS_${key}`] || process.env.DEFAULT_RECIPIENTS);
  });

  return NextResponse.json({
    ok: true,
    config: {
      anthropic: Boolean(process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_API_KEY?.includes('YOUR_KEY')),
      email: smtpOk,
      blob: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      cron: Boolean(process.env.CRON_SECRET),
      twitter: Boolean(process.env.TWITTER_BEARER_TOKEN),
    },
    schedule: SCHEDULE,
    recipients: {
      configured: recipientsConfigured.length,
      total: companies.length,
      companies: recipientsConfigured,
    },
  });
}
