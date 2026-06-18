/**
 * config/schedule.ts
 * Edit this file to change WHICH companies run in each slot.
 * Edit vercel.json crons to change WHEN each slot fires.
 *
 * To change recipients without redeploying:
 *   Vercel → Settings → Environment Variables → RECIPIENTS_<COMPANY>
 */

export interface ScheduleSlot {
  id: string;
  label: string;
  istTime: string;
  utcTime: string;
  companies: string[];
  lookbackHours?: number;
}

export const SCHEDULE: ScheduleSlot[] = [
  {
    id: 'slot-0500-utc',
    label: 'GSK — Send 1',
    istTime: '10:30 AM IST',
    utcTime: '05:00 UTC',
    companies: ['GSK'],
  },
  {
    id: 'slot-0530-utc',
    label: 'Send 1',
    istTime: '11:00 AM IST',
    utcTime: '05:30 UTC',
    companies: ['BeOne', 'Otsuka'],
  },
  {
    id: 'slot-0600-utc',
    label: 'Send 1',
    istTime: '11:30 AM IST',
    utcTime: '06:00 UTC',
    companies: ['Mazda', 'Trane', 'Amgen'],
  },
  {
    id: 'slot-1000-utc',
    label: 'GSK — Send 2',
    istTime: '03:30 PM IST',
    utcTime: '10:00 UTC',
    companies: ['GSK'],
  },
  {
    id: 'slot-1100-utc',
    label: 'Otsuka — Send 2',
    istTime: '04:30 PM IST',
    utcTime: '11:00 UTC',
    companies: ['Otsuka'],
  },
  {
    id: 'slot-1130-utc',
    label: 'BeOne — Send 2',
    istTime: '05:00 PM IST',
    utcTime: '11:30 UTC',
    companies: ['BeOne'],
  },
  {
    id: 'slot-1200-utc',
    label: 'Send 2/3',
    istTime: '05:30 PM IST',
    utcTime: '12:00 UTC',
    companies: ['GSK', 'Mazda', 'Trane', 'Amgen'],
  },
  {
    id: 'slot-1400-utc',
    label: 'Indivior — Send 1',
    istTime: '07:30 PM IST',
    utcTime: '14:00 UTC',
    companies: ['Indivior'],
  },
];

export function getSlot(id: string | null | undefined): ScheduleSlot | undefined {
  if (!id) return undefined;
  return SCHEDULE.find((s) => s.id === id);
}

export function resolveRecipients(company: string): { to: string[]; cc: string[] } {
  const key = company.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
  const toRaw = process.env[`RECIPIENTS_${key}`] ?? process.env.DEFAULT_RECIPIENTS ?? '';
  const ccRaw = process.env[`RECIPIENTS_${key}_CC`] ?? process.env.DEFAULT_CC ?? '';
  const split = (s: string) => s.split(/[,;]\s*/).map((x) => x.trim()).filter(Boolean);
  return { to: split(toRaw), cc: split(ccRaw) };
}
