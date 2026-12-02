// Typing / parsing / formatting of BS dates in the picker's text field.
import { BS_MAX_YEAR, BS_MIN_YEAR, bsMonthName, daysInBsMonth, isValidBs } from './bs-date';

/** How the date is shown, and the layout the field helps you type in. */
export type BsDateFormat = 'YYYY-MM-DD' | 'YYYY/MM/DD' | 'DD-MM-YYYY' | 'DD/MM/YYYY' | 'DD MMMM YYYY';

export type Layout = { order: 'YMD' | 'DMY'; sep: string; text: boolean };

const NE_DIGITS = '०१२३४५६७८९';
const pad2 = (n: number) => String(n).padStart(2, '0');

/** Nepali numerals -> 0-9. */
export const toAscii = (s: string) => s.replace(/[०-९]/g, (c) => String(NE_DIGITS.indexOf(c)));

export function layoutOf(format: BsDateFormat): Layout {
  if (format === 'DD MMMM YYYY') return { order: 'DMY', sep: ' ', text: true };
  return { order: format.startsWith('Y') ? 'YMD' : 'DMY', sep: format.includes('/') ? '/' : '-', text: false };
}

/** A BS date (month 0-indexed) as text in the given format. Month names follow `lang`. */
export function formatBsParts(
  year: number,
  month: number,
  date: number,
  format: BsDateFormat = 'YYYY-MM-DD',
  lang: 'en' | 'ne' = 'en',
): string {
  const l = layoutOf(format);
  if (l.text) return `${pad2(date)} ${bsMonthName(year, month, lang)} ${year}`;
  const parts = l.order === 'YMD' ? [year, pad2(month + 1), pad2(date)] : [pad2(date), pad2(month + 1), year];
  return parts.join(l.sep);
}

// Common spellings, English and Nepali. The converter's own month names are added at runtime.
const ALIASES: string[][] = [
  ['baisakh', 'baishakh', 'boishakh', 'vaisakh', 'बैशाख', 'वैशाख'],
  ['jestha', 'jeth', 'jyestha', 'jyeshtha', 'जेठ', 'जेष्ठ'],
  ['ashadh', 'ashad', 'asadh', 'asar', 'असार', 'आषाढ'],
  ['shrawan', 'srawan', 'sawan', 'saun', 'साउन', 'श्रावण'],
  ['bhadra', 'bhadau', 'भदौ', 'भाद्र'],
  ['ashwin', 'aswin', 'asoj', 'ashoj', 'असोज', 'आश्विन'],
  ['kartik', 'kattik', 'कार्तिक', 'कात्तिक'],
  ['mangsir', 'mangshir', 'margashirsha', 'मंसिर', 'मङ्सिर', 'मार्गशीर्ष'],
  ['poush', 'paush', 'push', 'पौष', 'पुष'],
  ['magh', 'माघ'],
  ['falgun', 'fagun', 'phalgun', 'फागुन', 'फाल्गुन'],
  ['chaitra', 'chait', 'चैत', 'चैत्र'],
];

let monthTable: string[][] | null = null;
function months(): string[][] {
  if (!monthTable) {
    monthTable = ALIASES.map((names, i) => {
      const all = [...names];
      for (const lang of ['en', 'ne'] as const) {
        try {
          all.push(bsMonthName(2080, i, lang));
        } catch {
          /* converter name unavailable; aliases still work */
        }
      }
      return all.map((n) => n.toLowerCase().normalize('NFC'));
    });
  }
  return monthTable;
}

/** 'magh', 'Mag', 'माघ' -> 9. Returns -1 when unknown or ambiguous (e.g. 'ash'). */
function monthFromName(token: string): number {
  const table = months();
  const exact = table.findIndex((names) => names.includes(token));
  if (exact >= 0) return exact;
  const minLen = /^[\x00-\x7f]*$/.test(token) ? 3 : 2;
  if (token.length < minLen) return -1;
  const hits = table.map((names, i) => (names.some((n) => n.startsWith(token)) ? i : -1)).filter((i) => i >= 0);
  return hits.length === 1 ? hits[0] : -1;
}

/**
 * Read a typed BS date. Accepts 2083-09-15, 2083/9/15, 15-9-2083, 15.09.2083, 20830915,
 * "15 Magh 2083", "Magh 15, 2083", Nepali digits and Nepali month names.
 * Four-digit year first = year-month-day, four-digit year last = day-month-year.
 * Returns month 0-indexed, or null when it is not a real date.
 */
export function parseBsDate(input: string): { year: number; month: number; date: number } | null {
  const s = toAscii(input).trim().toLowerCase().normalize('NFC');
  if (!s) return null;
  const inRange = (y: number) => y >= BS_MIN_YEAR && y <= BS_MAX_YEAR;
  let y: number, m: number, d: number;

  if (/^\d{8}$/.test(s)) {
    if (inRange(+s.slice(0, 4))) [y, m, d] = [+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6)];
    else if (inRange(+s.slice(4))) [d, m, y] = [+s.slice(0, 2), +s.slice(2, 4) - 1, +s.slice(4)];
    else return null;
  } else {
    const tokens = s.split(/[\s\-/.,_]+/).filter(Boolean);
    if (tokens.length !== 3) return null;
    const isNum = (t: string) => /^\d+$/.test(t);
    const words = tokens.filter((t) => !isNum(t));
    if (words.length === 1) {
      m = monthFromName(words[0]);
      if (m < 0) return null;
      const nums = tokens.filter(isNum);
      const yi = nums.findIndex((n) => n.length === 4);
      if (yi < 0 || nums[1 - yi].length > 2) return null;
      y = +nums[yi];
      d = +nums[1 - yi];
    } else if (words.length === 0) {
      const [a, b, c] = tokens;
      if (a.length === 4 && b.length <= 2 && c.length <= 2) [y, m, d] = [+a, +b - 1, +c];
      else if (c.length === 4 && a.length <= 2 && b.length <= 2) [d, m, y] = [+a, +b - 1, +c];
      else return null;
    } else return null;
  }
  return isValidBs(y, m, d) ? { year: y, month: m, date: d } : null;
}

/** Year-first or day-first, judged from what is typed so far (falls back to the field's own layout). */
export function detectOrder(text: string, fallback: 'YMD' | 'DMY'): 'YMD' | 'DMY' {
  const m = /^(\d*)(\D?)/.exec(toAscii(text).trim());
  if (!m) return fallback;
  if (m[1].length >= 4) return 'YMD'; // e.g. a pasted 2083-09-15 in a day-first field
  if (m[1].length > 0 && m[2]) return 'DMY';
  return fallback;
}

/** Live masking for numeric layouts: digits and any separator typed become 2083-09-15 style text. */
export function maskNumeric(raw: string, layout: Layout): string {
  const max = detectOrder(raw, layout.order) === 'YMD' ? [4, 2, 2] : [2, 2, 4];
  const segs = [''];
  for (const ch of toAscii(raw)) {
    if (/\d/.test(ch)) {
      let i = segs.length - 1;
      if (segs[i].length >= max[i]) {
        if (i === 2) continue; // already complete
        segs.push('');
        i++;
      }
      segs[i] += ch;
    } else if (segs[segs.length - 1].length > 0 && segs.length < 3) {
      segs.push(''); // a typed separator starts the next part
    }
  }
  return segs.join(layout.sep);
}

export type TypedProblem = { kind: 'year' | 'month' | 'day'; maxDay?: number } | null;

/** What is already wrong with the numeric text typed so far (null = fine so far). */
export function analyzeTyped(text: string, fallbackOrder: 'YMD' | 'DMY'): TypedProblem {
  const order = detectOrder(text, fallbackOrder);
  const segs = text.split(/\D+/).filter(Boolean);
  const [ys, ms, ds] = order === 'YMD' ? [segs[0], segs[1], segs[2]] : [segs[2], segs[1], segs[0]];
  let y: number | null = null;
  if (ys && ys.length === 4) {
    y = +ys;
    if (y < BS_MIN_YEAR || y > BS_MAX_YEAR) return { kind: 'year' };
  }
  let mv: number | null = null;
  if (ms !== undefined) {
    mv = +ms;
    if (mv > 12 || (ms.length === 2 && mv === 0)) return { kind: 'month' };
    if (mv === 0) mv = null; // a lone "0" is the start of 01-09
  }
  if (ds !== undefined) {
    const dv = +ds;
    let maxDay = 32;
    try {
      if (y !== null && mv !== null) maxDay = daysInBsMonth(y, mv - 1);
    } catch {
      /* keep 32 */
    }
    if (dv > maxDay || (ds.length === 2 && dv === 0)) return { kind: 'day', maxDay };
  }
  return null;
}
