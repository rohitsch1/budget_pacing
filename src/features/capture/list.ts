/**
 * Reads a payment app's history screen (many payments in one screenshot) into rows.
 *
 * Text recognition returns such a screen in one of two shapes: row by row (name, date, amount, name, …) or
 * column by column (every name, then every amount). Both are handled; anything else returns null and the
 * normal single-payment reader takes over. Every row is shown to the user before it is saved.
 *
 * Pure TypeScript, tested with: node --experimental-strip-types src/features/capture/list.run.mts
 */
import type { CurrencyCode } from '@/domain/types';

import { APPS, cleanPayee, currencyOf, findDateIn, normalizeLine, suggestCategory, timeIn, toNumber } from './parser.ts';
import { isTillReceipt } from './till.ts';

export interface ListRow {
  amount: number;
  currency: CurrencyCode;
  incoming: boolean;
  /** failed, declined, cancelled or still pending: not a spend */
  notDone: boolean;
  payee: string | null;
  /** local date-time ISO */
  at: string;
  /** false when the screen gave no date for it */
  dated: boolean;
  category: string | null;
}

export interface PaymentList {
  app: string | null;
  rows: ListRow[];
}

const SYM = '(?:₹|rs\\.?|inr|us\\$|\\$|usd|€|eur|£|gbp|aed)';
const NUM = '(\\d{1,3}(?:,\\d{2,3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)';
/** An amount at the end of a line: needs a currency sign, a +/- sign or cents, so "Store 24" is not money. */
const TAIL = new RegExp(`^(.*?)\\s*([+\\-−]?)\\s*(${SYM})?\\s?([+\\-−]?)\\s?${NUM}\\s?(${SYM})?$`, 'i');
const NOT_ROW = /\b(balance|available|total|limit|cashback|reward|points|offer|fee|due|cash out|add (?:cash|money))\b/i;
const NOT_DONE = /\b(failed|declined|cancell?ed|pending|processing|expired|reversed)\b/i;
const IN = /\b(received|paid you|sent you|refund(?:ed)?|credited|deposit|money in|cash in|from)\b/i;
const HEADING =
  /^(?:activity|history|transactions?|transaction history|recent(?: activity| transactions)?|payments?|all|search.*|filters?|see all|statements?|home|money|completed|complete|success(?:ful)?|personal|business|friends|me|you|month|this (?:week|month)|last (?:week|month)|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*(?:\s+\d{4})?)$/i;
const LABEL = /^(?:paid to|sent to|received from|transfer(?:red)? to|payment to|debited from.*|credited to.*|to|from|you paid|you sent|paid|sent|received|bank transfer|card|upi)\s*:?$/i;

const pad = (n: number) => String(n).padStart(2, '0');

interface Money {
  before: string;
  value: number;
  currency: CurrencyCode | null;
  plus: boolean;
}

function moneyAt(line: string): Money | null {
  const m = TAIL.exec(line);
  if (!m) return null;
  const [, before, s1, c1, s2, raw, c2] = m;
  const sign = s1 || s2;
  if (!c1 && !c2 && !(sign && !before) && !/\.\d{2}$/.test(raw)) return null;
  if (/\d[:/.-]$/.test(before)) return null; // the end of a time or date
  const value = toNumber(raw);
  if (!(value > 0) || value >= 1e8) return null;
  return { before: before.trim(), value, currency: currencyOf(c1 ?? c2 ?? ''), plus: sign === '+' };
}

export function parseList(raw: string[], opts: { homeCurrency?: CurrencyCode; now?: Date } = {}): PaymentList | null {
  const now = opts.now ?? new Date();
  const lines = raw
    .flatMap((l) => String(l ?? '').split(/\r?\n/))
    .map(normalizeLine)
    .filter(Boolean)
    .filter((l, i) => !(i < 3 && /^\d{1,2}:\d{2}$/.test(l))); // the phone's own clock
  const text = lines.join('\n');
  const app = APPS.find((a) => a.re.test(text)) ?? null;
  if (!app && isTillReceipt(lines)) return null;
  const us = (opts.homeCurrency ?? 'USD') === 'USD' || app?.region === 'US';

  const day = (s: string): string | null => {
    const d = findDateIn(s, now, us, true);
    return d ? `${d.y}-${pad(d.m + 1)}-${pad(d.d)}` : null;
  };
  const time = (s: string): string | null => {
    const t = timeIn(s);
    return t ? `${pad(t.h)}:${pad(t.min)}` : null;
  };
  /** What is left of a line once dates and times are taken out: is it only a date? */
  const onlyWhen = (s: string) =>
    (!!day(s) || !!time(s)) &&
    !/[a-z]{2,}/i.test(
      s
        .replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/gi, '')
        .replace(/\b(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(?:day|sday|nesday|rsday|urday)?\b/gi, '')
        .replace(/\b(?:today|yesterday|just now|mins? ago|hours? ago|at|am|pm|st|nd|rd|th)\b/gi, '')
        .replace(/\d+(?:st|nd|rd|th|am|pm)\b/gi, ''),
    );

  type Tok = { k: 'when' | 'name' | 'label' | 'bad'; s: string } | { k: 'money'; s: string; m: Money };
  const toks: Tok[] = [];
  for (const s of lines) {
    if (onlyWhen(s)) {
      toks.push({ k: 'when', s });
      continue;
    }
    const m = NOT_ROW.test(s) ? null : moneyAt(s);
    if (m) toks.push({ k: 'money', s, m });
    else if (NOT_ROW.test(s) || HEADING.test(s) || (app && s.replace(app.re, '').trim().length < 2) || !/[a-z]{2}/i.test(s)) continue;
    else if (NOT_DONE.test(s) && s.split(' ').length <= 3) toks.push({ k: 'bad', s });
    else if (LABEL.test(s)) toks.push({ k: 'label', s });
    else toks.push({ k: 'name', s });
  }
  const count = toks.filter((t) => t.k === 'money').length;
  if (count < 3) return null;

  const currency = (m: Money): CurrencyCode => m.currency ?? (app?.region === 'IN' ? 'INR' : app?.region === 'US' ? 'USD' : (opts.homeCurrency ?? 'USD'));
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const make = (m: Money, name: string, around: string, when: string[], fallbackDay: string | null): ListRow => {
    const d = when.map(day).find(Boolean) ?? null;
    const t = when.map(time).find(Boolean) ?? '12:00';
    const incoming = m.plus || IN.test(around);
    const payee = cleanPayee(
      name
        .replace(/^(?:you (?:paid|sent)|paid to|sent to|received from|transfer(?:red)? to|payment to|refund from|to|from)\s+/i, '')
        .replace(/\s+(?:paid|sent) you\b.*$/i, '')
        .replace(/\s*[·•|]\s*.*$/, ''),
    );
    return {
      amount: Math.round(m.value * 100) / 100,
      currency: currency(m),
      incoming,
      notDone: NOT_DONE.test(around),
      payee,
      at: `${d ?? fallbackDay ?? today}T${t}:00`,
      dated: !!(d ?? fallbackDay),
      category: incoming ? null : suggestCategory(payee, around),
    };
  };

  // Column by column: the amounts come in one run, with the names somewhere before (or after) it.
  let run = 0;
  let best = 0;
  let bestEnd = -1;
  toks.forEach((t, i) => {
    run = t.k === 'money' && !t.m.before ? run + 1 : 0;
    if (run > best) {
      best = run;
      bestEnd = i;
    }
  });
  if (best >= 3 && best === count) {
    const money = toks.slice(bestEnd - best + 1, bestEnd + 1) as Extract<Tok, { k: 'money' }>[];
    const rest = [...toks.slice(0, bestEnd - best + 1), ...toks.slice(bestEnd + 1)];
    let names = rest.filter((t) => t.k === 'name').map((t) => t.s);
    const when = rest.filter((t) => t.k === 'when').map((t) => t.s).filter((s) => !/^\d{1,2}:\d{2}$/.test(s));
    if (names.length === best * 2) names = names.filter((_, i) => i % 2 === 0); // a name and a note for each
    const matched = names.length === best;
    // A status that can't be tied to one row makes the whole pairing unsafe.
    if (rest.some((t) => t.k === 'bad')) return null;
    return {
      app: app?.name ?? null,
      rows: money.map((t, i) => make(t.m, matched ? names[i] : '', matched ? names[i] : '', when.length === best ? [when[i]] : [], null)),
    };
  }

  // Row by row
  const groups: { t: Extract<Tok, { k: 'money' }>; names: string[]; when: string[]; around: string[] }[] = [];
  let buf: Tok[] = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.k !== 'money') {
      buf.push(t);
      continue;
    }
    const g = { t, names: buf.filter((x) => x.k === 'name').map((x) => x.s), when: buf.filter((x) => x.k === 'when').map((x) => x.s), around: buf.map((x) => x.s) };
    buf = [];
    if (t.m.before) g.names.push(t.m.before);
    g.around.push(t.s);
    groups.push(g);
  }
  // Dates printed under the amount belong to the row above: true when the text after the last amount has one and the first row has none.
  const under = buf.some((x) => x.k === 'when') && !groups[0].when.some((s) => day(s));
  if (under) {
    for (let i = 0; i < groups.length; i++) {
      const next = i + 1 < groups.length ? groups[i + 1].when : buf.filter((x) => x.k === 'when').map((x) => x.s);
      groups[i].when = next.slice(0, 1);
    }
  }
  // A status under the amount ("Failed") belongs to that row too.
  groups.forEach((g, i) => {
    const after = i + 1 < groups.length ? groups[i + 1].around[0] : buf[0]?.s;
    if (after && NOT_DONE.test(after) && after.split(' ').length <= 3) {
      g.around.push(after);
      if (i + 1 < groups.length) groups[i + 1].around.shift();
    }
  });
  // The first row also collects the screen's title; every row has as many text lines as the shortest one after it.
  const usual = Math.max(1, Math.min(...groups.slice(1).map((g) => g.names.length || 99), 99) % 99);
  let last: string | null = null;
  const rows = groups.map((g, i) => {
    const names = i === 0 ? g.names.slice(-usual) : g.names;
    if (!under) last = g.when.map(day).find(Boolean) ?? last;
    // A line ending in the amount carries the name itself; otherwise the first line of the row does.
    const name = g.t.m.before && !LABEL.test(g.t.m.before) ? g.t.m.before : (names[0] ?? '');
    return make(g.t.m, name, i === 0 ? [...g.around.filter((s) => !g.names.includes(s) || names.includes(s))].join(' ') : g.around.join(' '), g.when, last);
  });
  // A single receipt also shows a few amounts. A history has a different name on most rows.
  const named = rows.filter((r) => r.payee);
  if (named.length < 3 || named.length < rows.length * 0.6) return null;
  return { app: app?.name ?? null, rows };
}

/** Stored entries that already hold a row: same amount, same day, same way. Each entry can stand for one row only. */
export function alreadyAdded(rows: ListRow[], entries: { id: string; kind: string; amount: number; at: string }[]): boolean[] {
  const used = new Set<string>();
  return rows.map((r) => {
    const hit = entries.find((e) => !used.has(e.id) && (e.kind !== 'expense') === r.incoming && Math.abs(e.amount - r.amount) < 0.005 && e.at.slice(0, 10) === r.at.slice(0, 10));
    if (hit) used.add(hit.id);
    return !!hit;
  });
}
