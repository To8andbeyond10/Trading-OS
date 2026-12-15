"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  FlaskConical,
  RefreshCw,
  Plus,
  X,
  ShieldCheck,
  ChevronDown,
  ChartCandlestick,
  ChartSpline,
  Layers,
  ScanLine,
  ArrowUpRight,
  ArrowDownRight,
  NotebookPen,
  SlidersHorizontal,
  Expand,
  Shrink,
  History,
  Trash2,
} from "lucide-react";
import {
  assets,
  change,
  cryptoPair,
  stale,
  replay,
  type Snapshot,
} from "@/lib/market";
import { study, sizePlan, mean, type Candle } from "@/lib/studies";
import "@fontsource-variable/manrope/index.css";
import "./desk.css";
const defaults = ["BTC-USD", "ETH-USD", "SOL-USD", "LINK-USD", "AVAX-USD"];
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
const frames = [3600, 21600, 86400],
  label = (f: number) => (f === 86400 ? "1D" : f === 21600 ? "6H" : "1H");
const stamp = (s: string) =>
  s.length > 10 ? s.slice(0, 16).replace("T", " ") + " UTC" : s;
function Coin({ s }: { s: string }) {
  return (
    <i className={"coin " + ticker(s)}>
      {s === "BTC-USD" ? (
        "₿"
      ) : s === "ETH-USD" ? (
        <svg width="20" height="26" viewBox="0 0 20 30">
          <path
            fill="#e8ebff"
            d="M10 0 1 15 10 20 19 15Z M1 17 10 30 19 17 10 22Z"
          />
          <path fill="#939ef9" d="M10 0v20l9-5zM10 22v8l9-13z" />
        </svg>
      ) : s === "SOL-USD" ? (
        <svg width="22" height="22" viewBox="0 0 24 24">
          {["#79f5d8", "#5fb8ed", "#ab75ff"].map((c, i) => (
            <path
              key={c}
              transform={i === 1 ? "translate(24 0)scale(-1 1)" : ""}
              fill={c}
              d={"M5 " + (2 + 7 * i) + "h18l-4 4H1z"}
            />
          ))}
        </svg>
      ) : (
        s[0]
      )}
    </i>
  );
}
const tone = (v: number) => (v < 0 ? "down" : "up");
function Delta({ n }: { n: number }) {
  return <b className={tone(n)}>{pct(n)}</b>;
}
function Spark({ b }: { b: Candle[] }) {
  const p = b.slice(-30).map((v) => v.close),
    lo = Math.min(...p),
    range = Math.max(...p) - lo;
  return (
    <svg
      width="68"
      height="30"
      viewBox="0 0 70 30"
      className={tone(p.at(-1)! - p[0])}
    >
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        points={p
          .map((v, i) => i * 2.35 + "," + (27 - (24 * (v - lo)) / (range || 1)))
          .join(" ")}
      />
    </svg>
  );
}
function Chart({ b, frame }: { b: Candle[]; frame: number }) {
  const [point, inspect] = useState<number | null>(null),
    [range, zoom] = useState(90),
    [line, toggle] = useState(false),
    [levels, showLevels] = useState(true),
    [ma, overlay] = useState(true),
    [large, expand] = useState(false);
  const { upper, lower } = study(b);
  const bars = b.slice(-range),
    n = bars.length,
    offset = b.length - n,
    last = bars[n - 1],
    idx = point === null ? n - 1 : Math.min(point, n - 1),
    bar = bars[idx];
  const avgs = bars.map((_, i) =>
    i + offset < 19
      ? null
      : mean(b.slice(i + offset - 19, i + offset + 1).map((c) => c.close)),
  );
  const values = bars.flatMap((v, i) => [
    v.high,
    v.low,
    ...(ma && avgs[i] ? [avgs[i]!] : []),
  ]);
  const lo = Math.min(...values),
    hi = Math.max(...values),
    span = hi - lo || hi * 0.01,
    vol = Math.max(...bars.map((x) => x.volume)) || 1;
  const x = (i: number) => ((i + 0.5) * 1000) / n,
    y = (v: number) => 22 + (260 * (hi - v)) / span,
    w = 640 / n;
  const points = bars.map((a, i) => x(i) + "," + y(a.close)).join(" ");
  const pos = (i: number) => x(i) / 10 + "%";
  const price = (v: number) => usd(v).slice(1);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") expand(false);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  return (
    <div className={large ? "focusChart" : ""}>
      <div className="toolrow">
        <div className="seg">
          {[30, 90, 180].map((k) => (
            <button
              key={k}
              aria-pressed={range === k}
              onClick={() => {
                inspect(null);
                zoom(k);
              }}
            >
              {k}
            </button>
          ))}
        </div>
        <button
          title="Toggle 20-bar moving average"
          aria-pressed={ma}
          onClick={() => overlay(!ma)}
          className="ma"
        >
          SMA 20
        </button>
        <div className="spacer" />
        <button
          aria-label="Previous 20-bar high and low"
          title="Previous 20-bar high and low"
          aria-pressed={levels}
          onClick={() => showLevels(!levels)}
        >
          <ScanLine />
        </button>
        <button
          aria-label="Candlesticks"
          aria-pressed={!line}
          onClick={() => toggle(false)}
        >
          <ChartCandlestick />
        </button>
        <button
          aria-label="Line chart"
          aria-pressed={line}
          onClick={() => toggle(true)}
        >
          <ChartSpline />
        </button>
        <button
          aria-label={large ? "Close expanded chart" : "Expand chart"}
          onClick={() => expand(!large)}
        >
          {large ? <Shrink /> : <Expand />}
        </button>
      </div>
      <div className="ohlc">
        {["O", "H", "L", "C"].map((k, i) => (
          <span key={k}>
            {k} <b>{price([bar.open, bar.high, bar.low, bar.close][i])}</b>
          </span>
        ))}
        <span>
          Vol{" "}
          <b>
            {bar.volume.toLocaleString("en-US", { maximumFractionDigits: 1 })}
          </b>
        </span>
      </div>
      <div
        className="proPlot"
        tabIndex={0}
        role="slider"
        aria-label="Inspect candle"
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={idx + 1}
        aria-valuetext={stamp(bar.day) + " " + usd(bar.close)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            inspect(
              Math.max(
                0,
                Math.min(n - 1, idx + (e.key === "ArrowLeft" ? -1 : 1)),
              ),
            );
          }
        }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          inspect(
            Math.max(
              0,
              Math.min(n - 1, Math.floor(((e.clientX - r.left) * n) / r.width)),
            ),
          );
        }}
        onPointerLeave={() => inspect(null)}
        onBlur={() => inspect(null)}
      >
        <svg viewBox="0 0 1000 360" preserveAspectRatio="none">
          <defs>
            <linearGradient id="aura" x2="0" y2="1">
              <stop stopColor="#987fff" stopOpacity=".48" />
              <stop offset="1" stopColor="#836bff" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <path
              key={k}
              d={`M0 ${22 + k * 52}h1000 M${k * 200} 0v360`}
              stroke="#ffffff0d"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {bars.map((a, i) => (
            <g
              key={a.day}
              className={tone(a.close - a.open)}
              fill="currentColor"
            >
              <rect
                x={x(i) - w / 2}
                y={360 - (a.volume / vol) * 59}
                width={w}
                height={(a.volume / vol) * 59}
                opacity=".45"
              />
              {!line && (
                <>
                  <path
                    d={`M${x(i)} ${y(a.high)}V${y(a.low)}`}
                    stroke="currentColor"
                    vectorEffect="non-scaling-stroke"
                  />
                  <rect
                    x={x(i) - w / 2}
                    y={Math.min(y(a.close), y(a.open))}
                    width={w}
                    height={Math.max(1.2, Math.abs(y(a.close) - y(a.open)))}
                    rx=".7"
                  />
                </>
              )}
            </g>
          ))}
          {line && (
            <>
              <polygon points={`0,310 ${points} 1000,310`} fill="url(#aura)" />
              <polyline
                points={points}
                fill="none"
                stroke="#b5a1ff"
                strokeWidth="2.4"
                vectorEffect="non-scaling-stroke"
              />
            </>
          )}
          {levels &&
            [upper, lower].map((v, i) => (
              <path
                key={i}
                d={`M${x(n - 21)} ${y(v)}H1000`}
                stroke={i ? "#4ae2bd" : "#ff758b"}
                opacity=".78"
                strokeDasharray="5 4"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          {ma && (
            <polyline
              points={avgs
                .map((v, i) => (v ? x(i) + "," + y(v) : ""))
                .join(" ")}
              fill="none"
              stroke="#f1bc78"
              strokeWidth="1.55"
              vectorEffect="non-scaling-stroke"
            />
          )}
          <path
            d={`M0 ${y(bar.close)}H1000`}
            stroke={point === null ? "currentColor" : "white"}
            className={tone(bar.close - bar.open)}
            strokeDasharray="4 4"
            opacity=".63"
          />
        </svg>
        {[0, 1, 2, 3, 4, 5].map(
          (k) =>
            Math.abs(y(bar.close) - 22 - k * 52) > 25 && (
              <small key={k} style={{ top: (22 + k * 52) / 3.6 + "%" }}>
                {price(hi - (span * k) / 5)}
              </small>
            ),
        )}
        <small
          className={"tag " + tone(bar.close - bar.open)}
          style={{ top: y(bar.close) / 3.6 + "%" }}
        >
          {price(bar.close)}
        </small>
        {[0, 1, 2, 3].map((k) => {
          const d = bars[Math.round((k * (n - 1)) / 3)].day;
          return (
            <em
              key={k}
              style={{
                left: k * 33.3 + "%",
                transform: "translateX(-" + k * 33 + "%)",
              }}
            >
              {frame === 86400
                ? date(d)
                : d.slice(5, 10) + " " + d.slice(11, 13) + "h"}
            </em>
          );
        })}
        {point !== null && (
          <div className="hair" style={{ left: pos(idx) }}>
            <b style={idx < n / 2 ? { left: 0 } : { right: 0 }}>
              {stamp(bar.day)}
            </b>
          </div>
        )}
      </div>
      <div className="between foot">
        <span>
          {n} bars · {label(frame)} · UTC
        </span>
        <span>Closed through {stamp(last.day)}</span>
      </div>
    </div>
  );
}
function Metrics({ bars }: { bars: Candle[] }) {
  const t = study(bars),
    c = bars.at(-1)!.close;
  return (
    <section className="panel readings">
      <div className="between">
        <h2>
          <ScanLine />
          Market structure
        </h2>
        <strong>{t.state}</strong>
      </div>
      <div className="rail">
        <span>
          20-bar low <b>{usd(t.lower)}</b>
        </span>
        <div>
          <i
            style={{
              left:
                Math.max(
                  0,
                  Math.min(
                    100,
                    (100 * (c - t.lower)) / (t.upper - t.lower || 1),
                  ),
                ) + "%",
            }}
          />
        </div>
        <span>
          20-bar high <b>{usd(t.upper)}</b>
        </span>
      </div>
      <div className="stats">
        {[
          ["RSI · 14", t.rsi.toFixed(1)],
          ["ATR · 14", usd(t.atr)],
          [
            "Relative vol.",
            t.relative === null ? "—" : t.relative.toFixed(2) + "×",
          ],
          ["vs. SMA 20", pct(change(t.sma, c))],
        ].map(([k, v]) => (
          <div key={k}>
            {k}
            <b>{v}</b>
          </div>
        ))}
      </div>
      <details>
        <summary>How to read these levels</summary>
        <p>
          A close outside the previous 20 bars’ highs or lows marks a break. A
          wick alone doesn’t count. The marker shows the latest close, clamped
          at the edges. RSI measures momentum, ATR measures typical price range,
          and volume compares with the previous 20-bar average. These are
          historical observations.
        </p>
      </details>
    </section>
  );
}
type Note = { id: string; title: string; body: string };
function Plan({ s, c }: { s: string; c: number }) {
  const [fields, set] = useState(["", "", String(c), "", "", "10"]),
    [note, write] = useState(""),
    [notes, save] = useState<Note[]>([]),
    [err, error] = useState(false);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem("tos:plans") || "[]");
      if (
        !Array.isArray(v) ||
        !v.every(
          (x) =>
            typeof x?.body === "string" &&
            typeof x.title === "string" &&
            typeof x.id === "string",
        )
      )
        throw Error();
      save(v);
    } catch {
      error(true);
    }
  }, []);
  function store(v: Note[]) {
    try {
      localStorage.setItem("tos:plans", JSON.stringify(v));
      save(v);
      write("");
    } catch {
      error(true);
    }
  }
  const [cash, risk, entry, stop, target, bps] = fields.map(Number);
  const r = fields.every((f) => f.trim())
    ? sizePlan(cash, risk, entry, stop, target, bps, cryptoPair(s))
    : null;
  return (
    <section className="panel work">
      <h2>
        <NotebookPen />
        Long trade planner
      </h2>
      <p>
        Simulate a cash position. Entry starts at the last closed price. No
        leverage or orders.
      </p>
      <div className="fields">
        {[
          "Capital ($)",
          "Risk budget (%)",
          "Entry ($)",
          "Stop ($)",
          "Target ($)",
          "Cost per side (bps)",
        ].map((name, i) => (
          <label key={name}>
            {name}
            <input
              inputMode="decimal"
              value={fields[i]}
              onChange={(e) =>
                set(fields.map((f, j) => (j === i ? e.target.value : f)))
              }
            />
          </label>
        ))}
      </div>
      {r ? (
        <div className="stats">
          {[
            ["Units", r.units],
            ["At stop", usd(-r.loss)],
            ["At target", usd(r.profit)],
            ["Reward / risk", r.ratio.toFixed(2) + " R"],
          ].map(([k, v]) => (
            <div key={k}>
              {k}
              <b>{v}</b>
            </div>
          ))}
        </div>
      ) : (
        <p>
          Enter capital and risk (0–100%, above zero). Set stop below entry and
          target above it. Costs can range from 0 to 500 basis points.
        </p>
      )}
      <p>
        Costs apply on entry and exit. A gap or poor fill can exceed the modeled
        loss. {r?.units === 0 ? "Budget is too small for one unit." : ""}
      </p>
      <textarea
        aria-label="Trade thesis"
        placeholder="Thesis, catalyst and what would invalidate this idea…"
        value={note}
        onChange={(e) => write(e.target.value)}
      />
      <button
        className="cta"
        disabled={!r?.units || err}
        onClick={() => {
          if (r)
            store([
              {
                id: crypto.randomUUID(),
                title: ticker(s) + " · " + new Date().toLocaleString(),
                body: `Entry ${usd(entry)} · Stop ${usd(stop)} · Target ${usd(target)} · ${bps} bps per side · ${r.units} units · Modeled loss ${usd(r.loss)} · ${r.ratio.toFixed(2)} R\n${note}`,
              },
              ...notes,
            ]);
        }}
      >
        Save plan on device
      </button>
      <h2>Plan journal · {notes.length}</h2>
      {err && <p>Browser storage unavailable.</p>}
      {notes.map((x) => (
        <div key={x.id} className="note">
          <div className="between">
            <b>{x.title}</b>
            <button
              aria-label="Delete plan"
              onClick={() => {
                if (confirm("Delete this plan?"))
                  store(notes.filter((n) => n.id !== x.id));
              }}
            >
              <Trash2 />
            </button>
          </div>
          <p>{x.body}</p>
        </div>
      ))}
    </section>
  );
}
function Replay({ b }: { b: Candle[] }) {
  const [window, setWindow] = useState(20),
    [cost, setCost] = useState(10),
    last = b.at(-1)!;
  const result = b.length >= window + 2 ? replay(b, window, cost) : null;
  return (
    <article className="panel work">
      <div className="between">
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
          <div className="stats">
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
            {stamp(result.start)} – {stamp(last.day)} · Uses all available bars
            after warm-up. Enter at the next close when price closes above the
            average. Exit at the next close otherwise. Both strategies exit at
            the end and include costs.
          </p>
        </>
      ) : (
        <p>Insufficient history for this window.</p>
      )}
    </article>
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
  const [frame, choose] = useState(86400),
    [tab, go] = useState(0),
    [intra, update] = useState<Record<number, Snapshot | string>>({}),
    [rank, sort] = useState(false);
  useEffect(() => {
    if (!cryptoPair(symbol)) return;
    const controller = new AbortController();
    async function load() {
      for (const f of [3600, 21600]) {
        try {
          const res = await fetch(
            "/api/market?symbol=" + symbol + "&interval=" + f,
            { signal: controller.signal },
          );
          const data = await res.json();
          if (!controller.signal.aborted) {
            update((v) => ({
              ...v,
              [f]: res.ok ? data : "History unavailable",
            }));
            setNow(Date.now());
          }
        } catch {
          if (!controller.signal.aborted)
            update((v) => ({ ...v, [f]: "Connection unavailable" }));
        }
      }
    }
    load();
    return () => controller.abort();
  }, [symbol, refresh]);
  function pick(s: string) {
    if (s !== symbol) {
      select(s);
      update({});
      if (!cryptoPair(s)) choose(86400);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  const get = (f: number) => (f === 86400 ? rows[symbol] : intra[f]);
  const active = get(frame),
    b = typeof active === "object" ? active.bars : null,
    last = b?.at(-1),
    move = b ? change(b.at(-2)!.close, b.at(-1)!.close) : 0;
  const retry = () => {
    setRows({});
    update({});
    setRefresh((n) => n + 1);
  };
  const score = (s: string) => {
    const v = rows[s];
    return typeof v === "object" && !stale(v, now)
      ? change(v.bars.at(-30)!.close, v.bars.at(-1)!.close)
      : -Infinity;
  };
  const list = rank ? [...watch].sort((a, b) => score(b) - score(a)) : watch;
  return (
    <main className="pro">
      <header>
        <div className="contain between">
          <div className="brand">
            <svg width="35" height="32" viewBox="0 0 36 32">
              <path fill="#c3b6ff" d="M7 2H36L32 9H3Z" />
              <path fill="#9671ff" d="M11 12H23L12 31H0Z" />
              <path fill="#6966e8" d="M26 12H32L21 31H15Z" />
            </svg>
            Trading<span>OS</span>
          </div>
          <nav>
            {["Overview", "Trade plan", "Replay"].map((t, i) => (
              <button key={t} aria-pressed={tab === i} onClick={() => go(i)}>
                {
                  [
                    <Layers key="a" />,
                    <NotebookPen key="b" />,
                    <History key="c" />,
                  ][i]
                }
                {t}
              </button>
            ))}
            <Link className="heatLink" href="/heaters">Heaters</Link>
            <Link href="/arbitrage">Arb</Link>
            <Link href="/research">
              <FlaskConical />
              Lab
            </Link>
          </nav>
          <div className="status">
            <ShieldCheck />
            Read only
            <button title="Refresh data" onClick={retry}>
              <RefreshCw />
            </button>
          </div>
        </div>
      </header>
      <div className="contain grid">
        <div className="stack">
          {b && last && typeof active === "object" ? (
            <>
              <section className="panel hero">
                <div className="between title">
                  <div className="pair">
                    <Coin s={symbol} />
                    <div>
                      <h1>
                        {assets[symbol]} <small>{ticker(symbol)}/USD</small>
                      </h1>
                      <span>
                        {active.source} · {label(frame)} close
                      </span>
                    </div>
                  </div>
                  <div className="seg">
                    {(cryptoPair(symbol) ? frames : [86400]).map((f) => (
                      <button
                        key={f}
                        aria-pressed={frame === f}
                        onClick={() => choose(f)}
                      >
                        {label(f)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="quote">
                  {usd(last.close)}
                  <span className={tone(move)}>
                    {move >= 0 ? <ArrowUpRight /> : <ArrowDownRight />}
                    {pct(move)}
                  </span>
                </div>
                {stale(active, now) && (
                  <p className="down">
                    Stale data · Check the last completed candle before using
                    these figures.
                  </p>
                )}
                {tab === 0 && (
                  <Chart key={symbol + frame} b={b} frame={frame} />
                )}
                {tab !== 0 && <p>Last completed bar · {stamp(last.day)}</p>}
              </section>
              {tab === 0 && <Metrics bars={b} />}
              <div hidden={tab !== 1}>
                <Plan key={symbol + frame} c={last.close} s={symbol} />
              </div>
              {tab === 2 && <Replay b={b} />}
            </>
          ) : (
            <section className="panel empty">
              <Activity />
              <h2>{symbol ? assets[symbol] : "Markets"}</h2>
              <p>
                {typeof active === "string"
                  ? active
                  : ready && !symbol
                    ? "Use + in your watchlist to add a market."
                    : "Loading completed bars…"}
              </p>
              {active && (
                <button className="cta" onClick={retry}>
                  Retry
                </button>
              )}
            </section>
          )}
        </div>
        <div className="stack side">
          <aside className="panel">
            <div className="between">
              <h2>
                Watchlist <small>{watch.length}</small>
              </h2>
              <button
                className="add"
                aria-label="Edit watchlist"
                aria-expanded={add}
                onClick={() => setAdd(!add)}
              >
                {add ? <X /> : <Plus />}
              </button>
            </div>
            {add && (
              <div className="picker">
                <p>Equities require a Twelve Data key.</p>
                {Object.keys(assets)
                  .filter((s) => !watch.includes(s))
                  .map((s) => (
                    <button
                      key={s}
                      onClick={() => {
                        setWatch([...watch, s]);
                        pick(s);
                        setAdd(false);
                      }}
                    >
                      + {ticker(s)}
                    </button>
                  ))}
              </div>
            )}
            <div className="between caption">
              USD CLOSE
              <button onClick={() => sort(!rank)}>
                {rank ? "30-BAR RANK" : "DAILY CHANGE"} <ChevronDown />
              </button>
            </div>
            {list.map((s) => {
              const data = rows[s],
                v = typeof data === "object" ? data.bars : null;
              return (
                <div
                  key={s}
                  className={"item " + (symbol === s ? "chosen" : "")}
                >
                  <button className="asset" onClick={() => pick(s)}>
                    <Coin s={s} />
                    <b>{ticker(s)}</b>
                    {v && typeof data === "object" ? (
                      <>
                        <Spark b={v} />
                        <span>
                          {usd(v.at(-1)!.close)}
                          <small>
                            {stale(data, now) ? (
                              "Stale"
                            ) : (
                              <Delta
                                n={
                                  rank
                                    ? score(s)
                                    : change(v.at(-2)!.close, v.at(-1)!.close)
                                }
                              />
                            )}
                          </small>
                        </span>
                      </>
                    ) : (
                      <small>{data ? "Unavailable" : "Loading"}</small>
                    )}
                  </button>
                  {add && (
                    <button
                      title={"Remove " + ticker(s)}
                      onClick={() => {
                        const arr = watch.filter((x) => x !== s);
                        setWatch(arr);
                        if (symbol === s) pick(arr[0] || "");
                      }}
                    >
                      <X />
                    </button>
                  )}
                </div>
              );
            })}
            {saveError && <p>Watchlist storage unavailable.</p>}
          </aside>
          {symbol && (
            <section className="panel trend">
              <h2>
                <Activity />
                Trend by interval
              </h2>
              <p>Close relative to its 20-bar average</p>
              {(cryptoPair(symbol) ? frames : [86400]).map((f) => {
                const row = get(f),
                  data = typeof row === "object" ? row : null,
                  t = data ? study(data.bars) : null,
                  d = data && t ? change(t.sma, data.bars.at(-1)!.close) : 0;
                return (
                  <button
                    key={f}
                    aria-pressed={f === frame}
                    onClick={() => {
                      choose(f);
                      go(0);
                      window.scrollTo(0, 0);
                    }}
                  >
                    <b>{label(f)}</b>
                    {data && t && !stale(data, now) ? (
                      <>
                        <span className={tone(d)}>
                          {d >= 0 ? <ArrowUpRight /> : <ArrowDownRight />}
                          {t.bias}
                        </span>
                        <Delta n={d} />
                      </>
                    ) : (
                      <span>
                        {data ? "Stale" : row ? "Unavailable" : "Loading…"}
                      </span>
                    )}
                  </button>
                );
              })}
            </section>
          )}
        </div>
      </div>
      <div className="contain between end">
        <span>
          Completed bars only · Data may be delayed{" "}
          {typeof active === "object" &&
            " · Fetched " + new Date(active.fetchedAt).toLocaleTimeString()}
        </span>
        <Link href="/demo">Original demo ↗</Link>
      </div>
    </main>
  );
}
