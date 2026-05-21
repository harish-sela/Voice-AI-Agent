# Production Docker Setup

This stack runs:

- Next.js frontend
- NestJS backend
- FastAPI Python AI service
- PostgreSQL
- Redis

## Files

- `docker-compose.yml`
- `.env.production.example`
- `apps/frontend/Dockerfile`
- `apps/backend/Dockerfile`
- `ai-services/Dockerfile`
- `infra/docker/*-entrypoint.sh`
- `infra/docker/wait-for.js`
- `infra/docker/wait-for.py`

## Configure

```bash
cp .env.production.example .env
```

Edit `.env` and replace the default passwords before deploying.

Important values:

- `NEXT_PUBLIC_API_URL`: browser-facing backend URL
- `NEXT_PUBLIC_WS_URL`: browser-facing websocket URL
- `POSTGRES_PASSWORD`: production database password
- `REDIS_PASSWORD`: production Redis password
- `WHISPER_MODEL`: Whisper model size, for example `base`, `small`, or `medium`

## Build

```bash
docker compose build
```

## Start

```bash
docker compose up -d
```

## Logs

```bash
docker compose logs -f backend
docker compose logs -f ai-service
docker compose logs -f frontend
```

## Stop

```bash
docker compose down
```

To remove volumes as well:

```bash
docker compose down -v
```

## Migrations

Automatic backend migrations are disabled by default:

```env
RUN_MIGRATIONS=false
```

Enable only when the backend migration command is ready for the target environment:

```env
RUN_MIGRATIONS=true
```

## Health Checks

- Frontend: `http://localhost:3000/`
- Backend: `http://localhost:4000/latency/metrics`
- AI service: `http://localhost:8000/health`
- PostgreSQL: `pg_isready`
- Redis: `redis-cli ping`
