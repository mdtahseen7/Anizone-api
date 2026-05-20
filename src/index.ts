// Bun Server Entry Point for AniZone API with HLS Proxy

import { aniZone } from './anizone';
import { cache } from './cache';
import type { ApiResponse } from './types';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Range',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges',
};

function jsonResponse<T>(data: T, status: number = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

function successResponse<T>(data: T, message?: string): Response {
  return jsonResponse<ApiResponse<T>>({ success: true, data, message });
}

function errorResponse(error: string, status: number = 500): Response {
  return jsonResponse<ApiResponse>({ success: false, error }, status);
}

async function proxyHLSStream(url: string, request: Request): Promise<Response> {
  try {
    const streamUrl = decodeURIComponent(url);
    const range = request.headers.get('Range');

    const headers: Record<string, string> = {
      'Referer': 'https://anizone.to',
      'Origin': 'https://anizone.to',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept': '*/*',
    };

    if (range) headers['Range'] = range;

    const streamResponse = await fetch(streamUrl, { headers });

    if (!streamResponse.ok) {
      return errorResponse(`Failed to fetch stream: ${streamResponse.status}`, streamResponse.status);
    }

    const contentType = streamResponse.headers.get('Content-Type') || 'application/octet-stream';
    const isM3U8 = contentType.includes('mpegurl') || contentType.includes('m3u8') || streamUrl.includes('.m3u8');

    if (isM3U8) {
      const playlistText = await streamResponse.text();
      const baseUrl = streamUrl.substring(0, streamUrl.lastIndexOf('/') + 1);

      // Resolve relative paths (../../) to clean absolute URLs
      const resolveUrl = (uri: string): string => {
        if (uri.includes('://')) return new URL(uri).href;
        return new URL(uri, baseUrl).href;
      };

      const rewrittenPlaylist = playlistText
        .split('\n')
        .map(line => {
          // Rewrite URI="..." attributes inside HLS tags (e.g. #EXT-X-MEDIA, #EXT-X-KEY)
          if (line.startsWith('#') && line.includes('URI="')) {
            return line.replace(/URI="([^"]+)"/g, (_match, uri) => {
              return `URI="/proxy?url=${encodeURIComponent(resolveUrl(uri))}"`;
            });
          }
          // Skip other comment/tag lines and empty lines
          if (line.startsWith('#') || !line.trim()) return line;
          // Rewrite segment/playlist URLs
          return `/proxy?url=${encodeURIComponent(resolveUrl(line.trim()))}`;
        })
        .join('\n');

      return new Response(rewrittenPlaylist, {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.apple.mpegurl',
          ...corsHeaders,
          'Cache-Control': 'public, max-age=300',
        },
      });
    }

    const responseHeaders: Record<string, string> = {
      'Content-Type': contentType,
      ...corsHeaders,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=3600',
    };

    const contentLength = streamResponse.headers.get('Content-Length');
    if (contentLength) responseHeaders['Content-Length'] = contentLength;

    const contentRange = streamResponse.headers.get('Content-Range');
    if (contentRange) responseHeaders['Content-Range'] = contentRange;

    return new Response(streamResponse.body, {
      status: streamResponse.status,
      headers: responseHeaders,
    });
  } catch (error: any) {
    console.error('Proxy error:', error);
    return errorResponse(error?.message || 'Proxy error', 500);
  }
}

async function handleRequest(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(request.url);
    const pathname = url.pathname;

    // Route: GET / - Welcome
    if (pathname === '/' && request.method === 'GET') {
      return successResponse({
        name: 'AniZone API',
        version: '1.0.0',
        description: 'AniZone API with HLS proxy (Bun runtime)',
        endpoints: {
          search: '/search?q={query}',
          info: '/info/{id}',
          episodes: '/episodes/{id}',
          sources: '/sources?id={id}&episodeId={base64EpisodeId}',
          proxy: '/proxy?url={encodedStreamUrl}',
        },
        example: {
          search: '/search?q=naruto',
          info: '/info/naruto-shippuden',
          episodes: '/episodes/naruto-shippuden',
        },
        features: [
          'HLS proxy with M3U8 rewriting',
          'Subtitle support (VTT)',
          'Chapter markers',
          'Video thumbnails',
          'Episode teasers',
          'Air date metadata',
        ],
      }, 'Welcome to AniZone API');
    }

    // Route: GET /search?q={query}
    if (pathname === '/search' && request.method === 'GET') {
      const query = url.searchParams.get('q');
      if (!query) return errorResponse('Query parameter "q" is required', 400);

      const cacheKey = `search:${query}`;
      const cached = cache.get(cacheKey);
      if (cached) return successResponse(cached, 'Results from cache');

      const results = await aniZone.search(query);
      cache.set(cacheKey, results);
      return successResponse(results, 'Search results');
    }

    // Route: GET /info/{id}
    if (pathname.startsWith('/info/') && request.method === 'GET') {
      const id = pathname.replace('/info/', '');
      if (!id) return errorResponse('Anime ID is required', 400);

      const cacheKey = `info:${id}`;
      const cached = cache.get(cacheKey);
      if (cached) return successResponse(cached, 'Info from cache');

      const info = await aniZone.getInfo(id);
      cache.set(cacheKey, info);
      return successResponse(info, 'Anime info with episodes');
    }

    // Route: GET /episodes/{id}
    if (pathname.startsWith('/episodes/') && request.method === 'GET') {
      const id = pathname.replace('/episodes/', '');
      if (!id) return errorResponse('Anime ID is required', 400);

      const cacheKey = `episodes:${id}`;
      const cached = cache.get(cacheKey);
      if (cached) return successResponse(cached, 'Episodes from cache');

      const episodes = await aniZone.getEpisodes(id);
      cache.set(cacheKey, episodes);
      return successResponse(episodes, 'Episodes list');
    }

    // Route: GET /sources?id={id}&episodeId={episodeId}
    if (pathname === '/sources' && request.method === 'GET') {
      const id = url.searchParams.get('id');
      const episodeId = url.searchParams.get('episodeId');
      if (!id || !episodeId) return errorResponse('Both "id" and "episodeId" parameters are required', 400);

      const cacheKey = `sources:${id}:${episodeId}`;
      const cached = cache.get(cacheKey);
      if (cached) {
        const cachedData = JSON.parse(JSON.stringify(cached));
        if (cachedData.sources?.[0]?.url) {
          cachedData.sources[0].proxyUrl = `/proxy?url=${encodeURIComponent(cachedData.sources[0].url)}`;
        }
        return successResponse(cachedData, 'Sources from cache (with proxy URL)');
      }

      const sources = await aniZone.getSources(id, episodeId);
      cache.set(cacheKey, sources, 120000);

      const responseData = JSON.parse(JSON.stringify(sources));
      if (responseData.sources?.[0]?.url) {
        responseData.sources[0].proxyUrl = `/proxy?url=${encodeURIComponent(responseData.sources[0].url)}`;
      }
      return successResponse(responseData, 'Streaming sources (use proxyUrl for playback)');
    }

    // Route: GET /proxy?url={encodedStreamUrl}
    if (pathname === '/proxy' && request.method === 'GET') {
      const streamUrl = url.searchParams.get('url');
      if (!streamUrl) return errorResponse('URL parameter is required', 400);
      return await proxyHLSStream(streamUrl, request);
    }

    return errorResponse(`Route not found: ${pathname}`, 404);
  } catch (error: any) {
    console.error('Error:', error);
    return errorResponse(error?.message || 'Internal server error', 500);
  }
}

export default handleRequest;