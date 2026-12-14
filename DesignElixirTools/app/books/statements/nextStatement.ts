import { Statement } from '@/types/globalTypes';

export interface StatementPeriod {
  start: string; // YYYY-MM-DD
  end: string;   // YYYY-MM-DD
}

const DAY_MS = 24 * 60 * 60 * 1000;
const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const parse = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const nextDay = (day: string) => ymd(new Date(parse(day).getTime() + DAY_MS));
// The given day of the month, `months` later, kept inside that month (Jan 31 → Feb 28)
const addMonths = (day: string, months: number, dayOfMonth: number) => {
  const d = parse(day);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return ymd(new Date(Date.UTC(y, m, Math.min(dayOfMonth, lastDay))));
};
const todayLocal = () => {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

// Every billing period since this account's latest dated statement that has closed
// (today is past its end), oldest first. Empty when none has, or there's no dated
// statement to go from. E.g. latest ends Oct 2, today Dec 13 → Oct 3 – Nov 2 and
// Nov 3 – Dec 2.
export function missingStatements(
  statements: Statement[],
  accountId: string,
  today: string = todayLocal()
): StatementPeriod[] {
  const ends = statements
    .filter((s) => s.account_id === accountId && s.period_end)
    .map((s) => s.period_end!)
    .sort();
  const lastEnd = ends[ends.length - 1];
  if (!lastEnd) return [];

  const closingDay = parse(lastEnd).getUTCDate();
  const periods: StatementPeriod[] = [];
  let prevEnd = lastEnd;
  for (let k = 1; k <= 120; k++) {
    const end = addMonths(lastEnd, k, closingDay);
    if (end >= today) break;
    periods.push({ start: nextDay(prevEnd), end });
    prevEnd = end;
  }
  return periods;
}
