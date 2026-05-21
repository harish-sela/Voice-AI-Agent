export interface Env {
  FRONTEND_ORIGIN: string
  BACKEND_API_ORIGIN: string
  AI_API_ORIGIN: string
  ALLOWED_ORIGINS?: string
  RATE_LIMIT_REQUESTS?: string
  RATE_LIMIT_WINDOW_SECONDS?: string
  CACHE_TTL_SECONDS?: string
}

interface CFExecutionContext {
  waitUntil(promise: Promise<unknown>): void
}

interface RateLimitBucket {
  count: number
  resetAt: number
}

const rateLimitBuckets = new Map<string, RateLimitBucket>()

const DEFAULT_RATE_LIMIT_REQUESTS = 120
const DEFAULT_RATE_LIMIT_WINDOW_SECONDS = 60
const DEFAULT_CACHE_TTL_SECONDS = 60

export default {
  async fetch(request: Request, env: Env, ctx: CFExecutionContext): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return withSecurityHeaders(new Response(null, { status: 204 }), request, env)
    }

    const rateLimit = checkRateLimit(request, env)
    if (!rateLimit.allowed) {
      return withSecurityHeaders(
        jsonResponse(
          {
            error: {
              code: 'rate_limited',
              message: 'Too many requests. Please retry later.',
            },
          },
          429,
          {
            'Retry-After': String(rateLimit.retryAfterSeconds),
            'X-RateLimit-Limit': String(rateLimit.limit),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': String(rateLimit.resetAt),
          },
        ),
        request,
        env,
      )
    }

    try {
      const response = await routeRequest(request, env, ctx)
      response.headers.set('X-RateLimit-Limit', String(rateLimit.limit))
      response.headers.set('X-RateLimit-Remaining', String(rateLimit.remaining))
      response.headers.set('X-RateLimit-Reset', String(rateLimit.resetAt))
      return withSecurityHeaders(response, request, env)
    } catch (error) {
      return withSecurityHeaders(
        jsonResponse(
          {
            error: {
              code: 'gateway_error',
              message: error instanceof Error ? error.message : 'Gateway request failed',
            },
          },
          502,
        ),
        request,
        env,
      )
    }
  },
}

async function routeRequest(request: Request, env: Env, ctx: CFExecutionContext): Promise<Response> {
  const url = new URL(request.url)

  if (url.pathname === '/health') {
    return jsonResponse({ status: 'ok', service: 'voice-ai-api-gateway' })
  }

  if (url.pathname.startsWith('/api/ai/')) {
    return proxyRequest(request, env.AI_API_ORIGIN, stripPrefix(url, '/api/ai'), env, ctx, {
      cacheable: isCacheableApiRequest(request, url),
    })
  }

  if (url.pathname.startsWith('/api/backend/')) {
    return proxyRequest(request, env.BACKEND_API_ORIGIN, stripPrefix(url, '/api/backend'), env, ctx, {
      cacheable: isCacheableApiRequest(request, url),
    })
  }

  if (url.pathname.startsWith('/api/')) {
    return proxyRequest(request, env.BACKEND_API_ORIGIN, url.pathname + url.search, env, ctx, {
      cacheable: isCacheableApiRequest(request, url),
    })
  }

  if (url.pathname.startsWith('/static/')) {
    return proxyRequest(request, env.AI_API_ORIGIN, url.pathname + url.search, env, ctx, {
      cacheable: request.method === 'GET',
    })
  }

  return proxyRequest(request, env.FRONTEND_ORIGIN, url.pathname + url.search, env, ctx, {
    cacheable: request.method === 'GET' && isFrontendAsset(url.pathname),
  })
}

async function proxyRequest(
  request: Request,
  origin: string,
  targetPath: string,
  env: Env,
  ctx: CFExecutionContext,
  options: { cacheable: boolean },
): Promise<Response> {
  const targetUrl = new URL(targetPath, normalizeOrigin(origin))
  const cache = (caches as CacheStorage & { default: Cache }).default
  const cacheKey = new Request(targetUrl.toString(), request)

  if (options.cacheable) {
    const cached = await cache.match(cacheKey)
    if (cached) {
      const response = new Response(cached.body, cached)
      response.headers.set('X-Cache', 'HIT')
      return response
    }
  }

  const proxyHeaders = buildProxyHeaders(request, env)
  const proxyRequestInit: RequestInit = {
    method: request.method,
    headers: proxyHeaders,
    body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
    redirect: 'manual',
  }

  const upstreamResponse = await fetch(targetUrl.toString(), proxyRequestInit)
  const response = new Response(upstreamResponse.body, upstreamResponse)
  response.headers.set('X-Cache', 'MISS')
  response.headers.set('X-Gateway-Upstream', targetUrl.origin)

  if (options.cacheable && upstreamResponse.ok) {
    const ttl = readNumber(env.CACHE_TTL_SECONDS, DEFAULT_CACHE_TTL_SECONDS)
    response.headers.set('Cache-Control', `public, max-age=${ttl}, s-maxage=${ttl}`)
    ctx.waitUntil(cache.put(cacheKey, response.clone()))
  }

  return response
}

function buildProxyHeaders(request: Request, env: Env): Headers {
  const headers = new Headers(request.headers)
  headers.set('X-Forwarded-Host', new URL(request.url).host)
  headers.set('X-Forwarded-Proto', new URL(request.url).protocol.replace(':', ''))
  headers.set('X-Gateway', 'cloudflare-worker')

  const origin = request.headers.get('Origin')
  if (origin && isAllowedOrigin(origin, env)) {
    headers.set('Origin', origin)
  }

  headers.delete('cf-connecting-ip')
  headers.delete('cf-ipcountry')
  return headers
}

function withSecurityHeaders(response: Response, request: Request, env: Env): Response {
  const next = new Response(response.body, response)
  const origin = request.headers.get('Origin')

  next.headers.set('X-Content-Type-Options', 'nosniff')
  next.headers.set('X-Frame-Options', 'DENY')
  next.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  next.headers.set('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()')
  next.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload')
  next.headers.set(
    'Content-Security-Policy',
    "default-src 'self'; connect-src 'self' https: wss:; media-src 'self' data: blob: https:; img-src 'self' data: https:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'",
  )

  if (origin && isAllowedOrigin(origin, env)) {
    next.headers.set('Access-Control-Allow-Origin', origin)
    next.headers.set('Vary', appendVary(next.headers.get('Vary'), 'Origin'))
  }

  next.headers.set('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS')
  next.headers.set('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Request-Id')
  next.headers.set('Access-Control-Max-Age', '86400')
  return next
}

function checkRateLimit(request: Request, env: Env) {
  const limit = readNumber(env.RATE_LIMIT_REQUESTS, DEFAULT_RATE_LIMIT_REQUESTS)
  const windowSeconds = readNumber(env.RATE_LIMIT_WINDOW_SECONDS, DEFAULT_RATE_LIMIT_WINDOW_SECONDS)
  const now = Date.now()
  const resetAt = now + windowSeconds * 1000
  const key = rateLimitKey(request)
  const bucket = rateLimitBuckets.get(key)

  if (!bucket || bucket.resetAt <= now) {
    rateLimitBuckets.set(key, { count: 1, resetAt })
    return {
      allowed: true,
      limit,
      remaining: limit - 1,
      resetAt: Math.ceil(resetAt / 1000),
      retryAfterSeconds: 0,
    }
  }

  bucket.count += 1

  if (bucket.count > limit) {
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAt: Math.ceil(bucket.resetAt / 1000),
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    }
  }

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - bucket.count),
    resetAt: Math.ceil(bucket.resetAt / 1000),
    retryAfterSeconds: 0,
  }
}

function rateLimitKey(request: Request): string {
  const ip =
    request.headers.get('CF-Connecting-IP') ??
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ??
    'unknown'
  const routeGroup = new URL(request.url).pathname.split('/').slice(0, 3).join('/')
  return `${ip}:${routeGroup}`
}

function isCacheableApiRequest(request: Request, url: URL): boolean {
  if (request.method !== 'GET') return false
  if (request.headers.has('Authorization')) return false
  return !url.pathname.includes('/ws') && !url.pathname.includes('/stream')
}

function isFrontendAsset(pathname: string): boolean {
  return (
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/assets/') ||
    pathname.endsWith('.js') ||
    pathname.endsWith('.css') ||
    pathname.endsWith('.ico') ||
    pathname.endsWith('.png') ||
    pathname.endsWith('.jpg') ||
    pathname.endsWith('.jpeg') ||
    pathname.endsWith('.webp') ||
    pathname.endsWith('.svg')
  )
}

function stripPrefix(url: URL, prefix: string): string {
  const strippedPath = url.pathname.slice(prefix.length)
  return `${strippedPath.startsWith('/') ? strippedPath : `/${strippedPath}`}${url.search}`
}

function normalizeOrigin(origin: string): string {
  return origin.endsWith('/') ? origin : `${origin}/`
}

function readNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function isAllowedOrigin(origin: string, env: Env): boolean {
  const allowed = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

  return allowed.includes(origin)
}

function appendVary(current: string | null, value: string): string {
  if (!current) return value
  const values = new Set(current.split(',').map((item) => item.trim()))
  values.add(value)
  return Array.from(values).join(', ')
}

function jsonResponse(body: unknown, status = 200, headers?: HeadersInit): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  })
}
