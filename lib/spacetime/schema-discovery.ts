/**
 * Schema Discovery Service
 * Discovers tables, columns, types, constraints, and reducers from SpacetimeDB
 */

import { config } from '@/lib/config';
import { SpacetimeHttpClient } from './http-client';
import type { TableMetadata, ColumnMetadata } from '@/types/spacetime';
import type { SchemaCache, ReducerMetadata } from '@/types/schema';

export class SchemaDiscovery {
  private client: SpacetimeHttpClient;
  private cache: SchemaCache | null = null;

  constructor(client?: SpacetimeHttpClient) {
    this.client = client || new SpacetimeHttpClient();
  }

  /**
   * Get all tables with caching
   */
  async getAllTables(forceRefresh = false): Promise<TableMetadata[]> {
    // Check cache
    if (!forceRefresh && this.cache && this.isCacheValid()) {
      return this.cache.tables;
    }

    // Discover tables
    const tableNames = await this.client.getTables();
    const tables: TableMetadata[] = [];

    for (const tableName of tableNames) {
      try {
        const table = await this.discoverTable(tableName);
        tables.push(table);
      } catch (error) {
        console.error(`Failed to discover table ${tableName}:`, error);
      }
    }

    // Update cache
    this.cache = {
      tables,
      cached: true,
      cachedAt: new Date(),
      ttl: config.spacetime.cacheTtlMinutes * 60 * 1000,
    };

    return tables;
  }

  /**
   * Get single table metadata
   */
  async getTable(tableName: string, forceRefresh = false): Promise<TableMetadata> {
    // Check cache first
    if (!forceRefresh && this.cache) {
      const cachedTable = this.cache.tables.find((t) => t.name === tableName);
      if (cachedTable && this.isCacheValid()) {
        return cachedTable;
      }
    }

    return this.discoverTable(tableName);
  }

  /**
   * Discover table metadata
   */
  private async discoverTable(tableName: string): Promise<TableMetadata> {
    const [columns, rowCount] = await Promise.all([
      this.discoverColumns(tableName),
      this.client.getTableRowCount(tableName),
    ]);

    return {
      name: tableName,
      schema: 'public',
      columns,
      indexes: [],
      constraints: [],
      estimatedRows: rowCount,
    };
  }

  /**
   * Discover table columns
   */
  private async discoverColumns(tableName: string): Promise<ColumnMetadata[]> {
    const schemaInfo = await this.client.getTableSchema(tableName);

    return schemaInfo.map((col) => ({
      name: col.name,
      dataType: this.normalizeDataType(col.type),
      nullable: col.nullable,
      isPrimary: false, // Will be enhanced later
      isUnique: false,
    }));
  }

  /**
   * Normalize data types to common format
   */
  private normalizeDataType(type: string): string {
    const typeLower = type.toLowerCase();

    // Map SpacetimeDB types to standard SQL types
    const typeMap: Record<string, string> = {
      i8: 'SMALLINT',
      i16: 'SMALLINT',
      i32: 'INTEGER',
      i64: 'BIGINT',
      i128: 'NUMERIC',
      u8: 'SMALLINT',
      u16: 'INTEGER',
      u32: 'BIGINT',
      u64: 'NUMERIC',
      u128: 'NUMERIC',
      f32: 'REAL',
      f64: 'DOUBLE PRECISION',
      bool: 'BOOLEAN',
      string: 'TEXT',
      identity: 'BIGINT',
      address: 'TEXT',
    };

    return typeMap[typeLower] || type.toUpperCase();
  }

  /**
   * Check if cache is still valid
   */
  private isCacheValid(): boolean {
    if (!this.cache) return false;

    const now = new Date().getTime();
    const cacheAge = now - this.cache.cachedAt.getTime();

    return cacheAge < this.cache.ttl;
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache = null;
  }

  /**
   * Get all reducers with caching
   */
  async getAllReducers(forceRefresh = false): Promise<ReducerMetadata[]> {
    // Check cache
    if (!forceRefresh && this.cache?.reducers && this.isCacheValid()) {
      return this.cache.reducers;
    }

    // Discover reducers
    const schema = await this.client.getDatabaseSchema();
    const reducers = this.parseReducers(schema.reducers || []);

    // Update cache
    if (!this.cache) {
      this.cache = {
        tables: [],
        reducers,
        cached: true,
        cachedAt: new Date(),
        ttl: config.spacetime.cacheTtlMinutes * 60 * 1000,
      };
    } else {
      this.cache.reducers = reducers;
      this.cache.cachedAt = new Date();
    }

    return reducers;
  }

  /**
   * Get single reducer metadata
   */
  async getReducer(reducerName: string, forceRefresh = false): Promise<ReducerMetadata | null> {
    // Check cache first
    if (!forceRefresh && this.cache?.reducers) {
      const cachedReducer = this.cache.reducers.find((r) => r.name === reducerName);
      if (cachedReducer && this.isCacheValid()) {
        return cachedReducer;
      }
    }

    const reducers = await this.getAllReducers(forceRefresh);
    return reducers.find((r) => r.name === reducerName) || null;
  }

  /**
   * Get full schema (tables + reducers) with caching
   */
  async getFullSchema(forceRefresh = false): Promise<{
    tables: TableMetadata[];
    reducers: ReducerMetadata[];
  }> {
    // Check cache
    if (!forceRefresh && this.cache && this.isCacheValid() && this.cache.reducers) {
      return {
        tables: this.cache.tables,
        reducers: this.cache.reducers,
      };
    }

    // Discover both tables and reducers
    const [tables, reducers] = await Promise.all([
      this.getAllTables(forceRefresh),
      this.getAllReducers(forceRefresh),
    ]);

    // Update cache
    this.cache = {
      tables,
      reducers,
      cached: true,
      cachedAt: new Date(),
      ttl: config.spacetime.cacheTtlMinutes * 60 * 1000,
    };

    return { tables, reducers };
  }

  /**
   * Parse reducers from raw schema format
   */
  private parseReducers(rawReducers: Array<{
    name: string;
    params: {
      elements: Array<{
        name: { some: string } | { none: [] };
        algebraic_type: any;
      }>;
    };
    lifecycle: { some: any } | { none: [] };
  }>): ReducerMetadata[] {
    return rawReducers.map((reducer) => {
      const params = reducer.params.elements.map((param) => ({
        name: param.name && 'some' in param.name ? param.name.some : null,
        type: this.parseAlgebraicType(param.algebraic_type),
      }));

      const isLifecycle = reducer.lifecycle && 'some' in reducer.lifecycle;
      const lifecycleType = isLifecycle && 'some' in reducer.lifecycle
        ? Object.keys(reducer.lifecycle.some || {})[0]
        : undefined;

      return {
        name: reducer.name,
        params,
        isLifecycle,
        lifecycleType,
      };
    });
  }

  /**
   * Parse algebraic type to human-readable string
   */
  private parseAlgebraicType(algebraicType: any): string {
    if (!algebraicType) return 'unknown';

    // Handle simple types
    if (algebraicType.U8 !== undefined) return 'u8';
    if (algebraicType.U16 !== undefined) return 'u16';
    if (algebraicType.U32 !== undefined) return 'u32';
    if (algebraicType.U64 !== undefined) return 'u64';
    if (algebraicType.U128 !== undefined) return 'u128';
    if (algebraicType.I8 !== undefined) return 'i8';
    if (algebraicType.I16 !== undefined) return 'i16';
    if (algebraicType.I32 !== undefined) return 'i32';
    if (algebraicType.I64 !== undefined) return 'i64';
    if (algebraicType.I128 !== undefined) return 'i128';
    if (algebraicType.Bool !== undefined) return 'bool';
    if (algebraicType.F32 !== undefined) return 'f32';
    if (algebraicType.F64 !== undefined) return 'f64';
    if (algebraicType.String !== undefined) return 'string';
    
    // Handle complex types
    if (algebraicType.Ref !== undefined) return `type_${algebraicType.Ref}`;
    if (algebraicType.Array !== undefined) return 'array';
    if (algebraicType.Map !== undefined) return 'map';
    if (algebraicType.Product !== undefined) return 'struct';
    if (algebraicType.Sum !== undefined) return 'enum';

    return 'unknown';
  }

  /**
   * Get cache status
   */
  getCacheStatus(): { cached: boolean; age?: number; ttl?: number } {
    if (!this.cache) {
      return { cached: false };
    }

    const age = new Date().getTime() - this.cache.cachedAt.getTime();
    return {
      cached: this.isCacheValid(),
      age,
      ttl: this.cache.ttl,
    };
  }
}

// Export singleton instance
export const schemaDiscovery = new SchemaDiscovery();





