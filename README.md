# Trading OS 2.0 preview

The market desk at `/` displays completed daily USD closes. The original dashboard is at `/demo`. The Research Lab at `/research` uses synthetic fixtures only. Execution is disabled throughout.

## Run

With Node 22.14+ or 24, run `npm ci`, `npm run test:research`, then `npm run dev`. For production validation run `npm run build` and `npm start`.

- Coinbase Exchange public candles power the six crypto pairs. No key is needed. Availability depends on network and region.
- For US stocks and SPY set `TWELVE_DATA_API_KEY` in the server environment (locally in .env.local, or in Vercel Preview settings and redeploy). Check your plan's display and redistribution rights before exposing data publicly. Restrict preview access to protect quota. No key is sent to the browser.
- `GET /api/market?symbol=BTC-USD` accepts the fixed universe in src/lib/market.ts. Successful snapshots use a 15-minute revalidation interval plus a 5-minute shared HTTP cache. Refresh requests the latest cached history. Stale labels appear after 2 days for crypto or 5 for stocks measured from midnight UTC of the final bar. No simulated fallback.
- Watchlists persist only in browser storage. Use + to add symbols and × to remove. Chart periods count bars. Hover or drag on the chart to inspect closes.
- Replay uses up to 180 bars including warm-up. It invests the full simulated balance when the prior close exceeds its trailing mean and otherwise holds cash. It applies a flat percentage per fill and marks drawdown at daily closes. No dividends, tax, interest, order book simulation or missing-day reconstruction. Check corporate actions separately. No holdout test or profitability claim.
- The synthetic Research Lab blocks the composite at downside risk ≥75 even when other inputs are perfect. Incomplete reports withhold the composite. No live score, AI integration or brokerage connection.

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
