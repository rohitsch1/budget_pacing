/**
 * Paper receipts from a shop or restaurant. Unlike payment screens they name the shop at the top, print
 * several amounts, and often have no currency sign, so the total has to be found by its label.
 */
const TOTAL_BEST = /\b(?:grand total|total due|amount due|balance due|total to pay|net payable|net amount|amount payable|total amount|bill total|order total)\b/i;
const TOTAL = /^\W*total\b(?!\s*(?:items?|qty|quantity|savings?|saved|discount|tax|gst|vat|points|articles?|number|no\b))/i;
const TILL_WORDS = /\b(?:sub\s?-?total|tax|gst|cgst|sgst|vat|cashier|qty|receipt|invoice|bill no|thank you|change|server|table|tip|gratuity)\b/i;
const NOT_THE_TOTAL = /\b(?:sub\s?-?total|cash|change|tendered|tip|gratuity|you saved|savings?|discount)\b/i;
const MONEY = /(?<![\d.,/:-])(\d{1,3}(?:,\d{2,3})+(?:\.\d{2})?|\d+\.\d{2})(?![\d/:%]|\.\d)/g;
const MONEY_OR_WHOLE = /(?<![\d.,/:-])(\d{1,3}(?:,\d{2,3})+(?:\.\d{2})?|\d+(?:\.\d{2})?)(?![\d/:%]|\.\d)/g;

const value = (s: string) => Math.round(Number(s.replace(/,/g, '')) * 100) / 100;
const amounts = (l: string, whole = false) => Array.from(l.matchAll(whole ? MONEY_OR_WHOLE : MONEY), (m) => value(m[1])).filter((v) => v > 0);

export function isTillReceipt(lines: string[]): boolean {
  return lines.some((l) => TOTAL.test(l) || TOTAL_BEST.test(l)) && lines.some((l) => TILL_WORDS.test(l));
}

/** The amount paid. `sure` is false when labels and numbers were read as separate columns and it had to be worked out. */
export function tillTotal(lines: string[]): { value: number; sure: boolean } | null {
  for (const re of [TOTAL_BEST, TOTAL]) {
    for (let i = lines.length - 1; i >= 0; i--) {
      if (!re.test(lines[i]) || /\bsub\s?-?total\b/i.test(lines[i])) continue;
      const here = amounts(lines[i], true);
      if (here.length) return { value: here[here.length - 1], sure: true };
    }
  }
  // Label on one line, number on another. Read column by column, the next number can belong to a different label.
  const all = lines.filter((l) => !(NOT_THE_TOTAL.test(l) && amounts(l).length)).flatMap((l) => amounts(l));
  if (!all.length) return null;
  const max = Math.max(...all);
  if (lines.some((l) => /\bchange\b/i.test(l))) {
    // cash handed over = total + change, and the total is printed first
    for (let a = 0; a < all.length; a++)
      for (let b = a + 1; b < all.length; b++) if (Math.abs(all[a] + all[b] - max) < 0.005 && all.lastIndexOf(max) > a && all.lastIndexOf(max) < b) return { value: all[a], sure: false };
  }
  return { value: max, sure: false };
}

const NOT_A_NAME =
  /^(?:receipt|sales receipt|tax invoice|invoice|retail invoice|bill|cash memo|customer copy|merchant copy|duplicate|original|order|table|server|store\s*#|tel|phone|ph\b|date|time|www|http|thank|gst|vat|tin|fssai|cashier|reg|sub\s?-?total|total|qty|item|visa|mastercard|cash|open|hours|dine|take ?away)/i;
const SMALL = new Set(['the', 'and', 'of', 'bar', 'pub', 'tea', 'for', 'at', 'in', 'big', 'joe', 'new', 'old']);

function tidy(name: string): string {
  if (name !== name.toUpperCase()) return name;
  return name
    .split(/\s+/)
    .map((w) => (w.length <= 3 && !SMALL.has(w.toLowerCase()) ? w : w.charAt(0) + w.slice(1).toLowerCase()))
    .join(' ');
}

/** The shop's name: the first line near the top that isn't an address, a date or a heading. */
export function tillShop(lines: string[]): string | null {
  for (const raw of lines.slice(0, 6)) {
    const l = raw.replace(/^\s*welcome to\s+/i, '').replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9.!)]+$/g, '').trim();
    if (/^welcome\b/i.test(l) || NOT_A_NAME.test(l) || amounts(l).length) continue;
    if ((l.match(/[A-Za-z]/g) ?? []).length < 2 || l.length > 42) continue;
    if (/^\d+\s+\S+/.test(l) && /\b(?:st|street|ave|avenue|rd|road|blvd|dr|drive|ln|lane|hwy|way|floor|nagar|marg)\b/i.test(l)) continue;
    if (/\d{1,2}[/:.-]\d{2}/.test(l) || /\d{5,}/.test(l)) continue;
    return tidy(l.replace(/\s*#\s*\d+$/, ''));
  }
  return null;
}
