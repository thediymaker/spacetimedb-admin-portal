/**
 * React Query hook for fetching SpacetimeDB reducers
 */

'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

interface ReducerParam {
  name: string | null;
  type: string;
}

export interface Reducer {
  name: string;
  params: ReducerParam[];
  isLifecycle: boolean;
  lifecycleType?: string;
}

export interface ReducersData {
  reducers: Reducer[];
  cached: boolean;
}

export interface CallReducerParams {
  reducer: string;
  params?: unknown[];
}

/**
 * Fetch reducers via API route
 */
async function fetchReducers(): Promise<ReducersData> {
  const response = await fetch('/api/reducers');

  if (!response.ok) {
    throw new Error(`Failed to fetch reducers: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Call a reducer via API route
 */
async function callReducerApi(args: CallReducerParams): Promise<unknown> {
  const response = await fetch('/api/reducers/call', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(errorData.error || `Failed to call reducer: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Hook to fetch reducers using React Query
 */
export function useReducers() {
  return useQuery({
    queryKey: ['reducers'],
    queryFn: fetchReducers,
    staleTime: 1000 * 60 * 5, // 5 minutes
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook to call a reducer (mutation)
 */
export function useCallReducer() {
  return useMutation({
    mutationFn: callReducerApi,
  });
}

/**
 * Hook to manually refresh reducers
 */
export function useRefreshReducers() {
  const queryClient = useQueryClient();

  return async () => {
    await queryClient.invalidateQueries({ queryKey: ['reducers'] });
    return queryClient.refetchQueries({ queryKey: ['reducers'] });
  };
}





