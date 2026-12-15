import type { Bar } from "./market";
export type Candle = Bar & {
  high: number;
  low: number;
  open: number;
  volume: number;
};
export const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
export function study(b: Candle[]) {
  if (b.length < 21) throw Error("Insufficient history");
  const recent = b.slice(-21, -1),
    last = b.at(-1)!;
  const upper = Math.max(...recent.map((c) => c.high)),
    lower = Math.min(...recent.map((c) => c.low));
  const avg = mean(recent.map((c) => c.volume));
  const moves = b.slice(1).map((c, i) => c.close - b[i].close);
  const tr = b
    .slice(1)
    .map((c, i) => Math.max(c.high, b[i].close) - Math.min(c.low, b[i].close));
  const wilder = (arr: number[]) =>
    arr.slice(14).reduce((v, x) => (13 * v + x) / 14, mean(arr.slice(0, 14)));
  const gain = wilder(moves.map((x) => Math.max(x, 0))),
    loss = wilder(moves.map((x) => Math.max(-x, 0)));
  const sma = mean(b.slice(-20).map((c) => c.close));
  const bias = last.close > sma ? "Above" : last.close < sma ? "Below" : "At";
  return {
    upper,
    lower,
    sma,
    bias,
    atr: wilder(tr),
    rsi: gain + loss ? (100 * gain) / (gain + loss) : 50,
    relative: avg ? last.volume / avg : null,
    state:
      last.close > upper
        ? "Breakout"
        : last.close < lower
          ? "Breakdown"
          : "Inside range",
  };
}
export function sizePlan(
  cash: number,
  risk: number,
  entry: number,
  stop: number,
  target: number,
  bps: number,
  fractional: boolean,
) {
  if (
    ![cash, risk, entry, stop, target, bps].every(Number.isFinite) ||
    cash <= 0 ||
    risk <= 0 ||
    risk > 100 ||
    stop <= 0 ||
    entry <= stop ||
    target <= entry ||
    bps < 0 ||
    bps > 500
  )
    return null;
  const rate = bps / 10000;
  const loss = entry - stop + (entry + stop) * rate;
  const gain = target - entry - (entry + target) * rate;
  const precision = fractional ? 1e8 : 1;
  const units =
    Math.floor(
      Math.min((cash * risk) / 100 / loss, cash / (entry * (1 + rate))) *
        precision,
    ) / precision;
  if (!Number.isFinite(units) || !Number.isFinite(gain / loss)) return null;
  return {
    units,
    loss: units * loss,
    profit: units * gain,
    ratio: gain / loss,
    value: units * entry,
  };
}
