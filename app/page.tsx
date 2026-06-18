'use client';

import { useEffect, useState, useCallback, useRef } from 'react';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Article {
  title: string; link: string; source: string; sourceType: string;
  publishedAt?: string | null; snippet?: string; author?: string | null;
  matchedKeywords?: string[]; whyPicked?: string; relevanceScore?: number;
  undated?: boolean; ageHours?: number | null;
  reportSection?: string; reportCategory?: string;
}

interface StatusConfig { anthropic: boolean; email: boolean; blob: boolean; cron: boolean; twitter: boolean; }
interface ScheduleSlot { id: string; label: string; istTime: string; utcTime: string; companies: string[]; }

const ALL_COS = ['GSK', 'BeOne', 'Amgen', 'Otsuka', 'Indivior', 'Mazda', 'Trane'];
const SEC_MAP: Record<string, string[]> = {
  GSK: ['top_biopharma','shingles','meningitis','rsv','influenza'],
  BeOne: ['new_noteworthy','beone_news','industry_policy','competitor_news','hematology','solid_tumor','general_oncology','china_biotech'],
  Amgen: ['tepezza','krystexxa','sjogrens'],
  Otsuka: ['otsuka_mentions','treatments_pipeline','nsa','ira_drug_pricing','medicare_negotiation','most_favored_nation'],
  Indivior: ['pcr_tracker'],
  Mazda: ['mazda_news','motorsports','industry_news'],
  Trane: ['trane_technologies','benchmark_companies','trends_issues'],
};

// ── Utilities ─────────────────────────────────────────────────────────────────

function istToUtc(ist: string): string {
  const [h, m] = ist.split(':').map(Number);
  const total = h * 60 + m - 330;
  const uh = Math.floor(((total % 1440) + 1440) % 1440 / 60);
  const um = ((total % 1440) + 1440) % 1440 % 60;
  return `${String(uh).padStart(2,'0')}:${String(um).padStart(2,'0')} UTC`;
}

function Badge({ text, variant }: { text: string; variant: 'brand'|'competitor'|'general'|'disease_state'|'outbreak'|'default' }) {
  const colors: Record<string, string> = {
    brand: 'bg-purple-100 text-purple-800',
    competitor: 'bg-red-100 text-red-800',
    general: 'bg-green-100 text-green-800',
    disease_state: 'bg-amber-100 text-amber-800',
    outbreak: 'bg-orange-100 text-orange-800',
    default: 'bg-gray-100 text-gray-600',
  };
  return <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${colors[variant] || colors.default}`}>{text}</span>;
}

function Toast({ msg, show }: { msg: string; show: boolean }) {
  return (
    <div className={`fixed bottom-5 right-5 bg-gray-900 text-white text-sm font-medium px-4 py-2.5 rounded-lg z-50 transition-all duration-200 ${show ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'}`}>
      {msg}
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function Dashboard() {
  const [page, setPage] = useState('dashboard');
  const [config, setConfig] = useState<StatusConfig | null>(null);
  const [schedule, setSchedule] = useState<ScheduleSlot[]>([]);
  const [toast, setToast] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const [articles, setArticles] = useState<Article[]>([]);
  const [artCompany, setArtCompany] = useState('');
  const [artSection, setArtSection] = useState('');
  const [artSearch, setArtSearch] = useState('');
  const [artLoading, setArtLoading] = useState(false);
  const [reportCos, setReportCos] = useState<Set<string>>(new Set());
const [emailOn, setEmailOn] = useState(true);
  const [reportLog, setReportLog] = useState<{time:string;company:string;status:string}[]>([]);
  const [scrapeLoading, setScrapeLoading] = useState(false);
  const [scrapeOk, setScrapeOk] = useState(false);
  const [scrapeCompany, setScrapeCompany] = useState('');
  const [lastScraped, setLastScraped] = useState<Record<string, number>>({});
  const articleCacheRef = useRef<Record<string, Article[]>>({});
  const [schedEdit, setSchedEdit] = useState<ScheduleSlot[]>([]);
  const [schedSaved, setSchedSaved] = useState(false);
  const [countdown, setCountdown] = useState('–');

  const showToast = (msg: string) => {
    setToast(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3000);
  };

  const nav = (p: string, co?: string) => { setPage(p); if (p === 'articles') { const c = co ?? artCompany; if (c) loadArticles(c); } };

  // Load status
  useEffect(() => {
    fetch('/api/status').then(r => r.json()).then(d => {
      setConfig(d.config);
      setSchedule(d.schedule ?? []);
      setSchedEdit(JSON.parse(JSON.stringify(d.schedule ?? [])));
    }).catch(() => {});
  }, []);

  // Auto-scrape every 30 minutes
  useEffect(() => {
    let remaining = 1800;
    const id = setInterval(() => {
      remaining = Math.max(0, remaining - 1);
      setCountdown(`${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,'0')}`);
      if (remaining === 0) {
        remaining = 1800;
        void Promise.allSettled(ALL_COS.map(async (co) => {
          try {
            const res = await fetch('/api/agent-search', {
              method: 'POST', headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ company: co }),
            });
            const d = await res.json();
            articleCacheRef.current[co] = d.articles ?? [];
            setLastScraped(prev => ({ ...prev, [co]: Date.now() }));
          } catch {}
        }));
      }
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const loadArticles = useCallback(async (co: string, force = false) => {
    if (!co) return;
    if (!force && articleCacheRef.current[co]) {
      setArticles(articleCacheRef.current[co]);
      return;
    }
    setArtLoading(true);
    try {
      const res = await fetch('/api/agent-search', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ company: co }),
      });
      const d = await res.json();
      const arts = d.articles ?? [];
      articleCacheRef.current[co] = arts;
      setArticles(arts);
      setLastScraped(prev => ({ ...prev, [co]: Date.now() }));
    } catch { showToast('Failed to load articles'); }
    finally { setArtLoading(false); }
  }, []);

  const filteredArts = articles.filter(a => {
    const q = artSearch.toLowerCase();
    const matchQ = !q || a.title.toLowerCase().includes(q) || (a.snippet ?? '').toLowerCase().includes(q);
    const matchSec = !artSection || a.reportSection === artSection || a.source?.toLowerCase().includes(artSection);
    return matchQ && matchSec;
  });

  const handleGenReport = async () => {
    if (reportCos.size === 0) { showToast('Select at least one company'); return; }
    for (const co of reportCos) {
      try {
        const res = await fetch('/api/generate-report', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ company: co, download: !emailOn, rankedArticles: articleCacheRef.current[co] || undefined }),
        });
        if (!emailOn && res.ok) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = `${co}_Report_${new Date().toISOString().slice(0,10)}.docx`;
          a.click(); URL.revokeObjectURL(url);
        }
        setReportLog(prev => [{ time: new Date().toLocaleTimeString(), company: co, status: emailOn ? 'Sent' : 'Downloaded' }, ...prev]);
      } catch { showToast(`Error generating ${co} report`); }
    }
    showToast(`✓ Reports generated for: ${[...reportCos].join(', ')}`);
  };

  const scrapeOne = async (co: string) => {
    const res = await fetch('/api/agent-search', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ company: co }),
    });
    const d = await res.json();
    const arts = d.articles ?? [];
    articleCacheRef.current[co] = arts;
    setLastScraped(prev => ({ ...prev, [co]: Date.now() }));
    return arts;
  };

  const handleScrape = async () => {
    setScrapeLoading(true);
    setScrapeOk(false);
    try {
      if (scrapeCompany) {
        await scrapeOne(scrapeCompany);
      } else {
        await Promise.allSettled(ALL_COS.map(co => scrapeOne(co)));
      }
      setScrapeOk(true);
      showToast(`✓ Scraped ${scrapeCompany || 'all companies'}`);
    } catch {
      showToast('Scrape failed');
    } finally {
      setScrapeLoading(false);
    }
  };

  // ── Sidebar ─────────────────────────────────────────────────────────────────

  const SidebarItem = ({ p, icon, label, badge }: { p: string; icon: string; label: string; badge?: number }) => (
    <button onClick={() => nav(p)}
      className={`flex items-center gap-2 w-[calc(100%-12px)] mx-1.5 px-2.5 py-2 rounded-md text-[12px] font-medium transition-all ${page===p ? 'bg-purple-100 text-purple-700 font-semibold' : 'text-gray-500 hover:bg-purple-50 hover:text-purple-600'}`}>
      <i className={`ti ${icon} text-[15px] w-4`} aria-hidden="true" />
      {label}
      {badge !== undefined && <span className="ml-auto bg-purple-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">{badge}</span>}
    </button>
  );

  // ── Banners ──────────────────────────────────────────────────────────────────

  const Banners = () => (
    <div className="mb-4 space-y-2">
      {config && !config.anthropic && (
        <div className="flex gap-2 bg-amber-50 border border-amber-200 rounded-lg p-3 text-[12px] text-amber-800">
          <i className="ti ti-alert-triangle text-[15px] mt-0.5 flex-shrink-0" aria-hidden="true" />
          <span><strong>Anthropic API key not set</strong> — agent cannot classify or rank articles. Add <code>ANTHROPIC_API_KEY</code> in Vercel → Settings → Environment Variables.</span>
        </div>
      )}
      {config && !config.email && (
        <div className="flex gap-2 bg-purple-50 border border-purple-200 rounded-lg p-3 text-[12px] text-purple-800">
          <i className="ti ti-info-circle text-[15px] mt-0.5 flex-shrink-0" aria-hidden="true" />
          <span><strong>Email not configured</strong> — use Download button to get .docx. Add <code>SMTP_*</code> vars to enable email.</span>
        </div>
      )}
      {config && !config.blob && (
        <div className="flex gap-2 bg-purple-50 border border-purple-200 rounded-lg p-3 text-[12px] text-purple-800">
          <i className="ti ti-info-circle text-[15px] mt-0.5 flex-shrink-0" aria-hidden="true" />
          <span><strong>Vercel Blob not configured</strong> — seen-URL dedup disabled (same article may reappear). Add <code>BLOB_READ_WRITE_TOKEN</code>.</span>
        </div>
      )}
    </div>
  );

  // ── Pages ─────────────────────────────────────────────────────────────────────

  const PageDashboard = () => (
    <div>
      <div className="mb-5"><h1 className="text-xl font-semibold">Dashboard</h1><p className="text-[12px] text-gray-500 mt-0.5">Today: {new Date().toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'})} · 7 companies monitored</p></div>
      <Banners />
      <div className="grid grid-cols-3 gap-3 mb-5">
        {[['Articles today','–','All 7 companies','text-gray-900'],['Pending','–','Not yet reported','text-purple-600'],['Agent status','Running','Claude tool-use loop','text-green-600']].map(([lbl,val,sub,cls]) => (
          <div key={lbl} className="bg-white border border-gray-200 rounded-xl p-4">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1.5">{lbl}</div>
            <div className={`text-2xl font-semibold ${cls}`}>{val}</div>
            <div className="text-[10px] text-gray-400 mt-1">{sub}</div>
          </div>
        ))}
      </div>
      <div className="text-[13px] font-semibold text-gray-700 mb-2.5">Companies</div>
      <div className="grid grid-cols-2 gap-2.5">
        {ALL_COS.map(co => (
          <div key={co} onClick={() => { setArtCompany(co); nav('articles', co); }}
            className="bg-white border border-gray-200 rounded-xl p-3.5 cursor-pointer hover:border-purple-300 hover:shadow-sm transition-all">
            <div className="text-[13px] font-semibold mb-1.5">{co}</div>
            <div className="flex gap-1.5 flex-wrap mb-2">
              {co === 'GSK' && <><span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 font-medium">𝕏 X</span><span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 font-medium">📷 IG</span></>}
              {co === 'BeOne' && <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 font-medium">𝕏 X</span>}
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 font-medium">{SEC_MAP[co]?.length} sections</span>
            </div>
            <div className="flex gap-2 mt-2">
              <button onClick={e => { e.stopPropagation(); setReportCos(new Set([co])); nav('reports'); }}
                className="flex-1 flex items-center justify-center gap-1 bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-semibold py-1.5 rounded-md transition-colors">
                <i className="ti ti-mail text-[12px]" aria-hidden="true" /> Report
              </button>
              <button onClick={e => { e.stopPropagation(); setArtCompany(co); nav('articles', co); }}
                className="flex-1 flex items-center justify-center gap-1 border border-gray-200 hover:border-purple-300 text-gray-600 hover:text-purple-600 text-[11px] font-semibold py-1.5 rounded-md transition-all">
                <i className="ti ti-file-text text-[12px]" aria-hidden="true" /> Articles
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const PageArticles = () => (
    <div>
      <div className="mb-4"><h1 className="text-xl font-semibold">Articles</h1><p className="text-[12px] text-gray-500 mt-0.5">Ranked by Claude AI (0.0–1.0) with reasoning</p></div>
      <div className="flex gap-2 flex-wrap mb-3">
        <select value={artCompany} onChange={e => { setArtCompany(e.target.value); setArtSection(''); if(e.target.value) loadArticles(e.target.value); }}
          className="bg-white border border-gray-200 rounded-md px-3 py-1.5 text-[12px] text-gray-700 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-100">
          <option value="">All companies</option>
          {ALL_COS.map(c => <option key={c}>{c}</option>)}
        </select>
        <select value={artSection} onChange={e => setArtSection(e.target.value)}
          className="bg-white border border-gray-200 rounded-md px-3 py-1.5 text-[12px] text-gray-700 outline-none focus:border-purple-500">
          <option value="">All sections</option>
          {(SEC_MAP[artCompany] ?? []).map(s => <option key={s} value={s}>{s.replace(/_/g,' ')}</option>)}
        </select>
        <input value={artSearch} onChange={e => setArtSearch(e.target.value)} placeholder="Search titles…"
          className="flex-1 min-w-[160px] bg-white border border-gray-200 rounded-md px-3 py-1.5 text-[12px] outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-100" />
        <button onClick={() => artCompany && loadArticles(artCompany, true)}
          className="border border-gray-200 hover:border-purple-300 px-3 py-1.5 rounded-md text-[12px] text-gray-500 hover:text-purple-600 transition-all">
          <i className="ti ti-refresh" aria-hidden="true" />
        </button>
      </div>
      {artLoading && <div className="text-center py-10 text-gray-400 text-[12px]">Running Claude agent loop…</div>}
      {!artLoading && !artCompany && <div className="text-center py-10 text-gray-400"><i className="ti ti-file-text text-4xl block mb-2" aria-hidden="true" />Select a company above</div>}
      {!artLoading && artCompany && lastScraped[artCompany] && (
        <p className="text-[11px] text-gray-400 mb-2">Last fetched: {new Date(lastScraped[artCompany]).toLocaleTimeString()} · <button className="text-purple-500 underline" onClick={() => loadArticles(artCompany, true)}>Refresh</button></p>
      )}
      {!artLoading && artCompany && filteredArts.length === 0 && <div className="text-center py-10 text-gray-400">No articles match. Try triggering a scrape.</div>}
      <div className="space-y-1.5">
        {filteredArts.map((a, i) => (
          <div key={i} className="bg-white border border-gray-200 rounded-lg p-3.5 hover:border-purple-200 transition-colors">
            <div className="flex items-start gap-2 mb-1">
              <Badge text={a.reportCategory ?? 'general'} variant={(a.reportCategory as 'brand'|'competitor'|'general'|'disease_state'|'outbreak') ?? 'default'} />
              <div className="flex-1 min-w-0">
                <a href={a.link} target="_blank" rel="noopener" className="text-[13px] font-medium text-gray-900 hover:text-purple-600 leading-snug">{a.title}</a>
                <div className="flex gap-2 flex-wrap mt-1 text-[10px] text-gray-400">
                  <span className="text-purple-600 font-semibold">{a.source}</span>
                  {a.reportSection && <span>{a.reportSection.replace(/_/g,' ')}</span>}
                  {a.publishedAt && <span>{new Date(a.publishedAt).toLocaleDateString()}</span>}
                  {a.relevanceScore != null && <span className="text-purple-600 font-semibold">★ {a.relevanceScore.toFixed(2)}</span>}
                  {a.ageHours != null && a.ageHours < 24 && <span className="text-green-600">{Math.round(a.ageHours)}h ago</span>}
                  {a.undated && <span className="text-gray-400 italic">undated</span>}
                </div>
              </div>
            </div>
            {a.whyPicked && <p className="text-[11px] text-gray-400 italic border-l-2 border-purple-200 pl-2 mt-1.5">{a.whyPicked}</p>}
            {a.snippet && <p className="text-[11px] text-gray-500 mt-1.5 line-clamp-2">{a.snippet}</p>}
          </div>
        ))}
      </div>
    </div>
  );

  const PageReports = () => (
    <div>
      <div className="mb-4"><h1 className="text-xl font-semibold">Send Report</h1><p className="text-[12px] text-gray-500 mt-0.5">Generate Word (.docx) in exact analyst format</p></div>
      <div className="bg-white border border-gray-200 rounded-xl p-4 mb-3">
        <h3 className="text-[13px] font-semibold text-gray-700 mb-3">1 · Select companies</h3>
        <div className="grid grid-cols-4 gap-2 mb-4">
          {ALL_COS.map(co => (
            <label key={co} className={`flex items-center gap-1.5 border rounded-md px-2.5 py-2 cursor-pointer text-[12px] font-medium transition-all ${reportCos.has(co) ? 'border-purple-500 bg-purple-50 text-purple-700' : 'border-gray-200 text-gray-600 hover:border-purple-300'}`}>
              <input type="checkbox" checked={reportCos.has(co)} onChange={e => { const s = new Set(reportCos); e.target.checked ? s.add(co) : s.delete(co); setReportCos(s); }} className="accent-purple-600 w-3.5 h-3.5" />
              {co}
            </label>
          ))}
        </div>
        <h3 className="text-[13px] font-semibold text-gray-700 mb-2.5">2 · Delivery</h3>
        <label className="flex items-center gap-2.5 mb-3 text-[12px] text-gray-700 cursor-pointer">
          <div className="relative inline-block w-9 h-5">
            <input type="checkbox" checked={emailOn} onChange={e => setEmailOn(e.target.checked)} className="sr-only" />
            <div className={`absolute inset-0 rounded-full transition-colors ${emailOn ? 'bg-purple-600' : 'bg-gray-300'}`} />
            <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${emailOn ? 'translate-x-4' : ''}`} />
          </div>
          Send via email after generating
        </label>
        <div className="mb-4">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1.5">Recipients (comma-separated)</label>
          <input placeholder="analyst@company.com, manager@company.com" className="w-full bg-white border border-gray-200 rounded-md px-3 py-2 text-[12px] outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-100" />
        </div>
        <div className="flex gap-2">
          <button onClick={handleGenReport} className="flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white text-[12px] font-semibold px-3.5 py-2 rounded-md transition-colors">
            <i className="ti ti-mail text-[13px]" aria-hidden="true" /> Generate &amp; {emailOn ? 'Send' : 'Download'}
          </button>
          {emailOn && (
            <button onClick={() => { setEmailOn(false); handleGenReport(); }} className="flex items-center gap-1.5 border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 text-[12px] font-semibold px-3.5 py-2 rounded-md transition-colors">
              <i className="ti ti-download text-[13px]" aria-hidden="true" /> Download only
            </button>
          )}
        </div>
      </div>
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <h3 className="text-[13px] font-semibold text-gray-700 mb-3">Recent reports</h3>
        {reportLog.length === 0 ? <p className="text-[12px] text-gray-400">No reports generated yet today.</p> : (
          <div className="space-y-1.5">
            {reportLog.map((r,i) => (
              <div key={i} className="flex gap-2 text-[11px] py-1.5 border-b border-gray-100 last:border-0">
                <span className="text-gray-400 w-16 font-mono">{r.time}</span>
                <span className="text-purple-600 font-semibold w-16">{r.company}</span>
                <span className="text-gray-500">{r.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const PageScrape = () => (
    <div>
      <div className="mb-4"><h1 className="text-xl font-semibold">Scrape Now</h1><p className="text-[12px] text-gray-500 mt-0.5">Manually trigger Claude agent. Auto-runs on Vercel Cron schedule.</p></div>
      <div className="bg-white border border-gray-200 rounded-xl p-4 max-w-sm">
        <h3 className="text-[13px] font-semibold text-gray-700 mb-3">Trigger agent</h3>
        <div className="mb-3">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1.5">Company</label>
          <select value={scrapeCompany} onChange={e => setScrapeCompany(e.target.value)} className="w-full bg-white border border-gray-200 rounded-md px-3 py-2 text-[12px] outline-none focus:border-purple-500">
            <option value="">All companies</option>
            {ALL_COS.map(c => <option key={c}>{c}</option>)}
          </select>
        </div>
        <button onClick={handleScrape} disabled={scrapeLoading}
          className="w-full flex items-center justify-center gap-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white text-[12px] font-semibold py-2 rounded-md transition-colors">
          {scrapeLoading ? <><span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />Scraping…</> : <><i className="ti ti-refresh text-[13px]" aria-hidden="true" />Start scrape</>}
        </button>
      </div>
      {scrapeOk && (
        <div className="flex gap-2 mt-3 bg-green-50 border border-green-200 rounded-lg p-3 text-[12px] text-green-800 max-w-sm">
          <i className="ti ti-check text-[15px]" aria-hidden="true" />
          Scrape started — running in background. Check Activity Log for results.
        </div>
      )}
    </div>
  );

  const PageSchedule = () => {
    const [local, setLocal] = useState(schedEdit.map(s => ({ ...s, cos: [...s.companies] })));

    const updateTime = (id: string, val: string) => setLocal(prev => prev.map(s => s.id===id ? {...s, istTime: val+' IST', utcTime: istToUtc(val)+''} : s));
    const updateLabel = (id: string, val: string) => setLocal(prev => prev.map(s => s.id===id ? {...s, label: val} : s));
    const removeCo = (id: string, co: string) => setLocal(prev => prev.map(s => s.id===id ? {...s, cos: s.cos.filter((c:string)=>c!==co)} : s));
    const addCo = (id: string, co: string) => setLocal(prev => prev.map(s => s.id===id ? {...s, cos: [...s.cos.filter((c:string)=>c!==co), co]} : s));
    const delSlot = (id: string) => { if (local.length <= 1) return; setLocal(prev => prev.filter(s=>s.id!==id)); };
    const addSlot = () => setLocal(prev => [...prev, { id:'n'+Date.now(), label:'New slot', istTime:'09:00 IST', utcTime:'03:30 UTC', companies:[], cos:[] }]);
    const save = () => { setSchedSaved(true); showToast('Saved — redeploy Vercel to activate'); setTimeout(()=>setSchedSaved(false),4000); };

    return (
      <div>
        <div className="mb-4"><h1 className="text-xl font-semibold">Email schedule</h1><p className="text-[12px] text-gray-500 mt-0.5">Change IST times, companies per slot. UTC auto-calculated. Save → redeploy Vercel.</p></div>
        <div className="flex gap-2 mb-3 flex-wrap">
          <button onClick={addSlot} className="flex items-center gap-1 border border-gray-200 hover:border-purple-300 text-gray-600 hover:text-purple-600 text-[12px] font-medium px-3 py-1.5 rounded-md transition-all"><i className="ti ti-plus text-[13px]" aria-hidden="true" /> Add slot</button>
          <button onClick={save} className="flex items-center gap-1 bg-purple-600 hover:bg-purple-700 text-white text-[12px] font-semibold px-3 py-1.5 rounded-md transition-colors"><i className="ti ti-device-floppy text-[13px]" aria-hidden="true" /> Save</button>
          {schedSaved && <span className="flex items-center gap-1 text-[12px] text-green-600"><i className="ti ti-check" aria-hidden="true" /> Saved — redeploy Vercel</span>}
        </div>
        <div className="space-y-2.5">
          {local.map((s: any) => (
            <div key={s.id} className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="grid grid-cols-[120px_1fr_1fr_auto] gap-3 items-start">
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1">IST time</label>
                  <input type="time" defaultValue={s.istTime.replace(' IST','')} onChange={e => updateTime(s.id, e.target.value)}
                    className="w-full border border-gray-200 rounded-md px-2 py-1.5 text-[12px] outline-none focus:border-purple-500" />
                  <div className="text-[10px] text-gray-400 mt-1">{s.utcTime}</div>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1">Label</label>
                  <input defaultValue={s.label} onChange={e => updateLabel(s.id, e.target.value)}
                    className="w-full border border-gray-200 rounded-md px-2 py-1.5 text-[12px] outline-none focus:border-purple-500" />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1">Companies</label>
                  <div className="flex gap-1.5 flex-wrap items-center">
                    {s.cos.map((co:string) => (
                      <span key={co} className="flex items-center gap-1 text-[11px] bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full font-medium">
                        {co}<span onClick={() => removeCo(s.id, co)} className="cursor-pointer opacity-60 hover:opacity-100 ml-0.5">×</span>
                      </span>
                    ))}
                    <div className="relative group">
                      <span className="text-[11px] bg-gray-100 hover:bg-purple-50 hover:text-purple-700 text-gray-500 px-2 py-0.5 rounded-full cursor-pointer border border-dashed border-gray-300 hover:border-purple-300">
                        + Add
                      </span>
                      <div className="absolute left-0 top-full mt-1 z-10 bg-white border border-gray-200 rounded-lg p-1.5 shadow-lg min-w-[130px] hidden group-hover:block">
                        {ALL_COS.map(co => (
                          <div key={co} onClick={() => addCo(s.id, co)}
                            className={`px-2.5 py-1.5 text-[12px] rounded-md cursor-pointer hover:bg-purple-50 hover:text-purple-700 ${s.cos.includes(co) ? 'bg-purple-100 text-purple-800 font-semibold' : 'text-gray-700'}`}>
                            {co}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] text-transparent mb-1">Del</label>
                  <button onClick={() => delSlot(s.id)} className="border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 text-[11px] px-2 py-1.5 rounded-md transition-colors">
                    <i className="ti ti-trash text-[13px]" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const PageHealth = () => (
    <div>
      <div className="mb-4"><h1 className="text-xl font-semibold">Health check</h1><p className="text-[12px] text-gray-500 mt-0.5">Environment variable status. Also available at <code className="text-purple-600">/api/health</code></p></div>
      <div className="bg-white border border-gray-200 rounded-xl p-4 max-w-md">
        {[
          ['ANTHROPIC_API_KEY', config?.anthropic, true],
          ['SMTP credentials', config?.email, false],
          ['BLOB_READ_WRITE_TOKEN', config?.blob, false],
          ['CRON_SECRET', config?.cron, false],
          ['TWITTER_BEARER_TOKEN', config?.twitter, false],
          ['NEWSAPI_KEY', false, false],
        ].map(([label, ok, required]) => (
          <div key={String(label)} className="flex justify-between items-center py-2.5 border-b border-gray-100 last:border-0">
            <span className="text-[12px] text-gray-700">{String(label)}</span>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${ok ? 'bg-green-100 text-green-700' : required ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-500'}`}>
              {ok ? 'Set ✓' : required ? 'Not set ✗' : 'Optional'}
            </span>
          </div>
        ))}
        <button onClick={() => fetch('/api/status').then(r=>r.json()).then(d=>setConfig(d.config))}
          className="mt-3 flex items-center gap-1 border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 text-[12px] font-semibold px-3 py-1.5 rounded-md transition-colors">
          <i className="ti ti-refresh text-[13px]" aria-hidden="true" /> Re-check
        </button>
      </div>
    </div>
  );

  const PageLogs = () => (
    <div>
      <div className="mb-4"><h1 className="text-xl font-semibold">Activity log</h1><p className="text-[12px] text-gray-500 mt-0.5">Scrape cycles and report history</p></div>
      <div className="grid grid-cols-2 gap-3">
        {[['Scrape log', []], ['Report log', reportLog]].map(([title, items]) => (
          <div key={String(title)} className="bg-white border border-gray-200 rounded-xl p-4">
            <h3 className="text-[13px] font-semibold text-gray-700 mb-3">{String(title)}</h3>
            {(items as any[]).length === 0 ? <p className="text-[12px] text-gray-400">No entries yet.</p> : (
              <div className="space-y-1">
                {(items as any[]).slice(0,10).map((item, i) => (
                  <div key={i} className="flex gap-2 text-[11px] py-1.5 border-b border-gray-100 last:border-0">
                    <span className="text-gray-400 font-mono w-14">{item.time}</span>
                    <span className="text-purple-600 font-semibold w-14">{item.company}</span>
                    <span className="text-gray-500">{item.status || `fetched new duped`}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  const PAGES: Record<string, React.ReactNode> = {
    dashboard: <PageDashboard />,
    articles: <PageArticles />,
    social: (
      <div>
        <div className="mb-4"><h1 className="text-xl font-semibold">Social Media</h1><p className="text-[12px] text-gray-500 mt-0.5">Twitter/X — GSK + BeOne · Instagram — GSK only</p></div>
        {!config?.twitter && <div className="flex gap-2 bg-purple-50 border border-purple-200 rounded-lg p-3 text-[12px] text-purple-800 mb-4"><i className="ti ti-info-circle text-[15px]" aria-hidden="true" /><span>Add <code>TWITTER_BEARER_TOKEN</code> to enable social monitoring.</span></div>}
        <div className="text-center py-10 text-gray-400"><i className="ti ti-brand-twitter text-4xl block mb-2" aria-hidden="true" />No posts yet — configure Twitter credentials in Vercel env vars</div>
      </div>
    ),
    reports: <PageReports />,
    scrape: <PageScrape />,
    schedule: <PageSchedule />,
    logs: <PageLogs />,
    health: <PageHealth />,
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-[200px] bg-white border-r border-gray-200 flex flex-col flex-shrink-0 overflow-y-auto">
        <div className="flex items-center gap-2.5 p-4 border-b border-gray-100">
          <div className="w-7 h-7 bg-purple-600 rounded-lg flex items-center justify-center text-white text-sm flex-shrink-0">
            <i className="ti ti-news" aria-hidden="true" />
          </div>
          <div>
            <div className="text-[13px] font-semibold text-gray-900 leading-none">PR Intelligence</div>
            <div className="text-[10px] text-gray-400 mt-0.5 tracking-wide">Media Monitoring</div>
          </div>
        </div>

        <div className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 px-3.5 pt-3.5 pb-1">Monitor</div>
        <SidebarItem p="dashboard" icon="ti-layout-dashboard" label="Dashboard" />
        <SidebarItem p="articles" icon="ti-file-text" label="Articles" />
        <SidebarItem p="social" icon="ti-brand-twitter" label="Social Media" />
        <div className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 px-3.5 pt-3 pb-1">Actions</div>
        <SidebarItem p="reports" icon="ti-mail" label="Send Report" />
        <SidebarItem p="scrape" icon="ti-refresh" label="Scrape Now" />
        <SidebarItem p="schedule" icon="ti-clock" label="Schedule" />
        <div className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 px-3.5 pt-3 pb-1">System</div>
        <SidebarItem p="logs" icon="ti-list-details" label="Activity Log" />
        <SidebarItem p="health" icon="ti-heart-rate-monitor" label="Health Check" />

        <div className="mt-auto p-3">
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-purple-800 mb-0.5">
              <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
              Agent running
            </div>
            <div className="text-[10px] text-gray-400">Next auto-scrape: {countdown}</div>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto bg-gray-50 p-6">
        {PAGES[page] ?? <div className="text-gray-400">Page not found</div>}
      </main>

      <Toast msg={toast} show={toastVisible} />
    </div>
  );
}
