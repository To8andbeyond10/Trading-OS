const pairs = new Map([
  ["SOL","SOLUSD"], ["BTC","XBTUSD"], ["ETH","ETHUSD"],
  ["ZEC","ZECUSD"], ["HYPE","HYPEUSD"]
]);

export async function GET(request: Request) {
  const pair = pairs.get(new URL(request.url).searchParams.get("symbol") || "");
  if (!pair) return new Response(null, {status:400});
  try {
    const url = "https://api.kraken.com/0/public/OHLC?interval=1&pair=" + pair;
    const response = await fetch(url, {next:{revalidate:30},signal:AbortSignal.timeout(7000)});
    if (!response.ok) throw Error();
    const data = await response.json();
    const key = Object.keys(data.result).find(k=>k!=="last");
    if (!key || data.error?.length) throw Error();
    const rows = data.result[key].slice(0,-1).slice(-60)
      .map((row:unknown[])=>row.slice(0,5).map(Number));
    return Response.json(rows,{headers:{"Cache-Control":"public, max-age=10, s-maxage=15"}});
  } catch {
    return new Response(null,{status:503});
  }
}
