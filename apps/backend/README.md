# Backend

NestJS API and WebSocket backend for appointment workflows, AI orchestration, Redis memory, and latency telemetry.

## Tech

- NestJS
- TypeScript
- TypeORM
- PostgreSQL
- Redis
- Socket.IO gateway

## Structure

```text
apps/backend/
  src/
    ai-orchestrator/  Tool orchestration and LLM handoff
    appointments/     Appointment APIs and scheduling checks
    campaign/         Reminder campaign scheduling
    latency/          Latency logging utilities
    redis-memory/     Redis-backed session and memory services
    websocket/        Socket.IO voice gateway
```

## Scripts

```bash
npm run start:dev --workspace=backend
npm run build --workspace=backend
npm test --workspace=backend -- --runInBand
```

Environment variables live in `.env.example`.
