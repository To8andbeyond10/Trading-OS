import test from "node:test";
import assert from "node:assert/strict";
import { assets, parseBars, replay, restoreWatchlist, stale } from "./market.ts";
const day = 86400000,
  now = Date.UTC(2026, 11, 14);
const rows = Array.from({ length: 40 }, (_, i) => [
  (now - i * day) / 1000,
  99 - i,
  101 - i,
  100 - i,
  100 - i,
  10,
]);
test("sort closed bars only and expire old snapshots", () => {
  const bars = parseBars(rows, true, now);
  assert.equal(bars.length, 39);
  assert.equal(bars.at(-1)?.close, 99);
  const sample = { bars, symbol: "BTC-USD", source: "fixture", fetchedAt: now };
  assert.equal(stale(sample, now), false);
  assert.equal(stale(sample, now + day * 2), true);
  assert.deepEqual(
    parseBars(
      {
        values: bars.map((b) => ({
          ...b,
          datetime: b.day,
          close: String(b.close),
        })),
      },
      false,
      now,
    ),
    bars,
  );
});
test("reject corrupt, duplicate and missing history", () => {
  for (const invalid of [
    [...rows, rows[1]],
    [],
    [...rows, [now / 1000, 0, 0, 0, -5]],
    null,
  ])
    assert.throws(() => parseBars(invalid, true, now));
});
test("signal before fill, fees on both sides and exit before final spike", () => {
  const bars = [1, 2, 10, 5, 5, 100].map((close) => ({ close, day: "test" }));
  const r = replay(bars, 2, 100);
  assert.equal(r.entries, 1);
  assert.ok(Math.abs(r.net - -50.995) < 1e-8);
  assert.equal(r.dd, r.net);
  assert.ok(Math.abs(r.hold - 880.1) < 1e-8);
});
import { study, sizePlan } from "./studies.ts";
test("exclude partial hours and reject reversed candle ranges", () => {
  const hourly = rows.map((r, i) => [
    (now - i * 3600000) / 1000,
    ...r.slice(1),
  ]);
  assert.equal(parseBars(hourly, true, now, 3600).at(-1)?.close, 99);
  hourly[1][1] = 500;
  assert.throws(() => parseBars(hourly, true, now, 3600));
});
test("a wick cannot confirm a breakout and the last volume cannot dilute the baseline", () => {
  const bars = parseBars(rows, true, now);
  assert.equal(study(bars).state, "Inside range");
  const last = bars.at(-1)!;
  last.high = 110;
  last.close = 109;
  last.volume = 30;
  assert.equal(study(bars).state, "Breakout");
  assert.equal(study(bars).relative, 3);
  assert.equal(study(bars).rsi, 100);
  last.low = 40;
  last.close = 41;
  assert.equal(study(bars).state, "Breakdown");
});
test("stop sizing includes two fills, cash cap and whole share constraint", () => {
  const s = sizePlan(1000, 1, 100, 95, 115, 10, false)!;
  assert.equal(s.units, 1);
  assert.equal(s.loss, 5.195);
  assert.equal(sizePlan(1000, 50, 100, 99, 105, 0, true)?.units, 10);
  assert.equal(sizePlan(1000, 1, 100, 105, 115, 0, false), null);
});

test("Hyperliquid replaces Dogecoin while preserving watchlist order and opt-outs", () => {
  assert.equal(assets["HYPE-USD"], "Hyperliquid");
  assert.equal(Object.hasOwn(assets, "DOGE-USD"), false);
  const saved = ["AMD", "DOGE-USD", "BTC-USD", "HYPE-USD"];
  assert.deepEqual(restoreWatchlist(saved, []), ["AMD", "HYPE-USD", "BTC-USD"]);
  assert.deepEqual(restoreWatchlist([], ["BTC-USD"]), []);
  assert.deepEqual(restoreWatchlist(["NVDA"], ["BTC-USD"]), ["NVDA"]);
});
