"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Radio,
  Layers,
} from "lucide-react";
import {
  example,
  pairs,
  venues,
  routes,
  valid,
  maxAge,
  type Pair,
  type Scan,
  type Costs,
} from "@/lib/arb";
import "@fontsource-variable/manrope/index.css";
import "../desk.css";
import "./arb.css";
const money = (n: number) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: Math.abs(n) < 1 ? 4 : 2,
  });
const clock = (n: number) => new Date(n).toISOString().slice(11, 19);
type Sample = { scan: Scan; when: number; latency: number };
const draft = {
  usd: String(example.usd),
  fixed: "0",
  buffer: String(example.buffer),
  Coinbase: "60",
  Kraken: "40",
  Bitstamp: "50",
};
export default function Radar() {
  const [pair, pick] = useState<Pair>("BTC");
  return (
    <main className="pro arb">
      <header>
        <div className="contain between">
          <Link href="/">
            <ArrowLeft /> Trading OS
          </Link>
          <div className="status">
            <ShieldCheck /> Simulation only
          </div>
        </div>
      </header>
      <div className="contain">
        <div className="between heading">
          <h1>Spread radar</h1>
          <div className="seg">
            {pairs.map((p) => (
              <button key={p} aria-pressed={p === pair} onClick={() => pick(p)}>
                {p}
              </button>
            ))}
          </div>
        </div>
        <Board key={pair} pair={pair} />
      </div>
    </main>
  );
}
function Board({ pair }: { pair: Pair }) {
  const [fields, set] = useState(() => {
    try {
      const v = JSON.parse(localStorage.getItem("tos:fees") || "null");
      if (v && Object.keys(draft).every((k) => typeof v[k] === "string"))
        return v as typeof draft;
    } catch {}
    return draft;
  });
  const [samples, record] = useState<Sample[]>([]),
    [auto, run] = useState(false),
    [tick, refresh] = useState(0),
    [busy, wait] = useState(true),
    [now, time] = useState(0),
    [err, error] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    let running = false;
    async function load() {
      if (running || document.hidden) return;
      running = true;
      wait(true);
      const start = performance.now();
      try {
        const res = await fetch("/api/books?pair=" + pair, {
          cache: "no-store",
          signal: abort.signal,
        });
        if (!res.ok) throw Error();
        const scan: Scan = await res.json();
        if (scan.pair !== pair || !Array.isArray(scan.books)) throw Error();
        if (abort.signal.aborted) return;
        const when = performance.now(),
          latency = when - start;
        record((old) =>
          [
            { scan, when, latency },
            ...old.filter((x) => x.scan.at !== scan.at),
          ].slice(0, 40),
        );
        time(when);
        error(false);
      } catch {
        if (!abort.signal.aborted) error(true);
      } finally {
        running = false;
        if (!abort.signal.aborted) wait(false);
      }
    }
    load();
    const timer = auto ? setInterval(load, 15000) : undefined;
    const interval = setInterval(() => time(performance.now()), 500);
    function resume() {
      time(performance.now());
      if (auto && !document.hidden) load();
    }
    document.addEventListener("visibilitychange", resume);
    return () => {
      abort.abort();
      clearInterval(interval);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [pair, tick, auto]);
  const costs: Costs = {
    usd: +fields.usd,
    buffer: +fields.buffer,
    fixed: +fields.fixed,
    fees: {
      Coinbase: +fields.Coinbase,
      Kraken: +fields.Kraken,
      Bitstamp: +fields.Bitstamp,
    },
  };
  const ok =
    valid(costs) && Object.values(fields).every((x) => /^\d+(\.\d+)?$/.test(x));
  const sample = samples[0],
    scan = sample?.scan;
  // Count the whole round trip against freshness to avoid relying on the phone clock.
  const at = sample
    ? scan.at + sample.latency + Math.max(0, now - sample.when)
    : 0;
  const list = scan && ok && !err ? routes(scan, costs, at) : [],
    best = list[0]?.fill;
  function input(k: keyof typeof fields, label: string) {
    return (
      <label>
        {label}
        <input
          inputMode="decimal"
          maxLength={12}
          value={fields[k]}
          onChange={(e) => {
            const v = { ...fields, [k]: e.target.value };
            set(v);
            try {
              localStorage.setItem("tos:fees", JSON.stringify(v));
            } catch {}
          }}
        />
      </label>
    );
  }
  const history = ok
    ? samples.flatMap((s) => {
        const r = routes(s.scan, costs, s.scan.at + s.latency)[0];
        return r?.fill ? [{ at: s.scan.at, r, net: r.fill.net }] : [];
      })
    : [];
  return (
    <div className="grid">
      <div className="stack">
        <section className="panel hero">
          <div className="between">
            <h2>
              <Radio />
              {pair} / USD
            </h2>
            <div className="controls">
              <button aria-pressed={auto} onClick={() => run(!auto)}>
                {auto ? "Pause" : "Auto · 15s"}
              </button>
              <button
                title="Scan now"
                disabled={busy}
                onClick={() => refresh(tick + 1)}
              >
                <RefreshCw />
              </button>
            </div>
          </div>
          <p>
            Highest modeled net · {ok ? money(costs.usd) : "—"} purchase before
            fees
          </p>
          <div className="quote">
            {best ? money(best.net) : "—"}
            {best && (
              <span className={best.net > 0 ? "up" : "down"}>
                {best.bps.toFixed(1)} bps
              </span>
            )}
          </div>
          <div role="status">
            {!ok
              ? "Check cost inputs"
              : err
                ? "Scan failed. Retry to refresh."
                : best
                  ? best.net > 0
                    ? "Positive estimate · execution unverified"
                    : "No positive route in this sample"
                  : busy
                    ? "Checking public books…"
                    : "No comparable quotes. Refresh to scan again."}
          </div>
          {scan && (
            <p>
              {clock(scan.at)} UTC · {scan.books.length}/3 venues ·{" "}
              {list.filter((x) => x.fill).length}/6 routes priced
            </p>
          )}
          {list.map((x) => (
            <details key={x.buy + x.sell} className="route">
              <summary>
                <span>
                  {x.buy} <ArrowRight /> {x.sell}
                </span>
                {x.fill ? (
                  <b className={x.fill.net > 0 ? "up" : "down"}>
                    {money(x.fill.net)}
                  </b>
                ) : (
                  <small>{x.reason}</small>
                )}
              </summary>
              {x.fill && (
                <div className="ledger">
                  {[
                    ["Quantity", x.fill.qty.toFixed(8) + " " + pair],
                    ["Average buy", money(x.fill.ask)],
                    ["Average sell", money(x.fill.bid)],
                    ["Gross gap", money(x.fill.gross)],
                    ["Venue fees", money(-x.fill.fees)],
                    ["Extra slippage", money(-x.fill.buffer)],
                    ["Rebalancing", money(-costs.fixed)],
                    ["Break-even sell", money(x.fill.required)],
                    ["Quote skew", x.skew + " ms"],
                  ].map(([name, v]) => (
                    <div className="between" key={name}>
                      {name}
                      <b>{v}</b>
                    </div>
                  ))}
                </div>
              )}
            </details>
          ))}
        </section>
        <section className="panel">
          <h2>
            <Layers />
            Visible depth
          </h2>
          <p>
            Top five levels per side in {pair}. Pricing uses up to 50 levels per
            side.
          </p>
          {venues.map((v) => {
            const book = scan?.books.find((x) => x.venue === v);
            const depth = book
              ? [book.bids, book.asks].map((side) =>
                  side.slice(0, 5).reduce((a, x) => a + x[1], 0),
                )
              : null;
            return (
              <div className="venue" key={v}>
                <div className="between">
                  <b>{v}</b>
                  <small>
                    {!book || err
                      ? "Unavailable"
                      : at - book.time > maxAge
                        ? "Expired"
                        : clock(book.time) + " UTC"}
                  </small>
                </div>
                {book && depth && !err && (
                  <>
                    <div className="between">
                      <span className="up">Bid {money(book.bids[0][0])}</span>
                      <span className="down">Ask {money(book.asks[0][0])}</span>
                    </div>
                    <div className="depth">
                      <i
                        style={{
                          width: (100 * depth[0]) / (depth[0] + depth[1]) + "%",
                        }}
                      />
                    </div>
                    <div className="between">
                      <small>{depth[0].toFixed(4)}</small>
                      <small>{depth[1].toFixed(4)}</small>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </section>
      </div>
      <div className="stack">
        <section className="panel">
          <h2>
            <SlidersHorizontal />
            Cost model
          </h2>
          <p>
            Illustrative inputs. Enter your actual taker rates. 100 bps = 1%.
          </p>
          <div className="ledger">
            {input("usd", "Purchase ($)")}
            {venues.map((v) => (
              <div key={v}>{input(v, v + " (bps)")}</div>
            ))}
            {input("buffer", "Extra bps per side")}
            {input("fixed", "Rebalance ($)")}
          </div>
          {!ok && (
            <p className="down">
              Use $1–1,000,000 and 0–1,000 bps. Enter 0 for no fixed cost.
            </p>
          )}
          <p>
            Assumes cash on the buy venue and existing {pair} on the sell venue.
            Both legs must fill. Excludes taxes, exchange minimums, rounding and
            any costs you omit. Orders may disappear.
          </p>
          <details>
            <summary>Quote rules</summary>
            <p>
              Rejects books over 10 seconds old including request time,
              timestamps over 2 seconds apart and insufficient depth. Kraken
              uses the newest displayed level update. Snapshots are
              asynchronous. Auto runs while visible.
            </p>
          </details>
        </section>
        <section className="panel">
          <h2>Sample log</h2>
          <p>
            Historical estimates at current costs. Last 40 scans in this view.{" "}
            {history.filter((x) => x.net > 0).length} positive out of{" "}
            {history.length} priced.
          </p>
          {history.map((x) => (
            <div key={x.at} className="between log">
              <small>{clock(x.at)}</small>
              <span>
                {x.r.buy} → {x.r.sell}
              </span>
              <b>{money(x.net)}</b>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
