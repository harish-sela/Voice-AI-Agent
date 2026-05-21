# Quick Start

Run the Voice AI monorepo from a terminal.

## Prerequisites

- Node.js 20+
- Python 3.11+
- Docker Desktop

## Install

```bash
cd H:\voice-ai-agent
npm install
pip install -r ai-services/requirements.txt
```

Speech-to-text needs optional Whisper dependencies. Use Python 3.11 or 3.12 locally:

```bash
python -m pip install -r ai-services/requirements-whisper.txt
```

## Start Local Infrastructure

The backend needs PostgreSQL and Redis.

```bash
npm run infra:up
```

This starts:

- PostgreSQL on `localhost:5432`
- Redis on `localhost:6379`

Default local credentials:

```text
POSTGRES_USER=voiceai
POSTGRES_PASSWORD=change_me
POSTGRES_DB=voiceai_db
REDIS_PASSWORD=change_me_redis
```

## Start The Apps

```bash
npm run dev
```

Service URLs:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:4000`
- AI services: `http://localhost:8000`
- Voice page: `http://localhost:3000/voice`

You can also start everything in one step:

```bash
npm run dev:full
```

## Verify

```bash
npm run build
npm run test
```

Direct service checks:

```bash
curl http://localhost:8000/health
curl http://localhost:4000/latency/metrics
curl http://localhost:3000
```

## Useful Commands

```bash
npm run dev:frontend
npm run dev:backend
npm run dev:ai
npm run infra:logs
npm run infra:down
```

## VS Code Path Note

Open the project as `H:\voice-ai-agent`. If VS Code shows paths like `/h/voice-ai-agent/...`, restart the TypeScript server or reopen the folder from the Windows path. The repository includes `.vscode/settings.json` so VS Code uses the workspace TypeScript version.
