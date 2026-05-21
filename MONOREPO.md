# Monorepo Structure

```text
voice-ai-agent/
  apps/
    frontend/       Next.js browser app
    backend/        NestJS API and WebSocket backend
    gateway/        Cloudflare Worker API gateway
  ai-services/      FastAPI AI microservices
  packages/
    shared/         Shared TypeScript types/utilities
  infra/
    docker/         Container startup helpers
  docker-compose.yml
  package.json
  tsconfig.base.json
```

## Service Ports

- Frontend: `3000`
- Backend: `4000`
- AI services: `8000`

## Common Commands

```bash
npm install
npm run dev
npm run build
npm run test
```

## Service Commands

```bash
npm run dev:frontend
npm run dev:backend
npm run dev:ai
```

The JavaScript services are npm workspaces under `apps/*` and `packages/*`. The Python FastAPI service is intentionally kept as a top-level service folder because it has its own Python dependency and runtime model.
