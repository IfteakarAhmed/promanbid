// Deterministic text tools. No model is involved in this file.
export const MAX_CHARS = 20000;

export function redact(input: string) {
  let removed = 0;
  const sub = (label: string) => () => { removed++; return label; };
  const text = input
    .replace(/\r\n?/g, "\n")
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, sub("[email removed]"))
    .replace(/(?:\+|\b00)\d[\d ()-]{7,16}\d\b/g, sub("[phone removed]"))
    .replace(/\b01[3-9]\d{2}[- ]?\d{6}\b/g, sub("[phone removed]"))
    .replace(/\b(?:\d{17}|\d{13}|\d{10})\b/g, sub("[ID number removed]"));
  return { text, removed };
}

const HARD = /\b(shall|must|required|mandatory|failure to|will result in (?:rejection|disqualification)|will be rejected)\b|অবশ্যই|বাধ্যতামূলক|বাতিল/gi;
const SOFT = /\b(should|preferred|desirable)\b/i;
export const REJECT = /result in (?:the )?(?:rejection|disqualification)|will be (?:rejected|disqualified)|without further evaluation|বাতিল/i;

export type Span = { start: number; end: number };
export function sentences(text: string): (Span & { text: string })[] {
  const out: (Span & { text: string })[] = [];
  const re = /[^\n]+/g;
  let line: RegExpExecArray | null;
  while ((line = re.exec(text))) {
    let from = 0;
    const s = line[0];
    const cut = /(?<!\b(?:No|Ltd|Inc|approx|e\.g|i\.e|Mr|Ms|Dr|\d))[.!?।](?=\s+\S)/g;
    let m: RegExpExecArray | null;
    const push = (a: number, b: number) => {
      const raw = s.slice(a, b);
      const t = raw.trim();
      if (t) { const st = line!.index + a + raw.indexOf(t); out.push({ start: st, end: st + t.length, text: t }); }
    };
    while ((m = cut.exec(s))) { push(from, m.index + 1); from = m.index + 1; }
    push(from, s.length);
  }
  return out;
}
export function scanWords(text: string): (Span & { word: string })[] {
  return [...text.matchAll(HARD)].map((m) => ({ start: m.index, end: m.index + m[0].length, word: m[0] }));
}
export function obligationSentences(text: string) {
  return sentences(text).filter((s) => s.text.length > 20 && s.text.match(HARD));
}
export const isSoft = (s: string) => SOFT.test(s) && !s.match(HARD);

const canon = (c: string) => (/\s/.test(c) ? " " : /[“”„]/.test(c) ? '"' : /[‘’]/.test(c) ? "'" : /[–—]/.test(c) ? "-" : c.toLowerCase());
function normalised(text: string) {
  let s = "";
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = canon(text[i]);
    if (c === " " && (s === "" || s.endsWith(" "))) continue;
    s += c[0] ?? ""; map.push(i);
  }
  return { s, map };
}
/** Finds a quote after whitespace is normalised. Null means the row is Unverified. */
export function findQuote(text: string, quote: string | null | undefined): Span | null {
  const q = normalised(quote ?? "").s.trim();
  if (q.length < 8) return null;
  const { s, map } = normalised(text);
  const at = s.indexOf(q);
  return at < 0 ? null : { start: map[at], end: map[at + q.length - 1] + 1 };
}
export function headingAt(text: string, offset: number): string | null {
  const lines = text.slice(0, offset).split("\n").reverse();
  for (const l of lines) {
    const t = l.trim();
    if (t.length < 90 && /^(section|annex|appendix|part|schedule|addendum|ধারা|পরিশিষ্ট|\d+(\.\d+)*[.)]?\s+[A-Z])/i.test(t) && !/[.;]$/.test(t)) return t;
  }
  return null;
}

const STOP = new Set("the and for with that this from will shall must are has have been its their they any all each not who which into onto than then per may can bidder bidders proposal provide include including submit required require at least of on in to a an is be as by or it our we your you".split(" "));
export function tokens(s: string): Set<string> {
  return new Set((s.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => (/^[a-z]+$/.test(w) ? w.replace(/(ings?|ed|es|s)$/, "") : w)));
}
export function similarity(a: string, b: string): number {
  const x = tokens(a), y = tokens(b);
  if (!x.size || !y.size) return 0;
  let n = 0;
  for (const t of x) if (y.has(t)) n++;
  return (2 * n) / (x.size + y.size);
}

const MONTHS: Record<string, number> = {};
"january february march april may june july august september october november december".split(" ").forEach((m, i) => { MONTHS[m] = i + 1; MONTHS[m.slice(0, 3)] = i + 1; });
"জানুয়ারি ফেব্রুয়ারি মার্চ এপ্রিল মে জুন জুলাই আগস্ট সেপ্টেম্বর অক্টোবর নভেম্বর ডিসেম্বর".split(" ").forEach((m, i) => { MONTHS[m.normalize("NFC")] = i + 1; });
const ascii = (s: string) => s.normalize("NFC").replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x9e6));
const ZONES: [RegExp, string][] = [
  [/copenhagen|denmark|\bCES?T\b/i, "Europe/Copenhagen"], [/\bdhaka\b|bangladesh|ঢাকা|বাংলাদেশ/i, "Asia/Dhaka"], [/london|united kingdom|\bBST\b|\bGMT\b/i, "Europe/London"],
  [/new york|washington|\bE[SD]?T\b/, "America/New_York"], [/nairobi|\bEAT\b/, "Africa/Nairobi"], [/delhi|india|\bIST\b/, "Asia/Kolkata"], [/geneva|zurich/i, "Europe/Zurich"], [/singapore|\bSGT\b/, "Asia/Singapore"], [/\bUTC\b/, "UTC"],
];
const p2 = (n: number) => String(n).padStart(2, "0");

export function parseDate(raw: string): { date: string; time: string | null } | null {
  const s = ascii(raw);
  let y = 0, mo = 0, d = 0;
  const iso = s.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  const dmy = s.match(/(\d{1,2})(?:st|nd|rd|th)?\s+([\p{L}\p{M}]+),?\s+(20\d{2})/u);
  const mdy = s.match(/([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2})/);
  if (iso) [y, mo, d] = [+iso[1], +iso[2], +iso[3]];
  else if (dmy && MONTHS[dmy[2].toLowerCase()]) [y, mo, d] = [+dmy[3], MONTHS[dmy[2].toLowerCase()], +dmy[1]];
  else if (mdy && MONTHS[mdy[1].toLowerCase()]) [y, mo, d] = [+mdy[3], MONTHS[mdy[1].toLowerCase()], +mdy[2]];
  if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  let time: string | null = null;
  const ap = s.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*([ap])\.?m\b/i);
  const h24 = s.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  const bn = s.match(/(সকাল|দুপুর|বিকাল|বিকেল|সন্ধ্যা|রাত)\s*(\d{1,2})(?::(\d{2}))?/);
  if (ap) time = `${p2((+ap[1] % 12) + (ap[3].toLowerCase() === "p" ? 12 : 0))}:${ap[2] ?? "00"}`;
  else if (bn) time = `${p2((+bn[2] % 12) + (bn[1] === "সকাল" ? 0 : 12))}:${bn[3] ?? "00"}`;
  else if (h24) time = `${p2(+h24[1])}:${h24[2]}`;
  return { date: `${y}-${p2(mo)}-${p2(d)}`, time };
}
export function zonedToUtc(date: string, time: string, zone: string): string {
  const guess = Date.parse(`${date}T${time}:00Z`);
  const shift = (t: number) => {
    const f = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(t).map((p) => [p.type, p.value]));
    return Date.parse(`${f.year}-${f.month}-${f.day}T${f.hour}:${f.minute}:00Z`) - t;
  };
  const first = guess - shift(guess);
  return new Date(guess - shift(first)).toISOString();
}
export type Meta = { title: string | null; buyer: string | null; deadline_local: string | null; deadline_utc: string | null; time_zone: string | null; zone_assumed: boolean };
export function detectMeta(text: string): Meta {
  const label = (re: RegExp) => text.match(re)?.[1]?.trim().slice(0, 140) ?? null;
  const buyer = label(/^(?:issued by|buyer|procuring entity|issuing organi[sz]ation|client|ক্রয়কারী|ক্রয়কারী)\s*[:：]\s*(.+)$/im);
  const title = label(/^(?:title|project|tender title|request for proposals?|শিরোনাম)\s*[:：]\s*(.+)$/im) ?? (text.split("\n").find((l) => l.trim())?.trim().slice(0, 140) || null);
  const cands = sentences(text)
    .map((s) => ({ s, d: parseDate(s.text), score: (/deadline|no later than|closing|শেষ সময়|শেষ সময়|জমা/i.test(s.text) ? 3 : 0) + (/submi|received/i.test(s.text) ? 1 : 0) + (/clarification|question|certificate|expire/i.test(s.text) ? -3 : 0) }))
    .filter((c) => c.d && c.score > 0).sort((a, b) => b.score - a.score || a.s.start - b.s.start);
  const best = cands[0];
  const near = best?.s.text ?? "";
  const zone = (ZONES.find(([re]) => re.test(near)) ?? ZONES.find(([re]) => re.test(text)))?.[1] ?? null;
  if (!best?.d) return { title, buyer, deadline_local: null, deadline_utc: null, time_zone: zone, zone_assumed: false };
  const time = best.d.time ?? "23:59";
  return { title, buyer, deadline_local: `${best.d.date} ${time}`, deadline_utc: zonedToUtc(best.d.date, time, zone ?? "Asia/Dhaka"), time_zone: zone ?? "Asia/Dhaka", zone_assumed: !zone };
}
export function pageLimits(text: string) {
  return sentences(text).flatMap((s) => {
    const m = ascii(s.text).match(/(\d{1,3})\s*(?:A4\s+)?pages?\b/i);
    return m ? [{ pages: +m[1], quote: s.text, start: s.start, location: headingAt(text, s.start) }] : [];
  });
}
