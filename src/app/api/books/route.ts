import {
  normalize,
  pairs,
  venues,
  type Venue,
  type Pair,
  type Scan,
} from "@/lib/arb";
export const dynamic = "force-dynamic";
async function fetchBook(venue: Venue, pair: Pair) {
  const url = {
    Coinbase:
      "https://api.exchange.coinbase.com/products/" +
      pair +
      "-USD/book?level=2",
    Kraken:
      "https://api.kraken.com/0/public/Depth?pair=" +
      (pair === "BTC" ? "XBT" : pair) +
      "USD&count=50",
    Bitstamp:
      "https://www.bitstamp.net/api/v2/order_book/" +
      pair.toLowerCase() +
      "usd/",
  }[venue];
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(5500),
  });
  if (!res.ok) throw Error("Feed unavailable");
  return normalize(venue, await res.json());
}
const pending = new Map<Pair, Promise<Scan>>();
export async function GET(request: Request) {
  const pair = new URL(request.url).searchParams.get("pair") as Pair;
  if (!pairs.includes(pair))
    return Response.json({ error: "Unsupported market" }, { status: 400 });
  let task = pending.get(pair);
  if (task && Date.now() - (await task).at > 1500) {
    if (pending.get(pair) === task) pending.delete(pair);
    task = pending.get(pair);
  }
  if (!task) {
    task = Promise.allSettled(venues.map((v) => fetchBook(v, pair))).then(
      (results) => ({
        pair,
        books: results.flatMap((r) =>
          r.status === "fulfilled" ? [r.value] : [],
        ),
        at: Date.now(),
      }),
    );
    pending.set(pair, task);
  }
  return Response.json(await task, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
