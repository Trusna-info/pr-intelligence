import type { Company } from '@/lib/types';

export const COMPANIES: Company[] = [
  {
    name: 'GSK',
    keywords: [
      'GSK', 'GlaxoSmithKline', 'Glaxo', 'Emma Walmsley', 'Luke Miels',
      'Arexvy', 'Abrysvo', 'Clesrovimab', 'Nirsevimab', 'Beyfortus',
      'shingles', 'Shingrix', 'recombinant zoster vaccine', 'herpes zoster',
      'meningitis', 'Meningococcal', 'meningitis B', 'Bexsero', 'Menveo',
      'Penbraya', 'Ask2BSure',
      'RSV', 'respiratory syncytial virus',
      'Flu', 'Influenza', 'Flulaval', 'Fluarix', 'FluMist',
      'Thrive@50+', 'Leonard Friedland', 'Len Friedland',
      'Julie Bowen', 'Ty Burrell',
      'pharmaceutical', 'biotech', 'vaccine',
    ],
    rssFeeds: [
      { url: 'https://feeds.bbci.co.uk/news/rss.xml', source: 'BBC News' },
      { url: 'https://feeds.bbci.co.uk/news/health/rss.xml', source: 'BBC Health' },
      { url: 'https://feeds.bbci.co.uk/news/england/rss.xml', source: 'BBC England' },
      { url: 'https://rss.cnn.com/rss/cnn_health.rss', source: 'CNN Health' },
      { url: 'https://feeds.npr.org/1128/rss.xml', source: 'NPR Health' },
      { url: 'https://www.medscape.com/rss/public/medical_news.xml', source: 'Medscape' },
      { url: 'https://medcitynews.com/feed/', source: 'MedCity News' },
      { url: 'https://www.healthcaredive.com/feeds/news/', source: 'Healthcare Dive' },
      { url: 'https://endpts.com/feed/', source: 'Endpoints News' },
      { url: 'https://www.globenewswire.com/RssFeed/industry/Pharmaceuticals', source: 'GlobeNewswire' },
      { url: 'https://www.prnewswire.com/rss/news-releases-list.rss', source: 'PR Newswire' },
      { url: 'https://www.fiercepharma.com/rss/xml', source: 'Fierce Pharma' },
    ],
    scrapeTargets: ['fiercepharma.com', 'statnews.com', 'endpts.com'],
    reportSections: [
      {
        key: 'top_biopharma',
        label: 'Top Biopharma/Healthcare News',
        subsections: [{ key: 'general', label: '' }],
      },
      {
        key: 'shingles',
        label: 'Shingles',
        subsections: [
          { key: 'brand', label: 'GSK News of Interest' },
          { key: 'competitor', label: 'Competitor News of Interest' },
          { key: 'general', label: 'General Shingles Vaccine News of Interest' },
          { key: 'disease_state', label: 'Disease State News of Interest' },
        ],
        hasSocial: true,
      },
      {
        key: 'meningitis',
        label: 'Meningitis B',
        subsections: [
          { key: 'brand', label: 'GSK News of Interest' },
          { key: 'competitor', label: 'Competitor News of Interest' },
          { key: 'general', label: 'General Meningitis B Vaccine News of Interest' },
          { key: 'outbreak', label: 'Outbreak News of Meningitis' },
          { key: 'disease_state', label: 'Disease State News of Interest' },
        ],
        hasSocial: true,
      },
      {
        key: 'rsv',
        label: 'RSV',
        subsections: [
          { key: 'brand', label: 'GSK News of Interest' },
          { key: 'competitor', label: 'Competitor News of Interest' },
          { key: 'general', label: 'General RSV Vaccine News of Interest' },
          { key: 'disease_state', label: 'Disease State News of Interest' },
        ],
        hasSocial: true,
      },
      {
        key: 'influenza',
        label: 'Influenza',
        subsections: [
          { key: 'brand', label: 'GSK News of Interest' },
          { key: 'competitor', label: 'Competitor News of Interest' },
          { key: 'general', label: 'General Influenza News of Interest' },
        ],
        hasSocial: true,
      },
    ],
  },

  {
    name: 'BeOne',
    keywords: [
      'BeOne', 'BeiGene', 'Brukinsa', 'zanubrutinib',
      'Tevimbra', 'tislelizumab', 'Zanidatamab', 'ZIIHERA',
      'John Oyler', 'BTK inhibitor',
      'CLL', 'Chronic Lymphocytic Leukemia', 'SLL', 'Small Lymphocytic Lymphoma',
      'Mantle cell lymphoma', 'Non-Hodgkin Lymphoma', 'DLBCL',
      'cancer', 'oncology', 'drug',
    ],
    rssFeeds: [
      { url: 'https://endpts.com/feed/', source: 'Endpoints News' },
      { url: 'https://medcitynews.com/feed/', source: 'MedCity News' },
      { url: 'https://www.medscape.com/rss/public/medical_news.xml', source: 'Medscape' },
      { url: 'https://www.fiercepharma.com/rss/xml', source: 'Fierce Pharma' },
      { url: 'https://www.businesswire.com/rss/home/rss_news.rss', source: 'Business Wire' },
    ],
    scrapeTargets: ['fiercepharma.com', 'endpts.com'],
    reportSections: [
      { key: 'new_noteworthy', label: 'New & Noteworthy News', subsections: [{ key: 'general', label: '' }] },
      { key: 'beone_news', label: 'BeOne Announcements & News', subsections: [{ key: 'brand', label: '' }], hasSocial: true },
      { key: 'industry_policy', label: 'Industry & Policy News', subsections: [{ key: 'general', label: '' }] },
      { key: 'competitor_news', label: 'Key Competitor Announcements & News', subsections: [{ key: 'competitor', label: '' }] },
      { key: 'hematology', label: 'Hematology Industry News', subsections: [{ key: 'general', label: '' }, { key: 'competitor', label: '' }] },
      { key: 'solid_tumor', label: 'Solid Tumor Industry News', subsections: [{ key: 'general', label: '' }, { key: 'competitor', label: '' }] },
      { key: 'general_oncology', label: 'General Oncology News', subsections: [{ key: 'general', label: '' }] },
      { key: 'china_biotech', label: 'China Biotech Industry News', subsections: [{ key: 'general', label: '' }] },
    ],
  },

  {
    name: 'Amgen',
    keywords: [
      'Amgen', 'Tepezza', 'teprotumumab', 'Krystexxa', 'pegloticase',
      'thyroid eye disease', 'TED', "Graves' ophthalmopathy",
      'gout', 'uric acid', 'refractory gout',
      "Sjögren", "Sjogren", "Sjögren's disease", "Sjogren's disease",
    ],
    rssFeeds: [
      { url: 'https://endpts.com/feed/', source: 'Endpoints News' },
      { url: 'https://medcitynews.com/feed/', source: 'MedCity News' },
      { url: 'https://www.healthcaredive.com/feeds/news/', source: 'Healthcare Dive' },
      { url: 'https://www.medscape.com/rss/public/medical_news.xml', source: 'Medscape' },
    ],
    scrapeTargets: ['fiercepharma.com', 'endpts.com', 'statnews.com'],
    reportSections: [
      {
        key: 'tepezza', label: 'TEPEZZA',
        subsections: [
          { key: 'brand', label: 'Client News' },
          { key: 'competitor', label: 'Competitive Landscape' },
          { key: 'disease_state', label: 'Disease-Related News' },
        ],
      },
      {
        key: 'krystexxa', label: 'Krystexxa',
        subsections: [
          { key: 'brand', label: 'Client News' },
          { key: 'competitor', label: 'Competitive Landscape' },
          { key: 'disease_state', label: 'Disease-Related News' },
        ],
      },
      {
        key: 'sjogrens', label: "Sjögren's Disease",
        subsections: [
          { key: 'brand', label: 'Client News' },
          { key: 'competitor', label: 'Competitive Landscape' },
          { key: 'disease_state', label: 'Disease-Related News' },
        ],
      },
    ],
  },

  {
    name: 'Otsuka',
    keywords: [
      'Otsuka', 'Rexulti', 'brexpiprazole', 'Vraylar', 'Lundbeck',
      'Tarek Rabah', 'Thomas Gibbs', 'Centanafadine',
      'Inflation Reduction Act', 'IRA', 'drug pricing', 'drug price',
      'Medicare Drug Price Negotiation', 'IPAY', 'Maximum Fair Prices', 'MFP',
      'most-favored-nation', 'most favored nation', 'Part D', 'CMS',
      'psychedelic', 'psychedelics', 'NSA', '340B', 'TrumpRx',
    ],
    rssFeeds: [
      { url: 'https://endpts.com/feed/', source: 'Endpoints News' },
      { url: 'https://medcitynews.com/feed/', source: 'MedCity News' },
      { url: 'https://www.globenewswire.com/RssFeed/industry/Pharmaceuticals', source: 'GlobeNewswire' },
      { url: 'https://www.prnewswire.com/rss/news-releases-list.rss', source: 'PR Newswire' },
    ],
    scrapeTargets: ['fiercepharma.com', 'statnews.com'],
    reportSections: [
      { key: 'otsuka_mentions', label: 'Otsuka Mentions', subsections: [{ key: 'brand', label: '' }] },
      { key: 'treatments_pipeline', label: 'Treatments and Pipeline Mentions', subsections: [{ key: 'brand', label: '' }] },
      { key: 'nsa', label: 'NSA', subsections: [{ key: 'general', label: '' }] },
      { key: 'ira_drug_pricing', label: 'IRA & Drug Pricing', subsections: [{ key: 'general', label: '' }] },
      { key: 'medicare_negotiation', label: 'Medicare Drug Price Negotiation Program News Coverage', subsections: [{ key: 'general', label: '' }] },
      { key: 'most_favored_nation', label: 'Most-Favored Nation/Industry Discussion on Drug Pricing', subsections: [{ key: 'general', label: '' }] },
    ],
  },

  {
    name: 'Indivior',
    keywords: [
      'Indivior', 'Sublocade', 'Suboxone', 'buprenorphine', 'naloxone',
      'opioid use disorder', 'OUD', 'addiction treatment',
      'doctor', 'nurse', 'pharmacist', 'physician', 'psychiatrist',
    ],
    rssFeeds: [],
    scrapeTargets: ['justice.gov', 'dea.gov', 'oig.hhs.gov', 'fda.gov'],
    reportSections: [
      { key: 'pcr_tracker', label: 'PCR Monitoring Tracker', subsections: [{ key: 'brand', label: '' }] },
    ],
  },

  {
    name: 'Mazda',
    keywords: [
      'Mazda', 'CX-30', 'CX-50', 'CX-90', 'CX-5', 'CX-70', 'CX-9',
      'Mazda3', 'MX-5 Miata', 'MX-5 Miata RF', 'SKYACTIV', 'i-ACTIVSENSE',
      'Mazda Toyota Manufacturing',
    ],
    rssFeeds: [
      { url: 'https://www.autoblog.com/rss.xml', source: 'Autoblog' },
      { url: 'https://www.caranddriver.com/rss/all.xml/', source: 'Car and Driver' },
      { url: 'https://jalopnik.com/rss', source: 'Jalopnik' },
      { url: 'https://www.carscoops.com/feed/', source: 'Carscoops' },
      { url: 'https://www.motor1.com/rss/', source: 'Motor1' },
    ],
    scrapeTargets: ['autonews.com'],
    reportSections: [
      { key: 'mazda_news', label: 'Mazda News', subsections: [{ key: 'brand', label: '' }] },
      { key: 'motorsports', label: 'Mazda Motorsports News', subsections: [{ key: 'brand', label: '' }] },
      { key: 'industry_news', label: 'Industry News', subsections: [{ key: 'general', label: '' }, { key: 'competitor', label: '' }] },
    ],
  },

  {
    name: 'Trane',
    keywords: [
      'Trane Technologies', 'Trane', 'Thermo King', 'METUS',
      'Mitsubishi Electric Trane HVAC', 'BrainBox AI',
      'Dave Regnery', 'Donny Simmons', 'Donald Simmons', 'Chris Kuehn',
      'Holly Paeper', 'Scott Tew', 'Riaz Raihan', 'Victoria Lazar',
      'Carrier Global', 'Johnson Controls', 'Daikin', 'Lennox International', 'Honeywell',
      'HVAC', 'heat pump', 'chiller', 'cooling', 'refrigeration',
    ],
    rssFeeds: [
      { url: 'https://www.coolingpost.com/feed/', source: 'Cooling Post' },
      { url: 'https://cleantechnica.com/feed/', source: 'CleanTechnica' },
      { url: 'https://feeds.bbci.co.uk/news/business/rss.xml', source: 'BBC Business' },
      { url: 'https://www.achrnews.com/rss/topic/132-news', source: 'ACHR News' },
      { url: 'https://www.facilitiesdive.com/feeds/news/', source: 'Facilities Dive' },
    ],
    scrapeTargets: [],
    reportSections: [
      { key: 'trane_technologies', label: 'Trane Technologies', subsections: [{ key: 'brand', label: '' }] },
      {
        key: 'benchmark_companies', label: 'benChmark companies',
        subsections: [{ key: 'competitor', label: '' }, { key: 'brand', label: 'COMPETITOR ANNOUNCEMENTS' }],
      },
      { key: 'trends_issues', label: 'Trends / Issues / Government Relations', subsections: [{ key: 'general', label: '' }] },
    ],
  },
];

export function getCompany(name: string): Company | undefined {
  return COMPANIES.find((c) => c.name.toLowerCase() === name.toLowerCase());
}

export function getAllCompanyNames(): string[] {
  return COMPANIES.map((c) => c.name);
}
