/**
 * lib/report/classifier.ts
 * Uses Claude to assign a reportSection and reportCategory to each ranked article.
 * Called after agent-search ranking, before docx generation.
 * Batched 25 at a time to match the ranker.
 */

import Anthropic from '@anthropic-ai/sdk';
import type { Article, Company } from '@/lib/types';

const COMPANY_RULES: Record<string, string> = {
  GSK: `Assign reportSection from: top_biopharma, shingles, meningitis, rsv, influenza.
reportCategory from: brand (GSK/product directly), competitor (Pfizer/Moderna/Sanofi/Seqirus),
disease_state (clinical without brand focus), outbreak (epidemic/surge), general (industry news).
Rules: shingles/zoster→shingles | meningitis/meningococcal→meningitis | RSV→rsv |
flu/influenza→influenza | pharma business/pipeline→top_biopharma`,

  BeOne: `Assign reportSection from: new_noteworthy, beone_news, industry_policy, competitor_news,
hematology, solid_tumor, general_oncology, china_biotech.
reportCategory: brand (BeOne/BeiGene/Brukinsa/Tevimbra directly), competitor (Imbruvica/Calquence/Keytruda/AbbVie),
general (cancer/oncology industry). CLL/SLL/lymphoma→hematology | NSCLC/solid tumors→solid_tumor |
oncology news→general_oncology | China→china_biotech | BeOne PR→beone_news |
top-tier coverage→new_noteworthy | policy/industry→industry_policy`,

  Amgen: `Assign reportSection from: tepezza, krystexxa, sjogrens.
reportCategory: brand (Tepezza/Krystexxa/Amgen directly), competitor (Viridian for TED, colchicine for gout, Novartis for Sjogren's),
disease_state (clinical news). thyroid eye/Graves→tepezza | gout/uric acid→krystexxa |
Sjogren's→sjogrens (adult ONLY — exclude pediatric articles).`,

  Otsuka: `Assign reportSection from: otsuka_mentions, treatments_pipeline, nsa, ira_drug_pricing,
medicare_negotiation, most_favored_nation.
reportCategory: brand (Otsuka/Rexulti/Vraylar directly), general (policy/psychedelics).
Otsuka/Rexulti→otsuka_mentions | pipeline→treatments_pipeline | psychedelics→nsa |
IRA/pricing→ira_drug_pricing | Medicare negotiation→medicare_negotiation | MFN→most_favored_nation`,

  Indivior: `All articles go to reportSection: pcr_tracker, reportCategory: brand.
ONLY .gov articles about prescribers (physicians/NP/PA/APRN/pharmacists) charged
involving buprenorphine/Suboxone/opioids. Exclude dentists, podiatrists, social workers.`,

  Mazda: `Assign reportSection from: mazda_news, motorsports, industry_news.
reportCategory: brand (Mazda models/news), competitor (Ford/Honda/Hyundai/Kia/Subaru/Toyota),
general (auto industry/EV/recalls). Mazda brand→mazda_news | Motorsports/MX-5 Cup→motorsports |
industry→industry_news`,

  Trane: `Assign reportSection from: trane_technologies, benchmark_companies, trends_issues.
reportCategory: brand (Trane/Thermo King/METUS/BrainBox AI/executives directly),
competitor (Carrier/Johnson Controls/Daikin/Lennox/Honeywell — HVAC only),
general (HVAC trends/heat pumps/refrigerants/ESG/data center cooling).
Trane brand→trane_technologies | competitor→benchmark_companies | trends→trends_issues`,
};

interface ClassifyResult {
  index: number;
  reportSection: string;
  reportCategory: string;
}

async function classifyBatch(
  client: Anthropic,
  model: string,
  company: Company,
  articles: Article[],
): Promise<ClassifyResult[]> {
  const rules = COMPANY_RULES[company.name] ?? `Classify for ${company.name}.`;
  const sections = company.reportSections.map((s) => s.key).join(', ');
  const items = articles.map((a, i) => ({
    i,
    title: a.title,
    snippet: (a.snippet ?? '').slice(0, 150),
    source: a.source,
    why: a.whyPicked ?? '',
  }));

  const prompt = `You are a media analyst classifying articles for ${company.name}'s daily report.

SECTIONS available: ${sections}
CATEGORIES available: brand, competitor, general, disease_state, outbreak

RULES:
${rules}

For each article, assign reportSection and reportCategory.
Return ONLY a JSON array: [{"i":0,"reportSection":"...","reportCategory":"..."}]

Articles:
${JSON.stringify(items)}`;

  const res = await client.messages.create({
    model,
    max_tokens: 2000,
    messages: [{ role: 'user', content: prompt }],
  });

  const text = res.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .replace(/```json|```/g, '')
    .trim();

  try {
    return JSON.parse(text) as ClassifyResult[];
  } catch {
    // Fallback: assign first section, general category
    return articles.map((_, i) => ({
      index: i,
      reportSection: company.reportSections[0]?.key ?? 'general',
      reportCategory: 'general',
    }));
  }
}

export async function classifyArticlesForReport(
  client: Anthropic,
  model: string,
  company: Company,
  articles: Article[],
): Promise<Article[]> {
  if (articles.length === 0) return [];

  const BATCH = 25;
  const enriched = [...articles];

  for (let start = 0; start < articles.length; start += BATCH) {
    const batch = articles.slice(start, start + BATCH);
    try {
      const results = await classifyBatch(client, model, company, batch);
      const byIndex = new Map(results.map((r) => [r.i ?? r.index, r]));
      batch.forEach((_, batchIdx) => {
        const globalIdx = start + batchIdx;
        const r = byIndex.get(batchIdx);
        if (r) {
          enriched[globalIdx] = {
            ...enriched[globalIdx],
            reportSection: r.reportSection,
            reportCategory: r.reportCategory as Article['reportCategory'],
          };
        }
      });
    } catch (err) {
      console.error('[Classify] Batch error:', err);
    }
  }

  return enriched;
}
