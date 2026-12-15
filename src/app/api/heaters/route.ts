import { assets, cryptoPair, parseBars } from "@/lib/market";
import { unstable_cache } from "next/cache";
const history = unstable_cache(
  async (symbol: string) => {
    const crypto = cryptoPair(symbol);
    const pair =
      symbol.split("-")[0].replace("BTC", "XBT").replace("DOGE", "XDG") + "USD";
    const url = crypto
      ? "https://api.kraken.com/0/public/OHLC?pair=" + pair + "&interval=1440"
      : "https://api.twelvedata.com/time_series?symbol=" +
        symbol +
        "&interval=1day&outputsize=1500&country=United%20States&adjust=splits";
    const res = await fetch(url, {
      headers: crypto
        ? { Accept: "application/json" }
        : { Authorization: "apikey " + process.env.TWELVE_DATA_API_KEY },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw Error();
    const raw = await res.json();
    let rows = raw;
    if (crypto) {
      const keys = Object.keys(raw.result).filter((k) => k !== "last");
      if (keys.length !== 1 || raw.error?.length) throw Error();
      rows = raw.result[keys[0]]
        .slice(0, -1)
        .map((v: unknown[]) => [
          Number(v[0]),
          Number(v[3]),
          Number(v[2]),
          Number(v[1]),
          Number(v[4]),
          Number(v[6]),
        ]);
    } else if (raw.meta?.symbol !== symbol || raw.meta.currency !== "USD")
      throw Error();
    const bars = parseBars(rows, crypto, Date.now(), 86400, 1500);
    if (
      bars.length < 100 ||
      bars.some(
        (c, i) =>
          i > 0 &&
          Date.parse(c.day) - Date.parse(bars[i - 1].day) >
            (crypto ? 1 : 5) * 86400000,
      )
    )
      throw Error();
    return bars;
  },
  ["heaters-daily-v1"],
  { revalidate: 1800 },
);
export async function GET(req: Request) {
  const symbol = new URL(req.url).searchParams.get("symbol") || "";
  if (!Object.hasOwn(assets, symbol))
    return Response.json({ error: "Unknown asset" }, { status: 400 });
  if (!cryptoPair(symbol) && !process.env.TWELVE_DATA_API_KEY)
    return Response.json(
      { error: "Twelve Data key required" },
      { status: 503 },
    );
  try {
    return Response.json(await history(symbol), {
      headers: { "Cache-Control": "public, s-maxage=300" },
    });
  } catch {
    return Response.json(
      { error: "History unavailable or incomplete" },
      { status: 502 },
    );
  }
}
