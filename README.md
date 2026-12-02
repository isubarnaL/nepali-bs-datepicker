# nepali-bikram-sambat-datepicker

React date picker for the **Bikram Sambat (BS / Nepali / Vikram Samvat)** calendar, plus BS <-> AD helper functions. TypeScript types included.

**Use it when** an app needs users to pick or type a Nepali (BS) date, while the app and database keep storing normal AD (Gregorian) dates.

## Quick start

```bash
npm install nepali-bikram-sambat-datepicker
```

```tsx
import { useState } from 'react';
import { BsDatePicker } from 'nepali-bikram-sambat-datepicker';
import 'nepali-bikram-sambat-datepicker/styles.css'; // required, the component is unstyled without it

export function Example() {
  const [date, setDate] = useState(''); // AD 'YYYY-MM-DD', or '' for no date
  return <BsDatePicker value={date} onChange={setDate} />;
}
```

## Key facts (read these before writing code)

- **`value` and `onChange` use AD dates** as `'YYYY-MM-DD'` strings. The picker shows and accepts BS, but you store AD. Never pass a BS string as `value`.
- `onChange('')` is called when the user clears the field.
- BS **months are 0-indexed** in all helpers (Baisakh = 0, Chaitra = 11). Dates and years are normal numbers.
- Supported BS years: **1975-2099**.
- Import `nepali-bikram-sambat-datepicker/styles.css` once.
- Client component (`'use client'` is included), safe in Next.js app router. Needs React 17+.
- The user can pick from a calendar (with year and month dropdowns) or **type** the date, see "What users can type".
- Works inside `<dialog>` modals and scrolling panels (the calendar is portaled).

## Component

```ts
import { BsDatePicker, type BsDatePickerProps, type BsDateFormat } from 'nepali-bikram-sambat-datepicker';
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `value` | `string \| null` | | AD `'YYYY-MM-DD'` |
| `onChange` | `(adIso: string) => void` | | AD `'YYYY-MM-DD'`, or `''` when cleared |
| `min` | `string` | | AD `'YYYY-MM-DD'`, earliest allowed |
| `max` | `string` | | AD `'YYYY-MM-DD'`, latest allowed |
| `lang` | `'en' \| 'ne'` | `'en'` | month names, weekdays, messages |
| `format` | `BsDateFormat` | `'YYYY-MM-DD'` | how the date is shown (below) |
| `disabled` | `boolean` | `false` | |
| `placeholder` | `string` | the format | |
| `className` | `string` | | added to the wrapper |
| `aria-label`, `aria-labelledby`, `aria-describedby` | `string` | | accessibility |

`BsDateFormat` = `'YYYY-MM-DD' | 'YYYY/MM/DD' | 'DD-MM-YYYY' | 'DD/MM/YYYY' | 'DD MMMM YYYY'` (the last shows e.g. `15 Magh 2083`).

## Examples

Nepali UI, day-first display:

```tsx
<BsDatePicker value={date} onChange={setDate} lang="ne" format="DD/MM/YYYY" />
```

Limit the range (limits are AD):

```tsx
<BsDatePicker value={date} onChange={setDate} min="2026-01-01" max="2026-12-31" />
```

In a form with a label:

```tsx
<label id="dob-label">Date of birth</label>
<BsDatePicker aria-labelledby="dob-label" value={dob} onChange={setDob} />
```

Show a stored AD date as BS text (no component needed):

```ts
import { formatBs } from 'nepali-bikram-sambat-datepicker';
formatBs('2026-12-01');              // BS date text, e.g. '16 Mangsir 2083'
formatBs('2026-12-01', 'ne');        // Nepali script
formatBs('2026-12-01', 'en', 'YYYY-MM-DD');
```

Custom theme:

```css
.bsdp {
  --bsdp-primary: #1d4ed8;
  --bsdp-primary-fg: #fff;
  --bsdp-bg: #fff;
  --bsdp-fg: #111827;
  --bsdp-muted: #6b7280;
  --bsdp-border: #e5e7eb;
  --bsdp-hover: #f3f4f6;
  --bsdp-error: #c0392b;
}
```

## What users can type

Whatever `format` is set, all of these are understood and rewritten in the chosen format:

| Typed | Meaning |
| --- | --- |
| `2083-09-15`, `2083/9/15`, `2083.9.15`, `20830915` | year, month, day |
| `15-9-2083`, `15/09/2083`, `15.9.2083` | day, month, year |
| `15 Magh 2083`, `Magh 15, 2083`, `15 mag 2083` | month names in any order, 3+ letters |
| `15 Asar 2083`, `15 Saun 2083` | common alternative spellings |
| `२०८३-०९-१५`, `१५ माघ २०८३` | Nepali digits and month names |

Four-digit year first = year-month-day; four-digit year last = day-month-year. Two-digit years and ambiguous month prefixes (`ash`) are rejected with an inline error message. Numeric formats insert separators as the user types.

## Helper functions

All pure, no React needed. Months are 0-indexed.

```ts
import {
  adToBs, bsToAd, todayBs, formatBs, formatBsParts, parseBsDate,
  daysInBsMonth, bsMonthRange, bsMonthName, isValidBs, BS_MIN_YEAR, BS_MAX_YEAR,
} from 'nepali-bikram-sambat-datepicker';
```

| Function | Returns |
| --- | --- |
| `adToBs('2026-12-01')` | `{ year, month, date, day } \| null` (`day` = weekday 0-6, Sunday = 0) |
| `bsToAd(2083, 7, 16)` | AD `'YYYY-MM-DD'` |
| `todayBs()` | today as `{ year, month, date, day }` |
| `formatBs(adDateOrIso, lang?, fmt?)` | BS text, `lang` `'en' \| 'ne'`, `fmt` default `'DD MMMM YYYY'` |
| `formatBsParts(y, m, d, format?, lang?)` | text for a BS date in a `BsDateFormat` |
| `parseBsDate(text)` | `{ year, month, date } \| null`, accepts the typed styles above |
| `daysInBsMonth(y, m)` | 29-32 |
| `bsMonthRange(y, m)` | `{ from, to }` as AD ISO strings, first and last day of the BS month |
| `bsMonthName(y, m, lang?)` | month name |
| `isValidBs(y, m, d)` | boolean |

## Common mistakes

- Passing a BS date string like `'2083-09-15'` as `value` (it must be AD).
- Forgetting `import 'nepali-bikram-sambat-datepicker/styles.css'`.
- Using 1-indexed months with the helpers (`bsToAd(2083, 9, 15)` is Magh 15, not Poush).
- Expecting a `Date` object: the value is always a string.

## License

MIT
