/**
 * Proxy genérico para requisições autenticadas para Spring Boot
 * 
 * Uso:
 * GET /api/proxy/movies → GET http://localhost:8080/movies (com auth)
 * POST /api/proxy/history → POST http://localhost:8080/history (com auth)
 */

import { logtoConfig } from '@/app/logto';
import { getAccessToken, getLogtoContext } from '@logto/next/server-actions';
import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.NEXT_PUBLIC_PDZ_API_URL || 'http://localhost:8080';

export async function GET(request: NextRequest) {
  return proxyRequest(request, 'GET');
}

export async function POST(request: NextRequest) {
  return proxyRequest(request, 'POST');
}

export async function PUT(request: NextRequest) {
  return proxyRequest(request, 'PUT');
}

export async function DELETE(request: NextRequest) {
  return proxyRequest(request, 'DELETE');
}

async function proxyRequest(request: NextRequest, method: string) {
  try {
    const { isAuthenticated, claims } = await getLogtoContext(logtoConfig);

    if (!isAuthenticated || !claims) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    const resourceIndicator = process.env.LOGTO_API_INDICATOR?.trim();
    if (!resourceIndicator) {
      console.error('[proxy] LOGTO_API_INDICATOR is not configured');
      return NextResponse.json(
        { error: 'API resource is not configured' },
        { status: 500 }
      );
    }

    let accessToken: string;
    try {
      accessToken = await getAccessToken(logtoConfig, resourceIndicator);
    } catch (error) {
      console.warn('Failed to get access token with resource indicator:', error);
      const detail =
        error instanceof Error
          ? `${error.name}: ${error.message}${error.cause ? ` (${String(error.cause)})` : ''}`
          : String(error);
      return NextResponse.json(
        {
          error: 'Unable to obtain an API access token',
          help: 'Sign out and sign in again in this browser. If the problem persists, check the Logto API resource and refresh-token configuration.',
          ...(process.env.NODE_ENV !== 'production' ? { detail } : {}),
        },
        { status: 401 }
      );
    }

    const url = new URL(request.url);
    const pathArray = url.pathname.split('/');
    const apiPath = '/' + pathArray.slice(3).join('/');

    const backendUrl = `${BACKEND_URL}${apiPath}${url.search}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`, // JWT para autenticação no backend
      'X-User-Id': claims.sub || '', // Passa ID do usuário
      'X-User-Name': (claims.name || claims.username || '') as string,
    };

    let body: string | undefined = undefined;
    if (['POST', 'PUT'].includes(method)) {
      body = await request.text();
    }

    console.info('[proxy] backendUrl=%s tokenSource=access_token', backendUrl);

    const response = await fetch(backendUrl, {
      method,
      headers,
      body,
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data = isJson ? await response.json() : await response.text();

    if (!response.ok) {
      return NextResponse.json(
        {
          error: 'Backend request failed',
          status: response.status,
          backendUrl,
          backendResponse: data,
        },
        { status: response.status }
      );
    }

    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('Proxy error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
