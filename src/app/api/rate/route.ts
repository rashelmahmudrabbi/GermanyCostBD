import { NextResponse } from 'next/server';

// Fallback used only when the upstream rate cannot be fetched. It is
// labelled as cached (with its as-of date) so the UI never presents a
// stale value as a live rate. Keep in sync with currency.defaultRate
// and currency.rateAsOf in src/data/costs.json.
const FALLBACK_RATE = 134.48;
const FALLBACK_AS_OF = Date.parse('2026-12-16T00:00:00Z');

let cachedRate = FALLBACK_RATE;
let cachedAt = FALLBACK_AS_OF;
let cachedSource = 'fallback-cache';

export async function GET() {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/EUR', {
      next: { revalidate: 3600 },
      headers: {
        'User-Agent': 'GermanyCostBD/1.0',
      },
    });

    if (!res.ok) {
      throw new Error(`Upstream API failed with status ${res.status}`);
    }

    const data = await res.json();
    const bdtRate = data?.rates?.BDT;

    if (typeof bdtRate !== 'number' || !Number.isFinite(bdtRate) || bdtRate <= 0) {
      throw new Error('BDT rate missing from response');
    }

    cachedRate = Number(bdtRate.toFixed(2));
    cachedSource = 'open.er-api.com';
    // Prefer the upstream update time so "updated x ago" is truthful.
    cachedAt =
      typeof data?.time_last_update_unix === 'number'
        ? data.time_last_update_unix * 1000
        : Date.now();

    return NextResponse.json({
      success: true,
      rate: cachedRate,
      source: cachedSource,
      timestamp: cachedAt,
      cached: false,
    });
  } catch (error: any) {
    console.error('Failed to fetch live EUR rate, serving cached/fallback:', error?.message);

    return NextResponse.json({
      success: false,
      rate: cachedRate,
      source: cachedSource,
      timestamp: cachedAt,
      cached: true,
      warning: 'Live exchange rate temporarily unavailable; using last verified rate.',
    });
  }
}
