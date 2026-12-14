"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  ShieldCheck,
  Plus,
  RefreshCw,
  X,
  FlaskConical,
  ChartNoAxesCombined,
  ArrowDownRight,
  SlidersHorizontal,
} from "lucide-react";
import {
  assets,
  change,
  cryptoPair,
  stale,
  replay,
  type Snapshot,
  type Bar,
} from "@/lib/market";
import "./desk.css";

const defaults = ["BTC-USD", "ETH-USD", "SOL-USD"];
const key = "trading-os:watch:v2";
const ticker = (s: string) => s.replace("-USD", "");
const usd = (n: number) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: n < 1 ? 5 : 2,
  });
const pct = (n: number) => (n > 0 ? "+" : "") + n.toFixed(2) + "%";
const date = (day: string) =>
  new Date(day).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
function Delta({ n }: { n: number }) {
  return <b className={n < 0 ? "dLoss" : "dGain"}>{pct(n)}</b>;
}
function badge(s: string) {
  return (
    <span className={"dCoin c" + ticker(s)}>
      {(
        { "BTC-USD": "₿", "ETH-USD": "♦", "SOL-USD": "≋" } as Record<
          string,
          string
        >
      )[s] || s[0]}
    </span>
  );
}

function Plot({ bars, mini = false }: { bars: Bar[]; mini?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const p = bars.map((b) => b.close),
    lo = Math.min(...p),
    hi = Math.max(...p);
  const x = (i: number) => (i * 100) / (p.length - 1),
    y = (v: number) => (hi === lo ? 50 : 94 - ((v - lo) * 88) / (hi - lo));
  const points = p.map((v, i) => x(i) + "," + y(v)).join(" ");
  const color = p.at(-1)! >= p[0] ? "#65f5bb" : "#ff8395";
  const bar = hover === null ? null : bars[hover];
  return (
    <div
      className={mini ? "dMini" : "dPlot"}
      onPointerLeave={() => setHover(null)}
      onPointerMove={(e) => {
        if (mini) return;
        const r = e.currentTarget.getBoundingClientRect();
        setHover(
          Math.round(
            Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) *
              (p.length - 1),
          ),
        );
      }}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {!mini && (
          <>
            <defs>
              <linearGradient id="mist" x2="0" y2="1">
                <stop stopColor={color} stopOpacity=".32" />
                <stop offset="1" stopColor={color} stopOpacity="0" />
              </linearGradient>
            </defs>
            <polygon
              points={"0,100 " + points + " 100,100"}
              fill="url(#mist)"
            />
          </>
        )}
        <polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth={mini ? 1.4 : 2.3}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {!mini && (
        <>
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              style={{
                left: i * 25 + "%",
                transform: "translateX(-" + i * 25 + "%)",
              }}
            >
              {date(bars[Math.round((i * (p.length - 1)) / 4)].day)}
            </span>
          ))}
          {hi !== lo &&
            [hi, (hi + lo) / 2, lo].map((v) => (
              <small key={v} style={{ top: y(v) + "%" }}>
                {usd(v)}
              </small>
            ))}
          <i style={{ top: y(p.at(-1)!) + "%", background: color }} />
          {bar && hover !== null && (
            <div className="dCursor" style={{ left: x(hover) + "%" }}>
              <strong style={hover > p.length / 2 ? { right: 0 } : { left: 0 }}>
                {date(bar.day)} · {usd(bar.close)}
              </strong>
            </div>
          )}
        </>
      )}
    </div>
  );
}
function Detail({ data, now }: { data: Snapshot; now: number }) {
  const [period, setPeriod] = useState(90),
    [window, setWindow] = useState(20),
    [cost, setCost] = useState(10);
  const bars = data.bars.slice(-period),
    last = bars.at(-1)!,
    prices = bars.map((b) => b.close);
  const diff = change(prices[0], last.close);
  const result =
    data.bars.length >= window + 2 ? replay(data.bars, window, cost) : null;
  return (
    <>
      <article className="dCard dDetail">
        <div className="dLine">
          <div className="dFlex">
            {badge(data.symbol)}
            <div>
              <h2>{assets[data.symbol]}</h2>
              <small>{ticker(data.symbol)} / USD</small>
            </div>
          </div>
          <div className="dTabs">
            {[30, 90, 180].map((n) => (
              <button
                key={n}
                aria-pressed={period === n}
                onClick={() => setPeriod(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <div className="dPrice">{usd(last.close)}</div>
        <div className="dFlex">
          {diff < 0 ? (
            <ArrowDownRight color="#ff8395" size={17} />
          ) : (
            <ArrowUpRight color="#65f5bb" size={17} />
          )}
          <Delta n={diff} />
          <small>over {bars.length} daily closes</small>
        </div>
        <Plot bars={bars} />
        <div className="dLine dMeta">
          <span>
            {data.source} · {last.day}{" "}
            {stale(data, now) && <b className="dLoss">Stale</b>}
          </span>
          <span>
            Fetched{" "}
            {new Date(data.fetchedAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>
      </article>
      <article className="dCard dReplay">
        <div className="dLine">
          <h2>
            <SlidersHorizontal size={18} /> Strategy replay
          </h2>
          <small>HISTORICAL</small>
        </div>
        <div className="dInputs">
          <label>
            Moving average{" "}
            <select value={window} onChange={(e) => setWindow(+e.target.value)}>
              {[10, 20, 50].map((n) => (
                <option key={n} value={n}>
                  {n} bars
                </option>
              ))}
            </select>
          </label>
          <label>
            Cost per side{" "}
            <select value={cost} onChange={(e) => setCost(+e.target.value)}>
              {[0, 5, 10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n / 100}%
                </option>
              ))}
            </select>
          </label>
        </div>
        {result ? (
          <>
            <div className="dStats">
              <div>
                Strategy
                <Delta n={result.net} />
              </div>
              <div>
                Buy &amp; hold
                <Delta n={result.hold} />
              </div>
              <div>
                Max drawdown
                <Delta n={result.dd} />
              </div>
              <div>
                Round trips<b>{result.entries}</b>
              </div>
            </div>
            <p>
              {result.start} – {last.day} · Uses all available bars after
              warm-up. Enter at the next close when price closes above the
              average. Exit at the next close otherwise. Both strategies exit at
              the end and include costs.
            </p>
          </>
        ) : (
          <p>Insufficient history for this window.</p>
        )}
      </article>
    </>
  );
}
export default function Desk() {
  const [watch, setWatch] = useState<string[]>([]),
    [symbol, select] = useState(""),
    [ready, setReady] = useState(false),
    [add, setAdd] = useState(false),
    [saveError, setSaveError] = useState(false);
  const [rows, setRows] = useState<Record<string, Snapshot | string>>({}),
    [refresh, setRefresh] = useState(0),
    [now, setNow] = useState(0);
  useEffect(() => {
    let list = defaults;
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (
        Array.isArray(saved) &&
        saved.every((s) => typeof s === "string" && Object.hasOwn(assets, s))
      )
        list = [...new Set<string>(saved)];
    } catch {
      setSaveError(true);
    }
    setWatch(list);
    select(list[0] || "");
    setReady(true);
    const tick = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(tick);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(key, JSON.stringify(watch));
    } catch {
      setSaveError(true);
    }
  }, [watch, ready]);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      for (const s of [symbol, ...watch.filter((x) => x !== symbol)]) {
        if (controller.signal.aborted) return;
        if (!s || rows[s]) continue;
        let row: Snapshot | string;
        try {
          const res = await fetch("/api/market?symbol=" + s, {
            signal: controller.signal,
            cache: "no-store",
          });
          const body = await res.json();
          row = res.ok ? body : body.error || "Unavailable";
        } catch {
          row = "Connection unavailable.";
        }
        if (controller.signal.aborted) return;
        setNow(Date.now());
        setRows((prev) => ({ ...prev, [s]: row }));
      }
    }
    load();
    return () => controller.abort();
    // Fetch missing symbols only on list changes and manual refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watch, refresh, symbol]);
  const active = rows[symbol];
  const retry = () => {
    setRows({});
    setRefresh((n) => n + 1);
  };
  return (
    <main className="desk">
      <header>
        <div className="dWrap dLine">
          <div className="dLogo">
            <ChartNoAxesCombined size={24} />
            Trading OS <small>2.0</small>
          </div>
          <Link href="/research">
            <FlaskConical size={16} /> Research Lab <ArrowUpRight size={14} />
          </Link>
        </div>
      </header>
      <div className="dWrap">
        <div className="dLine dTitle">
          <div>
            <small>USD MARKETS &nbsp; / &nbsp; DAILY</small>
            <h1>Market desk</h1>
          </div>
          <div className="dFlex">
            <ShieldCheck size={16} /> Read only
            <button title="Refresh history" onClick={retry}>
              <RefreshCw size={17} />
            </button>
          </div>
        </div>
        <div className="dGrid">
          <div className="dSide">
            <aside className="dCard">
              <div className="dLine">
                <h2>
                  Watchlist <small>{watch.length}</small>
                </h2>
                <button
                  aria-label="Edit watchlist"
                  aria-expanded={add}
                  onClick={() => setAdd(!add)}
                >
                  {add ? <X /> : <Plus />}
                </button>
              </div>
              {add && (
                <div className="dAdd">
                  <p>Select a market to add. Equities require Twelve Data.</p>
                  {Object.keys(assets)
                    .filter((s) => !watch.includes(s))
                    .map((s) => (
                      <button
                        key={s}
                        onClick={() => {
                          setWatch([...watch, s]);
                          select(s);
                          setAdd(false);
                        }}
                      >
                        + {ticker(s)}
                      </button>
                    ))}
                </div>
              )}
              {watch.map((s) => {
                const row = rows[s],
                  bars = typeof row === "object" ? row.bars : null;
                return (
                  <div key={s} className="dItem" data-active={symbol === s}>
                    <button className="dRow" onClick={() => select(s)}>
                      {badge(s)}
                      <span>
                        {ticker(s)}
                        <small>{cryptoPair(s) ? "Crypto" : "Equity"}</small>
                      </span>
                      {bars ? (
                        <>
                          <Plot mini bars={bars.slice(-30)} />
                          <span>
                            {usd(bars.at(-1)!.close)}
                            <small>
                              {typeof row === "object" && stale(row, now) ? (
                                "Stale"
                              ) : (
                                <Delta
                                  n={change(
                                    bars.at(-2)!.close,
                                    bars.at(-1)!.close,
                                  )}
                                />
                              )}
                            </small>
                          </span>
                        </>
                      ) : (
                        <small>{row ? "Unavailable" : "Loading…"}</small>
                      )}
                    </button>
                    <button
                      title={"Remove " + ticker(s)}
                      onClick={() => {
                        const list = watch.filter((x) => x !== s);
                        setWatch(list);
                        if (symbol === s) select(list[0] || "");
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                );
              })}
              <p>
                {saveError
                  ? "Browser storage unavailable. Changes may be lost."
                  : "Saved on this device."}{" "}
                Daily change · 30-bar charts.
              </p>
            </aside>{" "}
            <section className="dCard dInfo">
              <h2>30-bar momentum</h2>
              <p>
                Ranked by change across the last 30 closes. Stale and missing
                histories excluded.
              </p>
              {watch
                .flatMap((s) => {
                  const row = rows[s];
                  if (typeof row !== "object" || stale(row, now)) return [];
                  return [
                    {
                      s,
                      n: change(
                        row.bars.at(-30)!.close,
                        row.bars.at(-1)!.close,
                      ),
                    },
                  ];
                })
                .sort((a, b) => b.n - a.n)
                .map(({ s, n }, i) => (
                  <button key={s} className="dRank" onClick={() => select(s)}>
                    <small>{String(i + 1).padStart(2, "0")}</small>
                    {ticker(s)}
                    <Delta n={n} />
                  </button>
                ))}
              <p>
                Completed daily candles only. Today’s UTC candle is excluded.
                Data may be delayed or incomplete.
              </p>
              <Link href="/demo">
                Original demo <ArrowUpRight size={15} />
              </Link>
            </section>
          </div>
          {typeof active === "object" ? (
            <Detail key={symbol} data={active} now={now} />
          ) : (
            <article className="dCard dDetail dEmpty" role="status">
              <Activity />
              <h2>
                {symbol
                  ? ticker(symbol)
                  : ready
                    ? "Watchlist empty"
                    : "Market desk"}
              </h2>
              {active ||
                (!ready || symbol
                  ? "Loading daily closes…"
                  : "Use + to add a market.")}
              {active && <button onClick={retry}>Retry</button>}
            </article>
          )}
        </div>
      </div>
    </main>
  );
}
