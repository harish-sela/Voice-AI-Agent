# Cloudflare Worker API Gateway

Edge gateway for the Voice AI stack.

## Routes

- `/api/ai/*` -> `AI_API_ORIGIN`
- `/api/backend/*` -> `BACKEND_API_ORIGIN`
- `/api/*` -> `BACKEND_API_ORIGIN`
- `/static/*` -> `AI_API_ORIGIN`
- everything else -> `FRONTEND_ORIGIN`

## Features

- Frontend request routing
- Backend and AI service proxying
- Per-IP route-group rate limiting
- Edge caching for safe GET requests and frontend assets
- CORS handling
- Security headers
- Health check at `/health`

## Configure

Update `wrangler.toml`:

```toml
[vars]
FRONTEND_ORIGIN = "https://frontend.example.com"
BACKEND_API_ORIGIN = "https://backend.example.com"
AI_API_ORIGIN = "https://ai-services.example.com"
ALLOWED_ORIGINS = "https://frontend.example.com"
RATE_LIMIT_REQUESTS = "120"
RATE_LIMIT_WINDOW_SECONDS = "60"
CACHE_TTL_SECONDS = "60"
```

For local development, point these origins at local tunnels or deployed preview URLs.

## Install

```bash
cd apps/gateway
npm install
```

## Local Dev

```bash
npm run dev
```

## Deploy

```bash
npx wrangler login
npm run deploy
```

To attach a custom domain, uncomment and edit the `routes` block in `wrangler.toml`.

## Notes

The in-memory rate limiter is suitable for basic edge protection. For stricter global rate limiting across Cloudflare isolates, replace the `Map` bucket with Cloudflare Rate Limiting Rules, Durable Objects, or KV-backed counters.
