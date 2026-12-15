import { study, mean, type Candle } from "./studies.ts";
export type Release = { day: string; name: string; time: string };
export function releases(raw: string): Release[] {
  const result: Release[] = [];
  for (const item of raw
    .replace(/\r?\n[ \t]/g, "")
    .split("BEGIN:VEVENT")
    .slice(1)) {
    const v = item.split("END:VEVENT")[0];
    if (v.includes("STATUS:CANCELLED")) continue;
    const d = v.match(
      /DTSTART;TZID=(?:US-Eastern|America\/New_York):(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)/,
    );
    const name = v.match(/^SUMMARY:(.+)/m)?.[1].trim();
    if (
      !d ||
      !name ||
      !/^(Consumer Price Index|Producer Price Index|Employment Situation|Job Openings and Labor Turnover Survey|U.S. Import and Export Price Indexes|Employment Cost Index|Productivity and Costs)$/i.test(
        name,
      )
    )
      continue;
    result.push({
      day: d[1] + "-" + d[2] + "-" + d[3],
      time: d[4] + ":" + d[5],
      name,
    });
  }
  if (!result.length) throw Error("Invalid calendar");
  return result.sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));
}
export function eventStats(b: Candle[], events: Release[], next: Release) {
  const days = new Set(
    events
      .filter((e) => e.name === next.name && e.day < next.day)
      .map((e) => e.day),
  );
  const moves = b
    .slice(1)
    .flatMap((c, i) =>
      days.has(c.day) ? [Math.abs(c.close / b[i].close - 1) * 100] : [],
    )
    .sort((a, b) => a - b);
  const n = moves.length;
  return {
    n,
    median:
      n >= 3
        ? (moves[Math.floor((n - 1) / 2)] + moves[Math.floor(n / 2)]) / 2
        : null,
  };
}
function summarize(v: number[]) {
  const n = v.length,
    wins = v.filter((x) => x > 0).length,
    p = n ? wins / n : 0,
    z = 1.96;
  const mid = p + (z * z) / (2 * n),
    half = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n)),
    denom = 1 + (z * z) / n;
  return {
    n,
    wins,
    rate: p,
    avg: n ? mean(v) : 0,
    low: n ? (mid - half) / denom : 0,
    high: n ? (mid + half) / denom : 1,
  };
}
export function testSetup(b: Candle[], bps: number) {
  if (b.length < 100 || !Number.isFinite(bps) || bps < 0 || bps > 500)
    throw Error("Insufficient history or invalid cost");
  const end = b.length - 1,
    cut = Math.floor(end * 0.6);
  const state = (i: number) => [
    b[i].close > mean(b.slice(i - 19, i + 1).map((x) => x.close)),
    b[i].close > b[i - 5].close,
  ];
  const [trend, rising] = state(end);
  const train: number[] = [],
    test: number[] = [],
    base: number[] = [];
  // Lock the early estimate before testing. Entry at the next close avoids using an already observed price.
  for (let i = 19; i + 2 <= end; i++) {
    if (i < cut && i + 2 >= cut) continue;
    const net =
      ((b[i + 2].close * (1 - bps / 10000)) /
        (b[i + 1].close * (1 + bps / 10000)) -
        1) *
      100;
    if (i >= cut) base.push(net);
    const [a, m] = state(i);
    if (a === trend && m === rising) (i < cut ? train : test).push(net);
  }
  const early = summarize(train),
    late = summarize(test),
    benchmark = summarize(base);
  const estimate = (early.wins + 5) / (early.n + 10);
  const reasons: string[] = [];
  if (early.n < 60 || late.n < 40)
    reasons.push("Need 60 early and 40 later matches");
  if (estimate < 0.6) reasons.push("Early estimate below 60%");
  if (late.rate < 0.6) reasons.push("Later win rate below 60%");
  if (late.avg <= 0) reasons.push("No positive average after costs");
  if (late.avg <= benchmark.avg)
    reasons.push("No advantage over all later days");
  if (late.low <= 0.5) reasons.push("Later win rate too uncertain");
  return {
    early,
    late,
    benchmark,
    trend,
    rising,
    estimate,
    reasons,
    cut: b[cut].day,
  };
}
export function report(b: Candle[], bps: number) {
  const c = b.at(-1)!;
  return {
    ...testSetup(b, bps),
    ...study(b),
    close: c.close,
    day: c.day,
    move: (c.close / b.at(-6)!.close - 1) * 100,
    prices: b.slice(-35).map((x) => x.close),
  };
}
export function fresh(day: string, crypto: boolean, now: number) {
  const date = new Date(now);
  date.setUTCHours(0, 0, 0, 0);
  do {
    date.setUTCDate(date.getUTCDate() - 1);
  } while (!crypto && [0, 6].includes(date.getUTCDay()));
  return day === date.toISOString().slice(0, 10);
}
