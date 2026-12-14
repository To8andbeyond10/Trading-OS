import test from "node:test";
import assert from "node:assert/strict";
import { parseBars, replay, stale } from "./market.ts";
const day = 86400000,
  now = Date.UTC(2026, 11, 14);
const rows = Array.from({ length: 40 }, (_, i) => [
  (now - i * day) / 1000,
  0,
  0,
  0,
  100 - i,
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
        values: bars.map((b) => ({ datetime: b.day, close: String(b.close) })),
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
