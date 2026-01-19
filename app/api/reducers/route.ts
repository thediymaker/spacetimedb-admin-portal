/**
 * API Route: Get SpacetimeDB Reducers
 * Fetches the database schema and returns reducer information
 * 
 * @deprecated Use /api/schema/reducers instead for consistency
 * This route is kept for backward compatibility
 */

import { NextResponse } from 'next/server';
import { schemaDiscovery } from '@/lib/spacetime/schema-discovery';

// Disable static optimization for this route
export const dynamic = 'force-dynamic';

/**
 * GET /api/reducers
 * Returns list of all reducers in the database
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const forceRefresh = searchParams.get('refresh') === 'true';

    const reducers = await schemaDiscovery.getAllReducers(forceRefresh);
    const cacheStatus = schemaDiscovery.getCacheStatus();

    return NextResponse.json({
      reducers,
      cached: cacheStatus.cached,
    });
  } catch (error) {
    console.error('[Reducers API] Error:', error);

    return NextResponse.json(
      {
        error: 'Failed to fetch reducers',
        message: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

