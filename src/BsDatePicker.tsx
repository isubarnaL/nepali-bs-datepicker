import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent as ReactKeyboardEvent, type FocusEvent, type MouseEvent as ReactMouseEvent } from 'react';
import { createPortal } from 'react-dom';
import NepaliDate from 'nepali-date-converter';
import {
  BS_MAX_YEAR,
  BS_MIN_YEAR,
  adToBs,
  bsMonthName,
  bsToAd,
  daysInBsMonth,
  todayBs,
  type BsDate,
} from './bs-date';
import { analyzeTyped, formatBsParts, layoutOf, maskNumeric, parseBsDate, toAscii, type BsDateFormat } from './parse';
import './BsDatePicker.css';

const TEXT = {
  en: { pick: 'Pick a date', typed: 'BS date (YYYY-MM-DD)',
    eYear: (a: number, b: number) => `Year must be between ${a} and ${b}`,
    eMonth: 'Month must be between 01 and 12',
    eDay: (n: number) => `Day must be between 01 and ${n} for this month`,
    eRange: 'This date is outside the allowed range',
    eFormat: (ex: string) => `Couldn't read this date. Try ${ex}`, year: 'Year', month: 'Month', open: 'Open calendar', today: 'Today', prev: 'Previous month', next: 'Next month' },
  ne: { pick: 'मिति छान्नुहोस्', typed: 'मिति (वर्ष-महिना-गते)',
    eYear: (a: number, b: number) => `वर्ष ${a} देखि ${b} बीच हुनुपर्छ`,
    eMonth: 'महिना 01 देखि 12 बीच हुनुपर्छ',
    eDay: (n: number) => `यस महिनाको गते 01 देखि ${n} बीच हुनुपर्छ`,
    eRange: 'यो मिति अनुमति दिइएको सीमा बाहिर छ',
    eFormat: (ex: string) => `यो मिति पढ्न सकिएन। यस्तो लेख्नुहोस्: ${ex}`, year: 'वर्ष', month: 'महिना', open: 'पात्रो खोल्नुहोस्', today: 'आज', prev: 'अघिल्लो महिना', next: 'अर्को महिना' },
};
const POP_WIDTH = 288;
const POP_HEIGHT = 400;

const NE_DIGITS = '०१२३४५६७८९';

type SelOption = { value: number; label: string };

/** Themed dropdown (replaces the browser's own select list, which cannot be styled). */
function BsSelect({
  value,
  options,
  onChange,
  label,
  numeric,
}: {
  value: number;
  options: SelOption[];
  onChange: (v: number) => void;
  label: string;
  numeric?: boolean;
}) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const typed = useRef({ buf: '', at: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const current = options.find((o) => o.value === value);

  const openList = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const choose = (i: number) => {
    const o = options[i];
    if (o) onChange(o.value);
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [open]);

  // Keep the highlighted row in view (centered when the list first opens).
  useLayoutEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const row = list?.children[active] as HTMLElement | undefined;
    if (!list || !row) return;
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
  }, [open, active]);
  useLayoutEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const row = list?.children[active] as HTMLElement | undefined;
    if (list && row) list.scrollTop = row.offsetTop - list.clientHeight / 2 + row.offsetHeight / 2;
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const onKeyDown = (e: ReactKeyboardEvent) => {
    const last = options.length - 1;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        return;
      case 'ArrowDown':
        e.preventDefault();
        setActive((a) => Math.min(last, a + 1));
        return;
      case 'ArrowUp':
        e.preventDefault();
        setActive((a) => Math.max(0, a - 1));
        return;
      case 'Home':
        e.preventDefault();
        setActive(0);
        return;
      case 'End':
        e.preventDefault();
        setActive(last);
        return;
      case 'Enter':
      case ' ':
        e.preventDefault();
        choose(active);
        return;
      case 'Tab':
        setOpen(false);
        return;
    }
    // Type-ahead: "2083" jumps to that year, "Bha" to Bhadra.
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      const now = Date.now();
      const t = typed.current;
      t.buf = (now - t.at > 700 ? '' : t.buf) + e.key.toLowerCase();
      t.at = now;
      const i = options.findIndex(
        (o) => o.label.toLowerCase().startsWith(t.buf) || (numeric && String(o.value).startsWith(t.buf)),
      );
      if (i >= 0) setActive(i);
    }
  };

  return (
    <span className="bsdp-sel" ref={wrapRef} data-bsdp-sel-open={open}>
      <button
        type="button"
        className="bsdp-select"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
      >
        <span>{current?.label}</span>
        <svg width="10" height="6" viewBox="0 0 10 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M1 1l4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div className="bsdp-list" role="listbox" aria-label={label} ref={listRef}>
          {options.map((o, i) => (
            <div
              key={o.value}
              role="option"
              aria-selected={o.value === value}
              className={`bsdp-opt${o.value === value ? ' is-selected' : ''}${i === active ? ' is-active' : ''}`}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(i)}
            >
              {o.label}
            </div>
          ))}
        </div>
      )}
    </span>
  );
}

function weekdayLabels(libLang: 'np' | 'en') {
  const t = new NepaliDate();
  const sunday = new NepaliDate(t.getYear(), t.getMonth(), t.getDate());
  sunday.setDate(t.getDate() - t.getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const d = new NepaliDate(sunday.getYear(), sunday.getMonth(), sunday.getDate());
    d.setDate(sunday.getDate() + i);
    return d.format('dd', libLang);
  });
}

/**
 * Bikram Sambat date picker.
 *  value    : AD 'YYYY-MM-DD' string (what is stored in the database)
 *  onChange : (adIso: string) => void
 *  min/max  : AD 'YYYY-MM-DD' (optional)
 *
 * The calendar opens in a portal with fixed positioning so it is never clipped by
 * scrolling panels. Inside a modal it is rendered within the modal's own <dialog>, because
 * a dialog opened with showModal() would otherwise cover it.
 */
export interface BsDatePickerProps {
  /** Selected date as an AD (Gregorian) ISO string `'YYYY-MM-DD'`. Empty string / null / undefined = no date. */
  value?: string | null;
  /** Called with an AD `'YYYY-MM-DD'` string whenever a valid date is picked or typed, and with `''` when the field is cleared. */
  onChange?: (adIso: string) => void;
  /** Earliest selectable date, AD `'YYYY-MM-DD'`. */
  min?: string;
  /** Latest selectable date, AD `'YYYY-MM-DD'`. */
  max?: string;
  /** Language of month names, weekday labels and messages. Default `'en'`. */
  lang?: 'en' | 'ne';
  /** How the date is shown in the field. Default `'YYYY-MM-DD'`. Typing is accepted in many more styles regardless of this. */
  format?: BsDateFormat;
  disabled?: boolean;
  /** Placeholder text. Defaults to the format. */
  placeholder?: string;
  className?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
}

export function BsDatePicker({
  value,
  onChange,
  min,
  max,
  lang = 'en',
  format = 'YYYY-MM-DD',
  disabled,
  placeholder,
  className = '',
  ...aria
}: BsDatePickerProps) {
  const libLang = lang === 'ne' ? 'np' : 'en';
  const t = TEXT[lang] ?? TEXT.en;
  const fieldRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Where along the field the person pressed (undefined when opened with the keyboard).
  const anchorX = useRef<number | undefined>(undefined);
  const popRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const selected = useMemo(() => adToBs(value), [value]);
  const today = useMemo(() => todayBs(), []);
  const [view, setView] = useState<BsDate>(() => selected ?? today);
  // What the person is typing; null while the field simply mirrors the selected value.
  const [draft, setDraft] = useState<string | null>(null);

  useEffect(() => {
    if (selected) setView(selected);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (fieldRef.current?.contains(target) || popRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (e.target instanceof Element && e.target.closest('[data-bsdp-sel-open="true"]')) return;
        // Close only the calendar, not the dialog it is open inside.
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        inputRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  // Open next to where the person pressed: below the field when there is room, above it when there is more room
  // there. On a wide field the calendar lines up with the press (the icon is at the right end), not the left edge.
  useLayoutEffect(() => {
    if (!open) return undefined;
    const margin = 12;
    const place = () => {
      const r = fieldRef.current?.getBoundingClientRect();
      if (!r) return;
      const pop = popRef.current;
      const w = pop?.offsetWidth || Math.min(POP_WIDTH, window.innerWidth - 2 * margin);
      const h = pop?.offsetHeight || POP_HEIGHT;
      let left = r.left;
      if (anchorX.current !== undefined && r.width > w) {
        left = Math.min(Math.max(anchorX.current - w / 2, r.left), r.right - w);
      } else if (r.left + w > window.innerWidth - margin) {
        left = r.right - w;
      }
      left = Math.max(margin, Math.min(left, window.innerWidth - w - margin));
      const room = { below: window.innerHeight - r.bottom - margin, above: r.top - margin };
      const up = h > room.below && room.above > room.below;
      const top = Math.max(margin, Math.min(up ? r.top - h - 4 : r.bottom + 4, window.innerHeight - h - margin));
      setPos({ top, left });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, view.year, view.month]);

  const weekdays = useMemo(() => weekdayLabels(libLang), [libLang]);
  const firstWeekday = useMemo(
    () => new NepaliDate(view.year, view.month, 1).getDay(),
    [view.year, view.month],
  );
  const daysCount = useMemo(() => daysInBsMonth(view.year, view.month), [view.year, view.month]);

  const cells = useMemo(() => {
    const list: (number | null)[] = Array(firstWeekday).fill(null);
    for (let d = 1; d <= daysCount; d++) list.push(d);
    return list;
  }, [firstWeekday, daysCount]);

  const shiftMonth = (delta: number) =>
    setView((v) => {
      let month = v.month + delta;
      let year = v.year;
      while (month < 0) {
        month += 12;
        year -= 1;
      }
      while (month > 11) {
        month -= 12;
        year += 1;
      }
      return { ...v, year, month };
    });

  const outOfRange = (ad: string) => (!!min && ad < min) || (!!max && ad > max);

  const pick = (day: number) => {
    const ad = bsToAd(view.year, view.month, day);
    if (outOfRange(ad)) return;
    onChange?.(ad);
    setDraft(null);
    setOpen(false);
    inputRef.current?.focus();
  };

  const goToday = () => {
    setView(today);
    const ad = bsToAd(today.year, today.month, today.date);
    if (!outOfRange(ad)) {
      onChange?.(ad);
      setDraft(null);
      setOpen(false);
    }
  };

  const layout = layoutOf(format);
  const example = formatBsParts(2083, 9, 15, format, lang);
  const shown = selected ? formatBsParts(selected.year, selected.month, selected.date, format, lang) : '';
  const text = draft ?? shown;
  const [parseError, setParseError] = useState(false);
  // Letters (a month name) or a text format: leave what is typed alone and read it as a whole.
  const isFree = (v: string) => layout.text || /[^\d\s\-/.,]/.test(toAscii(v));

  const commitParsed = (v: string) => {
    const p = parseBsDate(v);
    if (!p) return false;
    setView((cur) => ({ ...cur, year: p.year, month: p.month, date: p.date }));
    const ad = bsToAd(p.year, p.month, p.date);
    if (!outOfRange(ad)) onChange?.(ad);
    return true;
  };

  const onType = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const next = isFree(raw) ? raw : maskNumeric(raw, layout);
    setDraft(next);
    setParseError(false);
    commitParsed(next);
  };

  // Say what is wrong as soon as the typed part cannot be a real date.
  const error = (() => {
    if (draft === null) return '';
    if (!isFree(draft)) {
      const problem = analyzeTyped(draft, layout.order);
      if (problem?.kind === 'year') return t.eYear(BS_MIN_YEAR, BS_MAX_YEAR);
      if (problem?.kind === 'month') return t.eMonth;
      if (problem?.kind === 'day') return t.eDay(problem.maxDay ?? 32);
    }
    const p = parseBsDate(draft);
    if (p && outOfRange(bsToAd(p.year, p.month, p.date))) return t.eRange;
    if (parseError) return t.eFormat(example);
    return '';
  })();
  const invalid = !!error;

  const onBlur = (e: FocusEvent<HTMLInputElement>) => {
    if (fieldRef.current?.contains(e.relatedTarget as Node)) return;
    if (draft === '' && value) onChange?.(''); // emptied on purpose, like a native date input
    setParseError(false);
    setDraft(null); // incomplete or invalid text reverts to the last good date
  };

  const toggleCalendar = (e: ReactMouseEvent) => {
    anchorX.current = e.detail > 0 ? e.clientX : undefined;
    setOpen((o) => !o);
  };

  const monthNames = useMemo(
    () => Array.from({ length: 12 }, (_, i) => bsMonthName(view.year, i, lang)),
    [view.year, lang],
  );
  const yearOptions = useMemo(() => {
    const lo = Math.max(BS_MIN_YEAR, adToBs(min)?.year ?? BS_MIN_YEAR);
    const hi = Math.min(BS_MAX_YEAR, adToBs(max)?.year ?? BS_MAX_YEAR);
    const list: number[] = [];
    for (let y = lo; y <= hi; y++) list.push(y);
    if (!list.includes(view.year)) list.push(view.year);
    return list.sort((a, b) => a - b);
  }, [min, max, view.year]);

  return (
    <div className={`bsdp ${className}`}>
      <div ref={fieldRef} className={`bsdp-field${invalid ? ' is-invalid' : ''}${disabled ? ' is-disabled' : ''}`}>
        <input
          ref={inputRef}
          type="text"
          inputMode={layout.text ? 'text' : 'numeric'}
          autoComplete="off"
          className="bsdp-input"
          disabled={disabled}
          value={text}
          placeholder={placeholder || (layout.text ? 'DD Month YYYY' : format)}
          aria-label={aria['aria-labelledby'] ? undefined : aria['aria-label'] ?? t.typed}
          aria-labelledby={aria['aria-labelledby']}
          aria-describedby={aria['aria-describedby']}
          aria-invalid={invalid || undefined}
          onChange={onType}
          onBlur={onBlur}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && draft && !parseBsDate(draft)) {
              e.preventDefault(); // do not submit a form with text that is not a date
              setParseError(true);
              return;
            }
            if (e.key === 'ArrowDown' && e.altKey) {
              e.preventDefault();
              anchorX.current = undefined;
              setOpen(true);
            }
          }}
        />
        <button
          type="button"
          className="bsdp-icon"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={t.open}
          onClick={toggleCalendar}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
        </button>
      </div>

      {error && (
        <div className="bsdp-error" role="alert">
          {error}
        </div>
      )}

      {open &&
        createPortal(
          <div
            ref={popRef}
            role="dialog"
            aria-label={t.pick}
            className="bsdp bsdp-pop"
            style={{ position: 'fixed', top: pos.top, left: pos.left }}
          >
            <div className="bsdp-head">
              <button
                type="button"
                className="bsdp-nav"
                onClick={() => shiftMonth(-1)}
                aria-label={t.prev}
              >
                ‹
              </button>
              <span className="bsdp-selects">
                <BsSelect
                  label={t.month}
                  value={view.month}
                  options={monthNames.map((n, i) => ({ value: i, label: n }))}
                  onChange={(m) => setView((v) => ({ ...v, month: m }))}
                />
                <BsSelect
                  label={t.year}
                  numeric
                  value={view.year}
                  options={yearOptions.map((y) => ({
                    value: y,
                    label: lang === 'ne' ? String(y).replace(/\d/g, (c) => NE_DIGITS[Number(c)]) : String(y),
                  }))}
                  onChange={(y) => setView((v) => ({ ...v, year: y }))}
                />
              </span>
              <button
                type="button"
                className="bsdp-nav"
                onClick={() => shiftMonth(1)}
                aria-label={t.next}
              >
                ›
              </button>
            </div>
            <div className="bsdp-grid bsdp-weekdays">
              {weekdays.map((w, i) => (
                <div key={i}>{w}</div>
              ))}
            </div>
            <div className="bsdp-grid">
              {cells.map((day, i) => {
                if (day === null) return <div key={`b${i}`} />;
                const ad = bsToAd(view.year, view.month, day);
                const isSel =
                  !!selected &&
                  selected.year === view.year &&
                  selected.month === view.month &&
                  selected.date === day;
                const isToday =
                  today.year === view.year && today.month === view.month && today.date === day;
                return (
                  <button
                    key={day}
                    type="button"
                    disabled={outOfRange(ad)}
                    onClick={() => pick(day)}
                    className={`bsdp-day${isSel ? ' is-selected' : isToday ? ' is-today' : ''}`}
                    aria-pressed={isSel}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
            <div className="bsdp-foot">
              <button type="button" onClick={goToday}>
                {t.today}
              </button>
            </div>
          </div>,
          // A modal is a <dialog> opened with showModal(), which sits in the browser's top layer
          // above everything else on the page. The calendar must live inside that dialog to be seen.
          fieldRef.current?.closest('dialog') ?? document.body,
        )}
    </div>
  );
}
