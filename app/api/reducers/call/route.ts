/**
 * API Route: Call a SpacetimeDB Reducer
 * Executes a reducer with the given parameters via HTTP API
 */

import { NextRequest, NextResponse } from 'next/server';

const SPACETIME_HTTP_API = process.env.NEXT_PUBLIC_SPACETIME_HTTP_API!;
const SPACETIME_MODULE = process.env.NEXT_PUBLIC_SPACETIME_MODULE!;
const SPACETIME_AUTH_TOKEN = process.env.SPACETIME_AUTH_TOKEN;

export async function POST(request: NextRequest) {
  try {
    const { reducer, params = [] } = await request.json();

    if (!reducer) {
      return NextResponse.json(
        { error: 'Reducer name is required' },
        { status: 400 }
      );
    }

    // Try to check reducer metadata for required permissions (if reducer_metadata table exists)
    let reducerRequiredRole: string | null = null;
    try {
      // Query reducer_metadata table directly via SpacetimeDB SQL endpoint
      const sqlUrl = `${SPACETIME_HTTP_API}/${SPACETIME_MODULE}/sql`;
      const sqlHeaders: Record<string, string> = {
        'Content-Type': 'text/plain',
      };
      if (SPACETIME_AUTH_TOKEN) {
        sqlHeaders['Authorization'] = `Bearer ${SPACETIME_AUTH_TOKEN}`;
      }
      
      const escapedReducer = reducer.replace(/'/g, "''");
      const metadataResponse = await fetch(sqlUrl, {
        method: 'POST',
        headers: sqlHeaders,
        body: `SELECT required_role FROM reducer_metadata WHERE reducer_name = '${escapedReducer}'`,
      });
      
      if (metadataResponse.ok) {
        const metadataData = await metadataResponse.json();
        // SpacetimeDB returns SATS-JSON format: array of arrays
        if (Array.isArray(metadataData) && metadataData.length > 0 && Array.isArray(metadataData[0]) && metadataData[0].length > 0) {
          reducerRequiredRole = metadataData[0][0] || null;
          console.log(`[Reducer Call API] Reducer ${reducer} requires role: ${reducerRequiredRole}`);
        }
      }
    } catch (e) {
      // reducer_metadata table might not exist, that's okay - this is optional
      console.log(`[Reducer Call API] Could not check reducer metadata (table may not exist): ${e instanceof Error ? e.message : String(e)}`);
    }

    // SpacetimeDB HTTP API endpoint for calling reducers
    // POST /database/{database}/call/{reducer_name}
    const url = `${SPACETIME_HTTP_API}/${SPACETIME_MODULE}/call/${reducer}`;

    // Build headers with optional auth token
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    
    // Add auth token if available (required for admin/owner operations)
    if (SPACETIME_AUTH_TOKEN) {
      headers['Authorization'] = `Bearer ${SPACETIME_AUTH_TOKEN}`;
      
      // Try to decode JWT to check expiration (just for debugging)
      try {
        const tokenParts = SPACETIME_AUTH_TOKEN.split('.');
        if (tokenParts.length === 3) {
          const payload = JSON.parse(Buffer.from(tokenParts[1], 'base64').toString());
          const exp = payload.exp;
          const now = Math.floor(Date.now() / 1000);
          const isExpired = exp && exp < now;
          console.log('[Reducer Call API] Auth token present, length:', SPACETIME_AUTH_TOKEN.length);
          console.log('[Reducer Call API] Token exp:', exp ? new Date(exp * 1000).toISOString() : 'no exp claim');
          console.log('[Reducer Call API] Token expired:', isExpired);
          if (isExpired) {
            console.warn('[Reducer Call API] ⚠️ Token appears to be EXPIRED!');
          }
        }
      } catch (e) {
        // Not a JWT or can't decode, that's okay
        console.log('[Reducer Call API] Auth token present, length:', SPACETIME_AUTH_TOKEN.length);
      }
    } else {
      console.warn('[Reducer Call API] No auth token found in environment');
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[Reducer Call API] Error response:', {
        status: response.status,
        statusText: response.statusText,
        reducer,
        errorText,
        hasAuthToken: !!SPACETIME_AUTH_TOKEN,
        authTokenLength: SPACETIME_AUTH_TOKEN?.length || 0,
        url,
        headersSent: Object.keys(headers),
      });
      
      // Check for authentication/authorization errors
      const isAuthError = errorText.includes('Admin') || 
          errorText.includes('admin') || 
          errorText.includes('Owner') || 
          errorText.includes('owner') ||
          errorText.includes('require') ||
          errorText.includes('authorized') ||
          errorText.includes('authenticate') ||
          errorText.includes('Not authenticated') ||
          errorText.includes('not authenticated');
      
      if (isAuthError) {
        if (!SPACETIME_AUTH_TOKEN) {
          return NextResponse.json(
            {
              error: 'Authentication required',
              details: 'This reducer requires authentication. Please set SPACETIME_AUTH_TOKEN environment variable with your SpacetimeDB auth token.',
              needsAuth: true,
            },
            { status: 401 }
          );
        }
        
        // Token is present but invalid/expired or doesn't have permissions
        // Status 530 is a custom SpacetimeDB error for authentication issues
        const is530Error = response.status === 530;
        
        // Decode token to show more info
        let tokenInfo = '';
        try {
          const tokenParts = SPACETIME_AUTH_TOKEN.split('.');
          if (tokenParts.length === 3) {
            const payload = JSON.parse(Buffer.from(tokenParts[1], 'base64').toString());
            tokenInfo = `Token subject: ${payload.sub || 'unknown'}, exp: ${payload.exp ? new Date(payload.exp * 1000).toISOString() : 'no exp'}`;
          }
        } catch (e) {
          // Ignore
        }
        
        const roleMessage = reducerRequiredRole 
          ? `This reducer requires role: ${reducerRequiredRole}. Your token may not have ${reducerRequiredRole} permissions.`
          : 'This reducer likely requires owner permissions.';
        
        return NextResponse.json(
          {
            error: 'Authentication failed',
            details: `Token is present and valid (not expired) but SpacetimeDB rejected it: ${errorText}. ${is530Error ? `Status 530 typically means the token doesn't have the required permissions. ${roleMessage}` : 'The token may not have the required permissions.'}`,
            needsAuth: true,
            tokenPresent: true,
            tokenValid: true,
            tokenExpired: false,
            databaseIdentity: SPACETIME_MODULE,
            reducerRequiredRole,
            tokenInfo,
            suggestion: reducerRequiredRole 
              ? `This reducer requires ${reducerRequiredRole} permissions. Verify your token has ${reducerRequiredRole} access for database: ${SPACETIME_MODULE}.`
              : 'This reducer requires database owner permissions. Verify your token is the owner token for database: ' + SPACETIME_MODULE + '. You may need to get a fresh owner token using `spacetime login` or verify you are the database owner.',
          },
          { status: 403 }
        );
      }
      
      return NextResponse.json(
        {
          error: `Failed to call reducer: ${response.statusText}`,
          details: errorText,
        },
        { status: response.status }
      );
    }

    // Parse response (may be empty for some reducers)
    let result;
    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/json')) {
      result = await response.json();
    } else {
      result = await response.text();
    }

    return NextResponse.json({
      success: true,
      result,
    });
  } catch (error) {
    console.error('[Reducer Call API] Error:', error);

    return NextResponse.json(
      {
        error: 'Failed to call reducer',
        message: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}




