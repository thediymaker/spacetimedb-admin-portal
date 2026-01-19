/**
 * Schema-related type definitions
 */

import type { TableMetadata } from './spacetime';

export interface ReducerParam {
  name: string | null;
  type: string;
}

export interface ReducerMetadata {
  name: string;
  params: ReducerParam[];
  isLifecycle: boolean;
  lifecycleType?: string;
}

export interface SchemaCache {
  tables: TableMetadata[];
  reducers?: ReducerMetadata[];
  cached: boolean;
  cachedAt: Date;
  ttl: number;
}

export interface TableSchemaResponse {
  table: TableMetadata;
  zodSchema?: string;
}

export interface SchemaTablesResponse {
  tables: TableMetadata[];
  cached: boolean;
  ttl: number;
}

export interface SchemaReducersResponse {
  reducers: ReducerMetadata[];
  cached: boolean;
  ttl: number;
}

export interface FullSchemaResponse {
  tables: TableMetadata[];
  reducers: ReducerMetadata[];
  cached: boolean;
  ttl: number;
}





