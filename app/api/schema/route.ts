/**
 * API Route: Get full SpacetimeDB schema (tables + reducers)
 * GET /api/schema
 */

import { NextResponse } from 'next/server';
import { schemaDiscovery } from '@/lib/spacetime/schema-discovery';
import type { FullSchemaResponse } from '@/types/schema';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const forceRefresh = searchParams.get('refresh') === 'true';

    const { tables, reducers } = await schemaDiscovery.getFullSchema(forceRefresh);
    const cacheStatus = schemaDiscovery.getCacheStatus();

    const response: FullSchemaResponse = {
      tables,
      reducers,
      cached: cacheStatus.cached,
      ttl: cacheStatus.ttl || 0,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Failed to get full schema:', error);

    return NextResponse.json(
      {
        error: 'Failed to retrieve schema',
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
    const { tables, reducers } = await schemaDiscovery.getFullSchema(true);
    const cacheStatus = schemaDiscovery.getCacheStatus();

    return NextResponse.json({
      tables,
      reducers,
      cached: cacheStatus.cached,
      ttl: cacheStatus.ttl || 0,
      message: 'Schema cache refreshed',
    });
  } catch (error) {
    console.error('Failed to refresh schema:', error);

    return NextResponse.json(
      {
        error: 'Failed to refresh schema',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
