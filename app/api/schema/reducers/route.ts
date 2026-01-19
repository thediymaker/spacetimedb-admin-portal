/**
 * API Route: Get all reducers
 * GET /api/schema/reducers
 */

import { NextResponse } from 'next/server';
import { schemaDiscovery } from '@/lib/spacetime/schema-discovery';
import type { SchemaReducersResponse } from '@/types/schema';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const forceRefresh = searchParams.get('refresh') === 'true';

    const reducers = await schemaDiscovery.getAllReducers(forceRefresh);
    const cacheStatus = schemaDiscovery.getCacheStatus();

    const response: SchemaReducersResponse = {
      reducers,
      cached: cacheStatus.cached,
      ttl: cacheStatus.ttl || 0,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Failed to get reducers:', error);

    return NextResponse.json(
      {
        error: 'Failed to retrieve reducers',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    // Force refresh cache
    schemaDiscovery.clearCache();
    const reducers = await schemaDiscovery.getAllReducers(true);
    const cacheStatus = schemaDiscovery.getCacheStatus();

    return NextResponse.json({
      reducers,
      cached: cacheStatus.cached,
      ttl: cacheStatus.ttl || 0,
      message: 'Reducers cache refreshed',
    });
  } catch (error) {
    console.error('Failed to refresh reducers:', error);

    return NextResponse.json(
      {
        error: 'Failed to refresh reducers',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
