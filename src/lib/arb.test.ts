import test from "node:test";
import assert from "node:assert/strict";
import { example, normalize, routes, valid, type Scan } from "./arb.ts";
const scan: Scan = {
  pair: "BTC",
  at: 20000,
  books: [
    {
      venue: "Coinbase",
      time: 19900,
      asks: [
        [100, 1],
        [200, 1],
      ],
      bids: [[99, 5]],
    },
    {
      venue: "Kraken",
      time: 20000,
      asks: [[111, 4]],
      bids: [
        [110, 1],
        [100, 2],
      ],
    },
  ],
};
test("walk both books for identical units, no partial profit", () => {
  const r = routes(scan, { ...example, usd: 200 }, 20000).find(
    (x) => x.buy === "Coinbase",
  )!;
  assert.equal(r.fill!.qty, 1.5);
  assert.equal(r.fill!.gross, -40);
  assert.equal(
    routes(scan, { ...example, usd: 301 }, 20000).find(
      (x) => x.buy === "Coinbase",
    )!.fill,
    null,
  );
});
test("debit both venue fees, two buffers and rebalance cost", () => {
  const r = routes(scan, { ...example, usd: 100, fixed: 10 }, 20000)[0].fill!;
  assert.ok(Math.abs(r.net + 1.145) < 1e-8);
  assert.ok(r.required > 110);
  assert.equal(valid({ ...example, buffer: -1 }), false);
});
test("stale, future, skewed or missing feeds cannot rank", () => {
  for (const now of [31000, 18000])
    assert.ok(routes(scan, example, now).every((x) => !x.fill));
  assert.ok(
    routes(
      { ...scan, books: [{ ...scan.books[0], time: 16000 }, scan.books[1]] },
      example,
      20000,
    ).every((x) => !x.fill),
  );
  assert.equal(
    routes({ ...scan, books: scan.books.slice(1) }, example, 20000).length,
    0,
  );
});
test("reject auction, bad sorting, empty depth, missing time and crossed levels", () => {
  const raw = {
    bids: [[90, 1]],
    asks: [[100, 1]],
    time: new Date().toISOString(),
  };
  for (const change of [
    { auction_mode: true },
    {
      asks: [
        [100, 2],
        [99, 1],
      ],
    },
    { bids: [] },
    { time: null },
    { bids: [[101, 1]] },
  ])
    assert.throws(() => normalize("Coinbase", { ...raw, ...change }));
  assert.equal(
    normalize("Kraken", {
      result: { pair: { bids: [[90, 1, 10]], asks: [[100, 2, 12]] } },
    }).time,
    12000,
  );
});
