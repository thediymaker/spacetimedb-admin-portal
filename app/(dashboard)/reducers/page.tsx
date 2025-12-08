/**
 * Reducers List Page
 * Displays all reducers in a searchable, filterable list
 */

'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useReducers } from '@/hooks/use-reducers';
import { useReducerMetadata } from '@/hooks/use-reducer-metadata';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  RefreshCw,
  Zap,
  Search,
  Filter,
  Loader2,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default function ReducersPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  
  const { data: reducersData, isLoading, error, refetch } = useReducers();
  const { data: reducerMetadata } = useReducerMetadata();

  const reducers = reducersData?.reducers || [];

  // Build metadata map
  const metaByName = useMemo(() => {
    const map = new Map<string, {
      category: string | null;
      subcategory: string | null;
      description: string | null;
      is_deprecated: boolean | null;
    }>();
    (reducerMetadata?.rows || []).forEach((row) => {
      map.set(row.reducer_name, {
        category: row.category ?? null,
        subcategory: row.subcategory ?? null,
        description: row.description ?? null,
        is_deprecated: row.is_deprecated ?? null,
      });
    });
    return map;
  }, [reducerMetadata]);

  // Get unique categories
  const categories = useMemo(() => {
    const cats = new Set<string>();
    reducers.forEach(r => {
      const meta = metaByName.get(r.name);
      if (meta?.category) {
        cats.add(meta.category);
      }
    });
    return Array.from(cats).sort();
  }, [reducers, metaByName]);

  // Filter reducers
  const filteredReducers = useMemo(() => {
    return reducers.filter(reducer => {
      // Search filter
      if (searchQuery) {
        const searchLower = searchQuery.toLowerCase();
        if (!reducer.name.toLowerCase().includes(searchLower)) {
          return false;
        }
      }

      // Category filter
      if (filterCategory !== 'all') {
        const meta = metaByName.get(reducer.name);
        const category = (meta?.category || 'other').toLowerCase();
        if (category !== filterCategory.toLowerCase()) {
          return false;
        }
      }

      return true;
    });
  }, [reducers, searchQuery, filterCategory, metaByName]);

  if (isLoading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading reducers...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Alert variant="destructive" className="max-w-md">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Failed to load reducers.
            <br />
            <span className="text-xs">{error instanceof Error ? error.message : String(error)}</span>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Zap className="h-8 w-8 text-primary" />
            Reducers
          </h1>
          <p className="text-muted-foreground">
            View and execute database reducers
          </p>
        </div>
        <Button onClick={() => refetch()} variant="outline">
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search reducers..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            
            {categories.length > 0 && (
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-muted-foreground" />
                <Select value={filterCategory} onValueChange={setFilterCategory}>
                  <SelectTrigger className="w-[150px]">
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map(cat => (
                      <SelectItem key={cat} value={cat} className="capitalize">{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            
            <div className="text-sm text-muted-foreground">
              {filteredReducers.length} of {reducers.length} reducers
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Reducers Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[300px]">Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Parameters</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredReducers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                    {reducers.length === 0 ? 'No reducers found' : 'No reducers match your filters'}
                  </TableCell>
                </TableRow>
              ) : (
                filteredReducers.map(reducer => {
                  const meta = metaByName.get(reducer.name);
                  const paramCount = reducer.params?.length || 0;
                  
                  return (
                    <TableRow key={reducer.name} className="group">
                      <TableCell>
                        <Link 
                          href={`/reducers/${reducer.name}`}
                          className="font-medium hover:text-primary transition-colors"
                        >
                          {reducer.name}
                        </Link>
                        {meta?.is_deprecated && (
                          <Badge variant="secondary" className="ml-2 text-xs">deprecated</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {meta?.category ? (
                          <Badge variant="outline" className="capitalize">{meta.category}</Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">
                          {paramCount} {paramCount === 1 ? 'param' : 'params'}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Link href={`/reducers/${reducer.name}`}>
                          <Button variant="ghost" size="icon" className="opacity-0 group-hover:opacity-100 transition-opacity">
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
