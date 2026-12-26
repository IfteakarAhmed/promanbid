// The only place prices live. Change here and every screen follows.
export const MODEL_PRICES: Record<string, { in: number; out: number; source: string }> = {
  "gemini-3.5-flash-lite": { in: 0.3, out: 2.5, source: "USD per 1M tokens, third-party price trackers read 2026-12-26. Assumption until checked on Google's page." },
  "claude-haiku-5-5": { in: 0.1, out: 0.5, source: "USD per 1M tokens for prompts under 100K, third-party price trackers read 2026-12-26. Assumption until checked on Anthropic's page." },
};
export const DEFAULT_PRICE = { in: 1, out: 5, source: "Assumption for an unlisted model" };
export const priceOf = (model: string) => MODEL_PRICES[model] ?? DEFAULT_PRICE;
export const costOf = (model: string, i: number, o: number) => (i * priceOf(model).in + o * priceOf(model).out) / 1e6;
export const BDT_PER_USD = 115.4; // Assumption, implied by BDT 4,500 = about USD 39
export const HOSTING_SHARE_USD = 2; // Assumption: monthly hosting per paying workspace
export const FIXED_MONTHLY_USD = 45; // Assumption: hosting and database base plans per month
export const PLANS = {
  free: { name: "Free", bdt: 0, rfps: 2, users: "1 user" },
  pro: { name: "Pro", bdt: 4500, rfps: 15, users: "5 users" },
  organisation: { name: "Organisation", bdt: 15000, rfps: 60, users: "Unlimited users and audit export" },
} as const;
export function grossMargin(bdt: number, rfps: number, costPerRfp: number) {
  const usd = bdt / BDT_PER_USD;
  return usd ? (usd - rfps * costPerRfp - HOSTING_SHARE_USD) / usd : 0;
}
export const LIMITS = { rfpsPerVisitorHour: 20, rfpsPerIpHour: 90, writesPerVisitorMinute: 90, dailySpendUsd: 2, callsPerCase: 4, sessionHours: 2, demoRetentionHours: 24 };
