# Trading OS 2.0 preview

The market desk at `/` displays completed USD candles. The original dashboard is at `/demo`. The Research Lab at `/research` uses synthetic fixtures only. Execution is disabled throughout.

## Run

With Node 22.14+ or 24, run `npm ci`, `npm run test:research`, then `npm run dev`. For production validation run `npm run build` and `npm start`.

- Coinbase Exchange public candles power the six crypto pairs. No key is needed. Availability depends on network and region.
- For US stocks and SPY set `TWELVE_DATA_API_KEY` in the server environment (locally in .env.local, or in Vercel Preview settings and redeploy). Check your plan's display and redistribution rights before exposing data publicly. Restrict preview access to protect quota. No key is sent to the browser.
- `GET /api/market?symbol=BTC-USD` accepts the fixed universe in src/lib/market.ts. Successful snapshots use a 3-minute revalidation interval plus a 1-minute shared HTTP cache. Refresh requests the latest cached history. Stale labels appear after two intervals for crypto or five days for stocks measured from the last bar opening time. No simulated fallback.
- Watchlists persist only in browser storage. Use + to add symbols and × to remove. Chart periods count bars. Hover or drag on the chart to inspect closes.
- Replay uses up to 180 bars including warm-up. It invests the full simulated balance when the prior close exceeds its trailing mean and otherwise holds cash. It applies a flat percentage per fill and marks drawdown at bar closes. No dividends, tax, interest, order book simulation or missing-day reconstruction. Check corporate actions separately. No holdout test or profitability claim.
- The synthetic Research Lab blocks the composite at downside risk ≥75 even when other inputs are perfect. Incomplete reports withhold the composite. No live score, AI integration or brokerage connection.

## Desk tools

- Crypto supports 1H, 6H and 1D (interval query values 3600, 21600, 86400). Stocks support 1D. Watchlist changes always use daily bars. Change the ranking to compare the first and last closes in a 30-bar window.
- The chart shows up to 180 completed bars. The 20-bar channel and relative volume exclude the latest candle from the baseline. RSI and ATR use Wilder smoothing over 14 intervals. The trend panel compares each interval’s latest close against its own 20-bar simple average. Gaps are not filled.
- The long-only planner caps notional plus entry cost at available capital, rounds down to whole shares or eight crypto decimals, and models symmetric proportional costs at each fill. It cannot cap actual losses or model exchange lot limits. Journal entries are stored unencrypted on the current browser origin. Clearing site data deletes them.
- Charts, journal, risk estimates and historical simulations have no broker connection.

## Historical milestone 1


A mobile-first, research-focused trading intelligence terminal. An **original implementation**, with [QuantDinger](https://github.com/OpenByteInc/QuantDinger) used for high-level architecture and feature research (Apache-2.0). No QuantDinger code is included in this scaffold.

## Milestone 1 — Research terminal UI

- Responsive dark dashboard, mobile navigation and accessible filtering.
- Sample overview chart, sample watchlist and research assistant placeholder.
- Clear "DEMO DATA" labeling throughout. **Every displayed quote and performance statistic is illustrative** and must not be relied on for trading.
- Disabled trade execution; no wallet connections, broker authentication, personal financial information, or order endpoints.
- Health endpoint: `GET /api/health`.

## Local development

Requires Node.js 22+.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Deployment

Deploy the repository to Vercel using the Next.js preset. The connected Vercel project may need to be linked manually (Settings → Git) if the provider connection is not yet authorized. No environment variables are required for Milestone 1.

## Next milestones

1. Replace illustrative data with a licensed, rate-limited data provider; add timestamps, stale-data indicators, caching, server-only credentials, normalized symbol and timeframe schemas, and fetch/error tests.
2. Implement saved watchlists, real screeners, asset pages, and authenticated user settings.
3. Add reproducible backtest workflows with fee/slippage modeling, holdout validation, paper-only accounts, and an auditable event log.
4. Evaluate live trading only after explicit user opt-in, broker integration security review, clear risk controls, and legal/compliance assessment.

## Safety

Research software; not financial advice. Demo metrics are not market feeds. There is no live or paper execution in Milestone 1.

## Spread radar

Open /arbitrage to compare BTC, ETH or SOL against USD on Coinbase Exchange, Kraken and Bitstamp. No account credentials or trading permissions are used. GET /api/books?pair=BTC coalesces requests per pair in one process for 1.5 seconds. Auto samples the selected pair every 15 seconds while visible. This is a public REST research view, with no continuous background monitor or execution guarantee.

The scanner spends the selected USD notional before fees across up to 50 ask levels and sells the same units into up to 50 bid levels. It deducts both venue rates, a separate per-side execution buffer and a fixed rebalancing estimate. Illustrative defaults are $250, 60/40/50 bps respectively, 5 bps per leg and $0 rebalancing. Replace these with actual costs. The model assumes prefunded cash and inventory. It omits venue minimums, lot rounding, leg failure, inventory price exposure, taxes and any unentered costs.

A comparison requires two uncrossed books within 2 seconds of each other and 10 seconds of estimated age. The UI adds full network round-trip time and elapsed display time. Kraken's newest level timestamp is a proxy. Missing feeds are never substituted. The last 40 samples in the current view are re-priced under the current inputs. Only costs persist locally. The log is hypothetical, with no actual fills.

## Heaters

Open /heaters for a long-only daily research screen. It checks the fixed universe in src/lib/market.ts at page load, on return to the tab and every 30 minutes while visible. No background process, alerts or orders. Kraken USD history is independent of the Coinbase desk. Stocks require TWELVE_DATA_API_KEY and provider quota. Incomplete, unavailable and stale feeds cannot qualify. Expected freshness is yesterday UTC for crypto or the prior weekday for stocks, conservatively excluding exchange holidays until another close arrives.

The experiment matches each asset's position relative to its 20-day average and sign of its five-bar return. Simulated entry at the next close and exit one bar later use editable symmetric costs. Keep the first 60% of bars for estimation and the rest for evaluation, purging training outcomes that touch the split. Add five hypothetical wins and five losses to early counts. The gated list requires at least 60 early and 40 later matches, estimate and later win rate both at least 60%, a positive later mean beating the same-period unconditional mean, and an approximate Wilson 95% lower bound above 50%. The bound is descriptive only. Serial dependence, screening multiple assets, survivorship bias, changing markets, holiday gaps, and repeated parameter choices can undermine results. Estimates have no prospective calibration guarantee.

Economic radar uses selected official BLS calendar entries in Eastern time. Median absolute close-to-close moves on matching previous release dates require at least three observations and are contextual, not causal. No news surprise or direction prediction. Lack of a scheduled event in this feed does not mean no event risk.
