"use client";
import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Flame,
  Activity,
  CalendarClock,
  ChevronDown,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { assets, cryptoPair } from "@/lib/market";
import { eventStats, fresh, report, type Release } from "@/lib/heat";
import type { Candle } from "@/lib/studies";
import "@fontsource-variable/manrope/index.css";
import "../desk.css";
import "./heat.css";
type Row = {
  s: string;
  data: ReturnType<typeof report>;
  bars: Candle[];
  why: string[];
};
const pct = (x: number) => Math.floor(x * 1000) / 10 + "%";
const signed = (x: number) => (x > 0 ? "+" : "") + x.toFixed(2) + "%";
const usd = (x: number) =>
  x.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: x < 1 ? 5 : 2,
  });
const et = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
function Card({
  row,
  events,
  next,
}: {
  row: Row;
  events: Release[];
  next?: Release;
}) {
  const { s, data: d, why, bars } = row;
  const a = d.prices,
    lo = Math.min(...a),
    span = Math.max(...a) - lo || 1;
  const history = next ? eventStats(bars, events, next) : null;
  const heat = !why.length;
  return (
    <details className={"setup " + (heat ? "hot" : "")}>
      <summary>
        <div className="sym">
          <b>{s.replace("-USD", "")}</b>
          <small>{assets[s]}</small>
        </div>
        <svg
          viewBox="0 0 104 36"
          width="104"
          height="36"
          className={a.at(-1)! >= a[0] ? "up" : "down"}
        >
          <polyline
            points={a
              .map((p, i) => 1 + i * 3 + "," + (33 - ((p - lo) / span) * 30))
              .join(" ")}
            stroke="currentColor"
            strokeWidth="1.7"
            fill="none"
            strokeLinejoin="round"
          />
        </svg>
        <div className="edge">
          <b>{pct(d.estimate)}</b>
          <small>Estimate</small>
        </div>
        <div className="edge">
          <b>{d.late.n ? pct(d.late.rate) : "—"}</b>
          <small>Later wins</small>
        </div>
        <ChevronDown />
      </summary>
      <div className="explain">
        <div className="between">
          <strong>
            {heat ? "Passed all historical filters" : "Below threshold"}
          </strong>
          <small>
            {cryptoPair(s) ? "Kraken" : "Twelve Data"} · {d.day}
          </small>
        </div>
        <p>
          {assets[s]} closed at {usd(d.close)}, {d.bias.toLowerCase()} its
          20-day average of {usd(d.sma)}. It moved {signed(d.move)} in five
          bars.{" "}
          {d.state === "Inside range"
            ? "It remains inside the prior 20-bar range"
            : d.state === "Breakout"
              ? "It closed above the prior 20-bar high"
              : "It closed below the prior 20-bar low"}{" "}
          ({usd(d.lower)} – {usd(d.upper)}).
        </p>
        <p>
          RSI {d.rsi.toFixed(1)} · Volume{" "}
          {d.relative === null
            ? "unavailable"
            : d.relative.toFixed(2) + "× its prior average"}{" "}
          · ATR {usd(d.atr)}
        </p>
        <p>
          Early matches won {d.early.wins} of {d.early.n} times. From {d.cut},{" "}
          {d.late.wins} of {d.late.n} matches made money after costs.{" "}
          {d.late.n > 0 && (
            <>
              The average was {signed(d.late.avg)} versus{" "}
              {signed(d.benchmark.avg)} across all later days. The approximate
              95% win-rate interval spans {pct(d.late.low)} to{" "}
              {pct(d.late.high)}.
            </>
          )}
        </p>
        {why.length > 0 ? (
          <ul>
            {why.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        ) : (
          <p>
            The trend and five-day move match a setup with positive later
            returns above the baseline. Recheck at the next close. A change in
            either condition changes the setup.
          </p>
        )}
        {next && history && (
          <div className="context">
            <b>
              {next.name} · {next.day}
            </b>
            <p>
              {history.median === null
                ? "Too few past releases for a comparison."
                : `Median absolute close-to-close move on ${history.n} past release dates was ${history.median.toFixed(2)}%. Direction and causation are unknown.`}
            </p>
          </div>
        )}
      </div>
    </details>
  );
}
export default function Heaters() {
  const [tab, select] = useState("All"),
    [count, scan] = useState(0),
    [busy, wait] = useState(true),
    [now, setNow] = useState(0),
    [at, checked] = useState(0);
  const [events, setEvents] = useState<Release[]>([]),
    [bars, setBars] = useState<Record<string, Candle[]>>({}),
    [fails, fail] = useState<string[]>([]),
    [equity, key] = useState<boolean | null>(null);
  const [coin, fee] = useState(50),
    [stock, cost] = useState(10);
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30000);
    const renew = () => {
      if (!document.hidden) scan((n) => n + 1);
    };
    const timer = setInterval(renew, 1800000);
    document.addEventListener("visibilitychange", renew);
    return () => {
      clearInterval(tick);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", renew);
    };
  }, []);
  useEffect(() => {
    const a = new AbortController(),
      signal = a.signal;
    wait(true);
    setNow(Date.now());
    setBars({});
    fail([]);
    setEvents([]);
    async function fetchJSON(path: string) {
      const r = await fetch("/api/" + path, { signal, cache: "no-store" });
      if (!r.ok) throw Error();
      return r.json();
    }
    async function load() {
      const calendar = fetchJSON("calendar")
        .then((v) => {
          if (!signal.aborted && Array.isArray(v)) setEvents(v);
        })
        .catch(() => {});
      const health = await fetchJSON("health").catch(() => null);
      if (signal.aborted) return;
      key(health?.equitiesConfigured ?? null);
      const data: Record<string, Candle[]> = {},
        missing: string[] = [];
      async function batch(crypto: boolean) {
        const symbols = Object.keys(assets).filter(
          (s) => cryptoPair(s) === crypto,
        );
        for (let i = 0; i < symbols.length && !signal.aborted; i += 2) {
          await Promise.all(
            symbols.slice(i, i + 2).map(async (s) => {
              try {
                const b = await fetchJSON("heaters?symbol=" + s);
                if (!Array.isArray(b) || b.length < 100) throw Error();
                data[s] = b;
              } catch {
                missing.push(s);
              }
            }),
          );
          if (i + 2 < symbols.length)
            await new Promise((resolve) =>
              setTimeout(resolve, crypto ? 1100 : 1500),
            );
        }
      }
      await Promise.all([
        calendar,
        batch(true),
        health?.equitiesConfigured ? batch(false) : null,
      ]);
      if (signal.aborted) return;
      setBars(data);
      fail(missing);
      setNow(Date.now());
      checked(Date.now());
      wait(false);
    }
    load();
    return () => a.abort();
  }, [count]);
  const rows = useMemo(
    () =>
      Object.entries(bars)
        .filter(([s]) => tab === "All" || cryptoPair(s) === (tab === "Crypto"))
        .map(([s, b]) => {
          const data = report(b, cryptoPair(s) ? coin : stock);
          return {
            s,
            data,
            bars: b,
            why: fresh(data.day, cryptoPair(s), now)
              ? data.reasons
              : ["Stale daily history", ...data.reasons],
          };
        })
        .sort((a, b) => b.data.estimate - a.data.estimate),
    [bars, tab, coin, stock, now],
  );
  const hot = rows.filter((r) => !r.why.length),
    rest = rows.filter((r) => r.why.length);
  const upcoming = events.filter((e) => e.day + " " + e.time > et.format(now));
  const card = (r: Row) => (
    <Card key={r.s} row={r} events={events} next={upcoming[0]} />
  );
  return (
    <main className="pro heat">
      <header>
        <div className="contain between">
          <Link href="/">
            <ArrowLeft />
            Trading OS
          </Link>
          <div className="status">
            <ShieldCheck />
            Research only
          </div>
        </div>
      </header>
      <div className="contain">
        <div className="between heading">
          <h1>
            <Flame />
            Heaters
          </h1>
          <button disabled={busy} onClick={() => scan((n) => n + 1)}>
            <RefreshCw />
            {busy ? "Scanning…" : "Run scan"}
          </button>
        </div>
        <div className="between filters">
          <div className="seg">
            {["All", "Crypto", "Stocks"].map((t) => (
              <button
                key={t}
                aria-pressed={tab === t}
                onClick={() => select(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <small>
            {busy
              ? "Checking daily closes"
              : rows.length + " scanned · " + et.format(at) + " ET"}
          </small>
        </div>
        <div className="grid">
          <div className="stack">
            <section className="panel prime">
              <div className="between">
                <h2>Qualified setups</h2>
                <strong>60%+ filter</strong>
              </div>
              <p>
                Long only · Buy at the next daily close, sell one close later.
                Net of modeled costs.
              </p>
              {hot.length ? (
                hot.map(card)
              ) : (
                <div className="quiet">
                  <Activity />
                  <b>
                    {busy
                      ? "Testing each setup…"
                      : rows.length
                        ? "No setups cleared every check"
                        : "No data in this category"}
                  </b>
                  <p>
                    {busy
                      ? "Comparing past outcomes with later results."
                      : rows.length
                        ? "Open a market below to see which tests it missed."
                        : "See feed coverage below."}
                  </p>
                </div>
              )}
              <small>
                Historical estimates can be wrong. No orders or guaranteed
                outcomes.
              </small>
            </section>
            <section className="panel">
              <div className="between">
                <h2>Watchlist</h2>
                <small>{rest.length} outside the filter</small>
              </div>
              <p>
                Tap any row for technical analysis, release context and test
                results.
              </p>
              {rest.map(card)}
            </section>
          </div>
          <div className="stack">
            <section className="panel">
              <h2>
                <CalendarClock />
                Economic radar
              </h2>
              <p>Selected U.S. labor and inflation releases · Eastern time</p>
              {upcoming.slice(0, 3).map((e, i) => (
                <div key={e.name + e.day} className="event">
                  <small>
                    {e.day} · {e.time} ET
                  </small>
                  <b>{e.name}</b>
                  {i === 0 &&
                    e.day <= et.format(now + 48 * 3600000).slice(0, 10) && (
                      <strong>Near the next two closes</strong>
                    )}
                </div>
              ))}
              {!upcoming.length && (
                <p>
                  {busy
                    ? "Checking calendar…"
                    : events.length
                      ? "No upcoming dates in this feed. Check the official schedule."
                      : "Calendar unavailable. Event risk unknown."}
                </p>
              )}
              <p>
                These are scheduled releases. Surprise values and market
                direction are unknown.
              </p>
              <a
                href="https://www.bls.gov/schedule/"
                target="_blank"
                rel="noreferrer"
              >
                BLS schedule ↗
              </a>
            </section>
            <section className="panel">
              <h2>Scan settings</h2>
              <p>
                Example costs per side, including fees and slippage. Changing
                them reruns the test.
              </p>
              {["Crypto", "Stocks"].map((k, i) => (
                <label className="between" key={k}>
                  {k}
                  <select
                    value={i ? stock : coin}
                    onChange={(e) => (i ? cost : fee)(+e.target.value)}
                  >
                    {[0, 5, 10, 25, 50, 75, 100, 150].map((v) => (
                      <option key={v} value={v}>
                        {v / 100}%
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <details className="method">
                <summary>How estimates work</summary>
                <p>
                  Each asset is compared with itself. Match the side of its
                  20-day moving average and whether its five-bar return is
                  positive. The earliest 60% of bars estimate the win rate,
                  adding five wins and five losses to temper small samples.
                  Trades crossing the split are dropped.
                </p>
                <p>
                  Require 60 early and 40 later matches, at least 60% estimated
                  and later wins, a positive later average above all later days,
                  and a 95% Wilson lower bound above 50%. The interval is
                  approximate because markets are correlated. Repeated screening
                  can overstate results.
                </p>
                <p>
                  Price returns exclude dividends, taxes and fill failures. The
                  calendar adds context only. It never increases a score.
                </p>
              </details>
              <h2>Feed coverage</h2>
              <p>
                6 Kraken USD pairs · 9 US equities and ETFs via Twelve Data.
                Refreshes every 30 minutes while open. The main chart uses
                Coinbase for crypto, so prices may differ.
              </p>
              {equity !== true && !busy && (
                <p className="warn">
                  {equity === false
                    ? "Stocks paused · Configure TWELVE_DATA_API_KEY on the server."
                    : "Stock feed status unavailable."}
                </p>
              )}
              {fails.length > 0 && (
                <p className="warn">Missing history · {fails.join(", ")}</p>
              )}
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
