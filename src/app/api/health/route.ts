import { NextResponse } from 'next/server';
export function GET() { return NextResponse.json({ status: 'ok', service: 'trading-os', milestone: 2, dataMode: 'daily', equitiesConfigured: Boolean(process.env.TWELVE_DATA_API_KEY), executionEnabled: false }); }
