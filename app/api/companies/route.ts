import { NextRequest, NextResponse } from 'next/server';
import { COMPANIES, getCompany } from '@/data/companies';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    companies: COMPANIES.map((c) => ({
      name: c.name,
      keywords: c.keywords,
      feedCount: c.rssFeeds.length,
      sections: c.reportSections.map((s) => s.key),
    })),
  });
}

export async function PATCH(req: NextRequest) {
  const { name, keywords } = await req.json();
  const company = getCompany(name);
  if (!company) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  // In-memory update (persists until cold start)
  company.keywords = keywords;
  return NextResponse.json({ ok: true, name, keywords });
}
