/**
 * lib/report/docx-builder.ts
 * Generates Word .docx reports matching the exact analyst format per company.
 * Formats verified against: GSK_Vaccines_Media_Report___June_15__2026.docx,
 * BeOne_Daily_News_Report_June_2026.docx, Trane_Technologies_Monthly_Running_Document__June_2026.docx,
 * Otsuka_Corporate_Communications_News_Coverage.docx
 */

import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  ExternalHyperlink, BorderStyle, WidthType, ShadingType,
  AlignmentType, HeadingLevel,
} from 'docx';
import type { Article, Company } from '@/lib/types';

// ── Helpers ───────────────────────────────────────────────────────────────────

const DARK_BLUE   = '1F3864';
const MID_BLUE    = '2E75B6';
const LIGHT_BLUE  = 'D6E4F0';
const WHITE       = 'FFFFFF';
const GREY        = 'F2F2F2';

function noBorder() {
  return { style: BorderStyle.NONE, size: 0, color: WHITE };
}

function thinBorder() {
  return { style: BorderStyle.SINGLE, size: 4, color: 'DDDDDD' };
}

function shading(fill: string) {
  return { fill, type: ShadingType.CLEAR, color: 'auto' };
}

function hyperlink(para: Paragraph, text: string, url: string) {
  return new ExternalHyperlink({ link: url, children: [
    new TextRun({ text, style: 'Hyperlink', font: 'Arial', size: 20 }),
  ]});
}

function formatDate(iso?: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'long', day: 'numeric', year: 'numeric',
    });
  } catch { return iso.slice(0, 10); }
}

function sp(before = 80, after = 0) {
  return new Paragraph({ spacing: { before, after }, children: [] });
}

// ── Banner row ────────────────────────────────────────────────────────────────

function bannerRow(text: string, bgColor: string = DARK_BLUE): Table {
  return new Table({
    width: { size: 9360, type: WidthType.DXA },
    columnWidths: [9360],
    rows: [new TableRow({ children: [
      new TableCell({
        borders: { top: noBorder(), bottom: noBorder(), left: noBorder(), right: noBorder() },
        shading: shading(bgColor),
        margins: { top: 100, bottom: 100, left: 180, right: 180 },
        children: [new Paragraph({
          children: [new TextRun({ text, color: WHITE, bold: true, font: 'Arial', size: 22 })],
        })],
      }),
    ]})],
  });
}

function subBanner(text: string): Table {
  return new Table({
    width: { size: 9360, type: WidthType.DXA },
    columnWidths: [9360],
    rows: [new TableRow({ children: [
      new TableCell({
        borders: { top: noBorder(), bottom: noBorder(), left: noBorder(), right: noBorder() },
        shading: shading(LIGHT_BLUE),
        margins: { top: 60, bottom: 60, left: 180, right: 180 },
        children: [new Paragraph({
          children: [new TextRun({ text, bold: true, italics: true, font: 'Arial', size: 20, color: DARK_BLUE })],
        })],
      }),
    ]})],
  });
}

// ── Article row ───────────────────────────────────────────────────────────────

function articleRow(a: Article): Table {
  const title = a.title || 'No title';
  const url   = a.link || '';
  const source = a.source || 'Unknown';
  const dateStr = formatDate(a.publishedAt);
  const snippet = (a.snippet || '').slice(0, 500);

  const children: Paragraph[] = [];

  // Headline — hyperlinked
  const headPara = new Paragraph({ children: [] });
  if (url) {
    headPara.addChildElement(hyperlink(headPara, title, url) as unknown as ExternalHyperlink);
  } else {
    children.push(new Paragraph({
      children: [new TextRun({ text: title, font: 'Arial', size: 20, bold: true })],
    }));
  }
  if (url) children.push(new Paragraph({
    children: [new ExternalHyperlink({ link: url, children: [
      new TextRun({ text: title, style: 'Hyperlink', font: 'Arial', size: 20 }),
    ]})],
  }));

  // Source / date line
  children.push(new Paragraph({
    children: [new TextRun({
      text: `${source}, ${dateStr}`,
      italics: true, font: 'Arial', size: 18, color: '555555',
    })],
  }));

  // Summary
  if (snippet) {
    children.push(new Paragraph({
      spacing: { before: 60 },
      children: [new TextRun({ text: snippet, font: 'Arial', size: 20 })],
    }));
  }

  // Why picked (analyst-style reasoning)
  if (a.whyPicked) {
    children.push(new Paragraph({
      spacing: { before: 40 },
      children: [new TextRun({
        text: a.whyPicked,
        italics: true, font: 'Arial', size: 18, color: '666666',
      })],
    }));
  }

  return new Table({
    width: { size: 9360, type: WidthType.DXA },
    columnWidths: [9360],
    rows: [new TableRow({ children: [
      new TableCell({
        borders: { top: thinBorder(), bottom: thinBorder(), left: thinBorder(), right: thinBorder() },
        margins: { top: 100, bottom: 100, left: 160, right: 160 },
        children: children.length ? children : [new Paragraph({ children: [] })],
      }),
    ]})],
  });
}

// ── Trane table row (different format) ───────────────────────────────────────

function traneRow(a: Article): Table {
  const source = (a.source || 'Unknown').toUpperCase();
  const title  = a.title || '';
  const url    = a.link || '';
  const snippet = (a.snippet || '').slice(0, 500);

  const children: Paragraph[] = [
    new Paragraph({
      children: [
        new TextRun({ text: `***${source}*** `, bold: true, italics: true, font: 'Arial', size: 20 }),
        ...(url ? [new ExternalHyperlink({ link: url, children: [
          new TextRun({ text: title, style: 'Hyperlink', font: 'Arial', size: 20 }),
        ]})] : [new TextRun({ text: title, font: 'Arial', size: 20 })]),
      ],
    }),
  ];

  if (snippet) {
    children.push(new Paragraph({
      spacing: { before: 60 },
      children: [
        new TextRun({ text: 'Summary: ', bold: true, font: 'Arial', size: 20 }),
        new TextRun({ text: snippet, font: 'Arial', size: 20 }),
      ],
    }));
  }

  return new Table({
    width: { size: 9360, type: WidthType.DXA },
    columnWidths: [9360],
    rows: [new TableRow({ children: [
      new TableCell({
        borders: { top: thinBorder(), bottom: thinBorder(), left: thinBorder(), right: thinBorder() },
        margins: { top: 100, bottom: 100, left: 160, right: 160 },
        children,
      }),
    ]})],
  });
}

// ── No coverage placeholder ───────────────────────────────────────────────────

function noRelevantCoverage(): Paragraph {
  return new Paragraph({
    children: [new TextRun({
      text: 'No relevant coverage for today',
      italics: true, font: 'Arial', size: 20, color: '666666',
    })],
  });
}

function backToTop(): Paragraph {
  return new Paragraph({
    spacing: { before: 80 },
    children: [new TextRun({ text: '[Back to Top]', font: 'Arial', size: 18, color: '1A56DB' })],
  });
}

function disclaimer(): Paragraph {
  return new Paragraph({
    spacing: { before: 120 },
    children: [new TextRun({
      text: 'Materials included or referenced in this report may be the subject of copyright. Users must verify that they have sufficient permissions, rights, and/or licenses prior to any copying or redistribution. Please consult your copyright compliance guidelines and personnel with questions.',
      italics: true, font: 'Arial', size: 18, color: '888888',
    })],
  });
}

// ── Group articles by section + category ─────────────────────────────────────

function groupArticles(articles: Article[], sections: Company['reportSections']) {
  const grouped: Record<string, Record<string, Article[]>> = {};
  for (const sec of sections) {
    grouped[sec.key] = {};
    for (const sub of sec.subsections) {
      grouped[sec.key][sub.key] = [];
    }
  }

  for (const a of articles) {
    const sec = a.reportSection ?? '';
    const cat = a.reportCategory ?? 'general';
    if (grouped[sec]?.[cat] !== undefined) {
      grouped[sec][cat].push(a);
    } else if (grouped[sec]) {
      // Put in first available subsection
      const firstKey = Object.keys(grouped[sec])[0];
      if (firstKey) grouped[sec][firstKey].push(a);
    }
  }

  return grouped;
}

// ── Main builder ──────────────────────────────────────────────────────────────

export async function buildDocxReport(opts: {
  company: Company;
  articles: Article[];
  executiveSummary: string;
  dateStr: string;
}): Promise<Buffer> {
  const { company, articles, executiveSummary, dateStr } = opts;
  const isTrane = company.name === 'Trane';
  const grouped  = groupArticles(articles, company.reportSections);

  const docChildren: (Paragraph | Table)[] = [];

  // ── Header ────────────────────────────────────────────────────────────────
  docChildren.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 100 },
    children: [new TextRun({
      text: `${company.name} Media Monitoring Report — ${dateStr}`,
      bold: true, font: 'Arial', size: 28, color: DARK_BLUE,
    })],
  }));

  // Nav bar — section links
  const navText = company.reportSections.map((s) => s.label).join('  |  ');
  docChildren.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 120 },
    children: [new TextRun({ text: navText, font: 'Arial', size: 16, color: '444444' })],
  }));

  // Executive summary
  if (executiveSummary) {
    docChildren.push(new Table({
      width: { size: 9360, type: WidthType.DXA },
      columnWidths: [9360],
      rows: [new TableRow({ children: [
        new TableCell({
          shading: shading(GREY),
          borders: { top: thinBorder(), bottom: thinBorder(), left: thinBorder(), right: thinBorder() },
          margins: { top: 100, bottom: 100, left: 180, right: 180 },
          children: [
            new Paragraph({ children: [new TextRun({ text: 'Executive Summary', bold: true, font: 'Arial', size: 20, color: DARK_BLUE })] }),
            new Paragraph({ children: [new TextRun({ text: executiveSummary, font: 'Arial', size: 20 })] }),
          ],
        }),
      ]})],
    }));
    docChildren.push(sp(100));
  }

  // ── Sections ──────────────────────────────────────────────────────────────
  for (const section of company.reportSections) {
    const sectionArticles = grouped[section.key] ?? {};
    const totalInSection  = Object.values(sectionArticles).reduce((n, arr) => n + arr.length, 0);

    if (isTrane) {
      // Trane: table-row format with coloured banners
      docChildren.push(bannerRow(section.label, MID_BLUE));
      docChildren.push(sp(80));

      if (totalInSection === 0) {
        docChildren.push(noRelevantCoverage());
      } else {
        for (const sub of section.subsections) {
          const arts = sectionArticles[sub.key] ?? [];
          if (sub.label && arts.length > 0) {
            docChildren.push(new Paragraph({
              spacing: { before: 80 },
              children: [new TextRun({ text: sub.label, bold: true, font: 'Arial', size: 20, color: DARK_BLUE })],
            }));
          }
          for (const a of arts.slice(0, 15)) {
            docChildren.push(traneRow(a));
            docChildren.push(sp(60));
          }
        }
      }
      docChildren.push(sp(120));

    } else {
      // Standard format: GSK / BeOne / Amgen / Otsuka / Mazda / Indivior
      docChildren.push(new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 80 },
        children: [new TextRun({
          text: section.label,
          bold: true, font: 'Arial', size: 24, color: DARK_BLUE,
        })],
      }));

      if (totalInSection === 0) {
        docChildren.push(new Paragraph({
          spacing: { before: 60, after: 60 },
          children: [new TextRun({
            text: 'No relevant coverage for today',
            italics: true, font: 'Arial', size: 20, color: '666666',
          })],
        }));
      } else {
        for (const sub of section.subsections) {
          const arts = sectionArticles[sub.key] ?? [];
          if (arts.length === 0) continue;

          // Sub-label (e.g. "GSK News of Interest")
          if (sub.label) {
            docChildren.push(new Paragraph({
              spacing: { before: 100, after: 60 },
              children: [new TextRun({
                text: sub.label,
                bold: true, italics: true, font: 'Arial', size: 20, color: '374151',
              })],
            }));
          }

          const limit = company.name === 'Mazda' ? 12 : 20;
          for (const a of arts.slice(0, limit)) {
            docChildren.push(articleRow(a));
            docChildren.push(sp(80));
          }
        }
      }

      docChildren.push(backToTop());
      docChildren.push(sp(120));
    }
  }

  // ── Footer ────────────────────────────────────────────────────────────────
  docChildren.push(disclaimer());

  const doc = new Document({
    styles: { default: { document: { run: { font: 'Arial', size: 20 } } } },
    sections: [{
      properties: {
        page: {
          size: { width: 12240, height: 15840 },
          margin: { top: 720, right: 1080, bottom: 720, left: 1080 },
        },
      },
      children: docChildren,
    }],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}
