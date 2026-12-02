// BS <-> AD helpers. Only dependency: nepali-date-converter
// Months are 0-indexed (Baisakh = 0), same as the library.
// Dates are always stored and sent to the API as AD 'YYYY-MM-DD'; BS is display/picking only.
import NepaliDate from 'nepali-date-converter';

const pad = (n: number) => String(n).padStart(2, '0');

export type BsDate = { year: number; month: number; date: number; day: number };

/** AD 'YYYY-MM-DD' -> { year, month, date, day } in BS (month 0-indexed). */
export function adToBs(adIso?: string | null): BsDate | null {
  if (!adIso) return null;
  const [y, m, d] = adIso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  try {
    return NepaliDate.fromAD(new Date(y, m - 1, d)).getBS() as BsDate;
  } catch {
    return null; // outside the converter's supported range
  }
}

/** BS (year, month 0-indexed, date) -> AD 'YYYY-MM-DD'. */
export function bsToAd(year: number, month: number, date: number): string {
  const d = new NepaliDate(year, month, date).toJsDate();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Days in a BS month (29-32, varies per year). */
export function daysInBsMonth(year: number, month: number): number {
  const start = new NepaliDate(year, month, 1).toJsDate();
  const end = new NepaliDate(
    month === 11 ? year + 1 : year,
    month === 11 ? 0 : month + 1,
    1,
  ).toJsDate();
  return Math.round((end.getTime() - start.getTime()) / 86400000);
}

/** Today in BS. */
export function todayBs(): BsDate {
  return new NepaliDate().getBS() as BsDate;
}

/** Format a date (Date | ISO string) as BS text, e.g. '12 Bhadra 2083'. lang: 'en' | 'ne' */
export function formatBs(
  value: Date | string | null | undefined,
  lang: 'en' | 'ne' = 'en',
  fmt = 'DD MMMM YYYY',
): string {
  if (!value) return '';
  let d: Date;
  if (value instanceof Date) d = value;
  else {
    // A bare 'YYYY-MM-DD' is a calendar date, not an instant: build it in local time so
    // the BS day never shifts with the viewer's timezone.
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
  }
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new NepaliDate(d).format(fmt, lang === 'ne' ? 'np' : 'en');
  } catch {
    return '';
  }
}

/** First and last AD day of a BS month (month 0-indexed). */
export function bsMonthRange(year: number, month: number): { from: string; to: string } {
  return { from: bsToAd(year, month, 1), to: bsToAd(year, month, daysInBsMonth(year, month)) };
}

/** BS month name for a BS year/month, e.g. 'Bhadra' (or Nepali script when lang is 'ne'). */
export function bsMonthName(year: number, month: number, lang: 'en' | 'ne' = 'en'): string {
  return formatBs(bsToAd(year, month, 1), lang, 'MMMM');
}

/** Years the date picker offers (the converter's table covers roughly this span). */
export const BS_MIN_YEAR = 1975;
export const BS_MAX_YEAR = 2099;

/** True when year / month (0-indexed) / date is a real BS date the converter can handle. */
export function isValidBs(year: number, month: number, date: number): boolean {
  if (year < BS_MIN_YEAR || year > BS_MAX_YEAR || month < 0 || month > 11 || date < 1) return false;
  try {
    if (date > daysInBsMonth(year, month)) return false;
    const back = adToBs(bsToAd(year, month, date));
    return !!back && back.year === year && back.month === month && back.date === date;
  } catch {
    return false;
  }
}
