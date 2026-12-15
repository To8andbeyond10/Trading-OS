import { assets, cryptoPair, parseBars, type Snapshot } from "@/lib/market";
import { unstable_cache } from "next/cache";
const load = unstable_cache(
  async (symbol: string, interval: number): Promise<Snapshot> => {
    const crypto = cryptoPair(symbol);
    const url = crypto
      ? "https://api.exchange.coinbase.com/products/" +
        symbol +
        "/candles?granularity=" +
        interval
      : "https://api.twelvedata.com/time_series?symbol=" +
        symbol +
        "&interval=1day&outputsize=200&country=United%20States";
    const response = await fetch(url, {
      headers: crypto
        ? { Accept: "application/json" }
        : { Authorization: "apikey " + process.env.TWELVE_DATA_API_KEY },
      cache: "no-store",
      signal: AbortSignal.timeout(8500),
    });
    if (!response.ok) throw Error("Unavailable");
    const data = await response.json();
    if (
      !crypto &&
      (data.meta?.symbol !== symbol || data.meta?.currency !== "USD")
    )
      throw Error("Wrong instrument");
    const fetchedAt = Date.now();
    return {
      symbol,
      source: crypto ? "Coinbase Exchange" : "Twelve Data",
      bars: parseBars(data, crypto, fetchedAt, interval),
      interval,
      fetchedAt,
    };
  },
  ["ohlcv-v3"],
  { revalidate: 180 },
);
export async function GET(request: Request) {
  const symbol = new URL(request.url).searchParams.get("symbol") || "";
  const interval = Number(
    new URL(request.url).searchParams.get("interval") ?? 86400,
  );
  if (
    ![3600, 21600, 86400].includes(interval) ||
    (!cryptoPair(symbol) && interval !== 86400)
  )
    return Response.json({ error: "Unsupported interval" }, { status: 400 });
  if (!Object.hasOwn(assets, symbol))
    return Response.json({ error: "Unsupported symbol" }, { status: 400 });
  if (!cryptoPair(symbol) && !process.env.TWELVE_DATA_API_KEY)
    return Response.json(
      { error: "Equities need a Twelve Data key on the server." },
      { status: 503 },
    );
  try {
    return Response.json(await load(symbol, interval), {
      headers: { "Cache-Control": "public, s-maxage=60" },
    });
  } catch {
    return Response.json(
      { error: "Price history unavailable. Retry shortly." },
      { status: 502 },
    );
  }
}
