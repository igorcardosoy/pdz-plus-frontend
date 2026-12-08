import { logtoConfig } from '@/app/logto';
import { getLogtoContext } from '@logto/next/server-actions';
import { NextRequest, NextResponse } from 'next/server';

const TMDB_SEARCH_URL = 'https://api.themoviedb.org/3/search/multi';
const ignoredWords = new Set(['a', 'as', 'da', 'das', 'de', 'do', 'dos', 'e', 'o', 'os', 'para', 'the']);

interface TmdbResult {
  media_type?: string;
  title?: string;
  original_title?: string;
  name?: string;
  original_name?: string;
  poster_path?: string | null;
  release_date?: string;
  first_air_date?: string;
}

interface TmdbSearchResponse {
  results: TmdbResult[];
}

interface PosterSearchItem {
  key: string;
  title: string;
}

class TmdbApiError extends Error {
  constructor(readonly status: number) {
    super(`TMDB search failed with status ${status}`);
  }
}

function isPosterSearchItem(value: unknown): value is PosterSearchItem {
  return (
    typeof value === 'object' &&
    value !== null &&
    'key' in value &&
    typeof value.key === 'string' &&
    'title' in value &&
    typeof value.title === 'string'
  );
}

function normalizeTitle(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function getTitleTokens(value: string): Set<string> {
  return new Set(
    normalizeTitle(value)
      .split(' ')
      .filter(token => token && !ignoredWords.has(token) && !/^(?:19|20)\d{2}$/.test(token))
  );
}

function getTitleSimilarity(query: string, result: TmdbResult): number {
  const requestedYear = query.match(/\b(?:19|20)\d{2}\b/)?.[0];
  const queryTitle = normalizeTitle(
    query
      .replace(/\b(?:19|20)\d{2}\b/g, ' ')
      .replace(/\b(?:s\d{1,2}e\d{1,3}|s\d{1,2}|t\d{1,2})\b/gi, ' ')
  );
  const queryTokens = getTitleTokens(queryTitle);
  if (!queryTitle || queryTokens.size === 0) return 0;

  const resultTitles = [
    result.title,
    result.original_title,
    result.name,
    result.original_name,
  ].filter((title): title is string => Boolean(title));

  const titleScore = resultTitles.reduce((bestScore, title) => {
    const normalizedResultTitle = normalizeTitle(title);
    if (!normalizedResultTitle) return bestScore;
    if (normalizedResultTitle === queryTitle) return 1;

    const resultTokens = getTitleTokens(title);
    if (resultTokens.size === 0) return bestScore;

    const sharedTokens = Array.from(queryTokens).filter(token => resultTokens.has(token)).length;
    const diceScore = (2 * sharedTokens) / (queryTokens.size + resultTokens.size);
    return Math.max(bestScore, diceScore);
  }, 0);

  if (!requestedYear) return titleScore;

  const resultYear = (result.release_date || result.first_air_date)?.slice(0, 4);
  if (!resultYear) return titleScore;
  return Math.max(0, titleScore + (requestedYear === resultYear ? 0.2 : -0.35));
}

async function findPosterPath(title: string, accessToken: string): Promise<string | null> {
  const searchQuery = title
    .replace(/\b(?:19|20)\d{2}\b/g, ' ')
    .replace(/\b(?:s\d{1,2}e\d{1,3}|s\d{1,2}|t\d{1,2})\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!searchQuery) return null;

  const url = new URL(TMDB_SEARCH_URL);
  url.searchParams.set('query', searchQuery);
  url.searchParams.set('language', 'pt-BR');
  url.searchParams.set('include_adult', 'false');

  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    next: { revalidate: 86400 },
  });
  if (!response.ok) {
    throw new TmdbApiError(response.status);
  }

  const data = (await response.json()) as TmdbSearchResponse;
  if (!data || !Array.isArray(data.results)) {
    throw new Error('TMDB returned an invalid search response');
  }

  const bestResult = data.results
    .filter(result => (result.media_type === 'movie' || result.media_type === 'tv') && result.poster_path)
    .map(result => ({ result, score: getTitleSimilarity(title, result) }))
    .sort((first, second) => second.score - first.score)[0];

  return bestResult && bestResult.score >= 0.45 ? bestResult.result.poster_path || null : null;
}

export async function POST(request: NextRequest) {
  const { isAuthenticated, claims } = await getLogtoContext(logtoConfig);
  if (!isAuthenticated || !claims) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'A valid JSON request is required' }, { status: 400 });
  }

  if (
    typeof body !== 'object' ||
    body === null ||
    !('items' in body) ||
    !Array.isArray(body.items) ||
    body.items.length === 0 ||
    body.items.length > 12 ||
    !body.items.every(isPosterSearchItem)
  ) {
    return NextResponse.json({ error: 'Between 1 and 12 title items are required' }, { status: 400 });
  }

  const items = body.items;
  if (items.some(item => !item.key.trim() || item.key.length > 200 || !item.title.trim() || item.title.length > 200)) {
    return NextResponse.json({ error: 'Each item must contain a valid key and title' }, { status: 400 });
  }

  const accessToken = process.env.TMDB_ACCESS_TOKEN?.trim();
  if (!accessToken) {
    console.error('[tmdb] TMDB_ACCESS_TOKEN is not configured');
    return NextResponse.json({ error: 'TMDB is not configured' }, { status: 503 });
  }

  try {
    const posterEntries: Array<readonly [string, string | null]> = new Array(items.length);
    let nextIndex = 0;
    let failure: Error | undefined;
    const workers = Array.from({ length: Math.min(4, items.length) }, async () => {
      while (!failure) {
        const index = nextIndex++;
        if (index >= items.length) return;

        const item = items[index];
        try {
          posterEntries[index] = [item.key, await findPosterPath(item.title, accessToken)];
        } catch (error) {
          failure = error instanceof Error ? error : new Error(String(error));
        }
      }
    });

    await Promise.all(workers);
    if (failure instanceof TmdbApiError) {
      const isAuthError = failure.status === 401 || failure.status === 403;
      const isRateLimit = failure.status === 429;
      console.error('[tmdb] Search failed with upstream status %d', failure.status);
      return NextResponse.json(
        {
          error: isAuthError
            ? 'TMDB rejected TMDB_ACCESS_TOKEN. Verify that it is the API Read Access Token.'
            : isRateLimit
              ? 'TMDB rate limit reached. Try again shortly.'
              : 'TMDB search failed.',
          upstreamStatus: failure.status,
        },
        { status: isRateLimit ? 503 : 502 }
      );
    }
    if (failure) throw failure;

    return NextResponse.json({ posters: Object.fromEntries(posterEntries) });
  } catch (error) {
    console.error('[tmdb] Failed to search posters for the current page', error);
    return NextResponse.json({ error: 'TMDB poster lookup failed' }, { status: 502 });
  }
}
