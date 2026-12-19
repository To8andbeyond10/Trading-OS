const pairs = new Map([
  ["SOL", "SOLUSD"],
  ["BTC", "XBTUSD"],
  ["ETH", "ETHUSD"],
  ["ZEC", "ZECUSD"],
  ["HYPE", "HYPEUSD"],
]);

export async function GET(request: Request) {
  const pair = pairs.get(new URL(request.url).searchParams.get("symbol") || "");
  if (!pair) return new Response(null, { status: 400 });
  try {
    const url = "https://api.kraken.com/0/public/Trades?pair=" + pair;
    const res = await fetch(url, {
      next: { revalidate: 5 },
      signal: AbortSignal.timeout(6500),
    });
    if (!res.ok) throw Error();
    const data = await res.json();
    const key = Object.keys(data.result).find((k) => k !== "last");
    if (!key || data.error?.length) throw Error();
    const ticks = data.result[key].map((row: unknown[]) => [
      Number(row[2]) * 1000,
      Number(row[0]),
    ]);
    return Response.json(ticks, {
      headers: { "Cache-Control": "public, max-age=1, s-maxage=4" },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
