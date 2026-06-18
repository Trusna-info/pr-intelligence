export type SourceType = 'rss' | 'google_news' | 'newsapi' | 'bing_news' | 'scrape';

export interface Article {
  title: string;
  link: string;
  source: string;
  sourceType: SourceType;
  publishedAt?: string | null;
  snippet?: string;
  author?: string | null;
  matchedKeywords?: string[];
  whyPicked?: string;
  relevanceScore?: number;
  undated?: boolean;
  ageHours?: number | null;
  // Added for report section classification
  reportSection?: string;
  reportCategory?: 'brand' | 'competitor' | 'general' | 'disease_state' | 'outbreak';
}

export interface Company {
  name: string;
  keywords: string[];
  rssFeeds: Array<{ url: string; source: string }>;
  scrapeTargets?: string[];
  // Report config per company
  reportSections: ReportSection[];
}

export interface ReportSection {
  key: string;
  label: string;
  subsections: Array<{
    key: 'brand' | 'competitor' | 'general' | 'disease_state' | 'outbreak';
    label: string;
  }>;
  hasSocial?: boolean;
}

export interface AgentSearchResult {
  company: string;
  keywordsUsed: string[];
  executiveSummary: string;
  articles: Article[];
  stats: Record<string, unknown>;
  trace: string[];
}
