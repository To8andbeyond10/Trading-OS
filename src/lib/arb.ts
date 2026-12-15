export const pairs = ["BTC", "ETH", "SOL"] as const;
export const venues = ["Coinbase", "Kraken", "Bitstamp"] as const;
export type Venue = (typeof venues)[number];
export type Pair = (typeof pairs)[number];
export type Level = [number, number];
export type Book = { venue: Venue; time: number; bids: Level[]; asks: Level[] };
export type Scan = { pair: Pair; books: Book[]; at: number };
export type Costs = {
  usd: number;
  fees: Record<Venue, number>;
  buffer: number;
  fixed: number;
};
export const example: Costs = {
  usd: 250,
  fees: { Coinbase: 60, Kraken: 40, Bitstamp: 50 },
  buffer: 5,
  fixed: 0,
};
export function valid(c: Costs) {
  return (
    Number.isFinite(c.usd) &&
    c.usd >= 1 &&
    c.usd <= 1e6 &&
    Number.isFinite(c.fixed) &&
    c.fixed >= 0 &&
    c.fixed <= 1e6 &&
    [c.buffer, ...venues.map((v) => c.fees[v])].every(
      (x) => Number.isFinite(x) && x >= 0 && x <= 1000,
    )
  );
}
function levels(data: unknown, dir: number): Level[] {
  if (!Array.isArray(data) || !data.length) throw Error("Empty depth");
  const out: Level[] = [];
  for (const row of data.slice(0, 50)) {
    if (!Array.isArray(row)) throw Error("Bad level");
    const [price, size] = row.map((x) =>
      typeof x === "string" || typeof x === "number" ? Number(x) : NaN,
    );
    if (
      ![price, size].every((x) => Number.isFinite(x) && x > 0) ||
      (out.length && (price - out.at(-1)![0]) * dir <= 0)
    )
      throw Error("Bad depth");
    out.push([price, size]);
  }
  return out;
}
export function normalize(venue: Venue, raw: unknown): Book {
  if (!raw || typeof raw !== "object") throw Error("Invalid feed");
  const r = raw as Record<string, unknown>;
  if (r.auction_mode || r.auction || (Array.isArray(r.error) && r.error.length))
    throw Error("Unavailable");
  const body =
    venue === "Kraken"
      ? Object.values(r.result as Record<string, Record<string, unknown>>)[0]
      : r;
  const bids = levels(body.bids, -1),
    asks = levels(body.asks, 1);
  if (bids[0][0] >= asks[0][0]) throw Error("Crossed book");
  // Kraken reports last update per level. Never replace an old update with our fetch time.
  const time =
    venue === "Coinbase"
      ? Date.parse(String(r.time))
      : venue === "Bitstamp"
        ? Math.floor(Number(r.microtimestamp) / 1000)
        : 1000 *
          Math.max(
            ...[body.bids, body.asks].flatMap((rows) =>
              (rows as unknown[][]).slice(0, 50).map((row) => Number(row[2])),
            ),
          );
  if (!Number.isFinite(time) || time <= 0) throw Error("Timestamp unavailable");
  return { venue, time, bids, asks };
}
function walk(levels: Level[], amount: number, buy: boolean) {
  let left = amount,
    total = 0;
  for (const [p, q] of levels) {
    const take = Math.min(left, buy ? p * q : q);
    total += buy ? take / p : take * p;
    left -= take;
    if (left <= amount * 1e-12) return total;
  }
  return null;
}
export const maxAge = 10000,
  maxSkew = 2000;
export function routes(scan: Scan, c: Costs, now: number) {
  if (!valid(c)) return [];
  const rows = scan.books.flatMap((a) =>
    scan.books
      .filter((b) => b.venue !== a.venue)
      .map((b) => {
        const skew = Math.abs(a.time - b.time);
        const qty = walk(a.asks, c.usd, true);
        const sales = qty === null ? null : walk(b.bids, qty, false);
        const reason = [a, b].some(
          (book) => book.time > now + 500 || now - book.time > maxAge,
        )
          ? "Expired or clock mismatch"
          : skew > maxSkew
            ? "Unsynchronized"
            : !qty || !sales
              ? "Insufficient depth"
              : null;
        const base = { buy: a.venue, sell: b.venue, skew, reason };
        if (reason || !qty || !sales) return { ...base, fill: null };
        const fees =
          (c.usd * c.fees[a.venue] + sales * c.fees[b.venue]) / 10000;
        const buffer = ((c.usd + sales) * c.buffer) / 10000;
        const gross = sales - c.usd,
          net = gross - fees - buffer - c.fixed;
        const required =
          (c.usd * (1 + (c.fees[a.venue] + c.buffer) / 10000) + c.fixed) /
          (1 - (c.fees[b.venue] + c.buffer) / 10000);
        return {
          ...base,
          fill: {
            net,
            gross,
            fees,
            buffer,
            qty,
            ask: c.usd / qty,
            bid: sales / qty,
            required: required / qty,
            bps: (net / c.usd) * 10000,
          },
        };
      }),
  );
  return rows.sort(
    (a, b) => (b.fill?.net ?? -Infinity) - (a.fill?.net ?? -Infinity),
  );
}
