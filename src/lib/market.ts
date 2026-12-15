import type { Candle } from "./studies";
export const assets: Record<string, string> = {
  "BTC-USD": "Bitcoin",
  "ETH-USD": "Ethereum",
  "SOL-USD": "Solana",
  "LINK-USD": "Chainlink",
  "AVAX-USD": "Avalanche",
  "HYPE-USD": "Hyperliquid",
  NVDA: "NVIDIA",
  AAPL: "Apple",
  TSLA: "Tesla",
  LAC: "Lithium Americas",
  SPY: "S&P 500 ETF",
  AMD: "AMD",
  MSFT: "Microsoft",
  META: "Meta",
  AMZN: "Amazon",
};
export function restoreWatchlist(saved: unknown, defaults: string[]): string[] {
  if (!Array.isArray(saved)) return defaults;
  const symbols = saved.map((s) => s === "DOGE-USD" ? "HYPE-USD" : s);
  return symbols.every((s) => typeof s === "string" && Object.hasOwn(assets, s))
    ? [...new Set<string>(symbols)]
    : defaults;
}

export const cryptoPair = (symbol: string) => symbol.endsWith("-USD");
export type Bar = { day: string; close: number };
export type Snapshot = {
  symbol: string;
  source: string;
  bars: Candle[];
  interval?: number;
  fetchedAt: number;
};
const DAY = 86400000;
export function parseBars(
  raw: unknown,
  crypto: boolean,
  now: number,
  interval = 86400,
  limit = 180,
): Candle[] {
  const rows = crypto ? raw : (raw as { values?: unknown })?.values;
  if (!Array.isArray(rows)) throw Error("Missing history");
  const bars: Candle[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const t = crypto
      ? row?.[0] * 1000
      : Date.parse(row?.datetime + "T00:00:00Z");
    const close = crypto ? row?.[4] : Number(row?.close);
    if (
      !Number.isFinite(t) ||
      t % (interval * 1000) !== 0 ||
      t < 0 ||
      t > now ||
      !Number.isFinite(close) ||
      close <= 0 ||
      (!crypto && new Date(t).toISOString().slice(0, 10) !== row.datetime)
    )
      throw Error("Invalid bar");
    // Use only days completed in UTC, even when a provider includes today's partial candle.
    if (t + interval * 1000 > now) continue;
    const day =
      interval === 86400
        ? new Date(t).toISOString().slice(0, 10)
        : new Date(t).toISOString();
    const [low, high, open, volume] = crypto
      ? [row[1], row[2], row[3], row[5]]
      : [+row.low, +row.high, +row.open, +row.volume];
    if (
      ![open, low, high, volume].every(Number.isFinite) ||
      low <= 0 ||
      low > Math.min(close, open) ||
      high < Math.max(close, open) ||
      volume < 0
    )
      throw Error("Invalid candle");
    if (seen.has(day)) throw Error("Duplicate bar");
    seen.add(day);
    bars.push({ day, close, low, high, open, volume });
  }
  if (bars.length < 31) throw Error("Short history");
  return bars.sort((a, b) => a.day.localeCompare(b.day)).slice(-limit);
}
export function stale(s: Snapshot, now: number) {
  return (
    now - Date.parse(s.bars.at(-1)!.day) >
    (cryptoPair(s.symbol) ? (s.interval ?? 86400) * 2000 : DAY * 5)
  );
}
export const change = (a: number, b: number) => (b / a - 1) * 100;
// Decide at close i-1, fill at close i, earn the following interval. Liquidate on the last bar.
export function replay(bars: Bar[], window: number, bps: number) {
  if (
    !Number.isInteger(window) ||
    window < 2 ||
    bars.length < window + 2 ||
    !Number.isFinite(bps) ||
    bps < 0 ||
    bps > 500
  )
    throw Error("Invalid replay settings");
  const p = bars.map((b) => b.close);
  const cost = 1 - bps / 10000;
  let equity = 1,
    peak = 1,
    dd = 0,
    held = false,
    entries = 0;
  for (let i = window; i < p.length; i++) {
    if (held) equity *= p[i] / p[i - 1];
    const mean = p.slice(i - window, i).reduce((a, b) => a + b, 0) / window;
    const buy = i < p.length - 1 && p[i - 1] > mean;
    if (buy !== held) {
      equity *= cost;
      held = buy;
      if (buy) entries++;
    }
    peak = Math.max(peak, equity);
    dd = Math.min(dd, change(peak, equity));
  }
  return {
    net: change(1, equity),
    hold: change(p[window], p.at(-1)! * cost ** 2),
    dd,
    entries,
    start: bars[window].day,
  };
}
