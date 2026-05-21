# Real-Time Multilingual Voice AI Agent

Clinical appointment booking demo built with TypeScript and Python. The system accepts typed or spoken patient requests, routes them through a NestJS orchestration backend, calls scheduling tools, keeps session memory in Redis, and returns a multilingual assistant response with optional audio.

## Active Project Structure

- `frontend/` - Next.js UI for transcript input, browser voice capture, Socket.IO events, health checks, and latency display.
- `backend/` - NestJS API, Socket.IO gateway, OpenAI tool orchestration, Redis memory, PostgreSQL scheduling logic, and health endpoints.
- `ai-services/` - FastAPI service for speech-to-text, language detection, multilingual helpers, and text-to-speech.
- `packages/shared/` - shared TypeScript package placeholder for cross-service contracts.

The older `apps/*` directories are legacy/reference code and are not part of the active root npm workspaces.

## What Works

- Browser UI at `http://localhost:3000`.
- Real-time Socket.IO transcript flow from frontend to backend.
- Browser microphone support using Web Speech API when available, with MediaRecorder fallback.
- English, Hindi, and Tamil language selection and speech locale hints.
- Backend health endpoint at `http://localhost:4000/api/health`.
- AI service health endpoint at `http://127.0.0.1:8088/health`.
- Redis-backed active session memory with TTL and in-process fallback for local development.
- PostgreSQL-backed appointment availability, booking, cancellation, rescheduling, and conflict checks.
- OpenAI tool-calling orchestration when the configured API key has quota.
- Graceful fallback response when OpenAI returns auth, quota, or rate-limit errors.
- Optional TTS response audio; text response still works if TTS fails.
- Latency data logged by the backend and surfaced in the frontend after a completed assistant response.

## Setup

Prerequisites:

- Node.js 22+.
- Python 3.11 or 3.12 recommended for full Whisper compatibility.
- Docker Desktop for PostgreSQL and Redis.

Install dependencies from the repo root:

```powershell
cd H:\voice-ai-agent
npm install
python -m pip install -r ai-services\requirements.txt
```

Create local environment files:

```powershell
Copy-Item .env.example .env
Copy-Item backend\.env.example backend\.env
```

Set your real OpenAI key only in `backend\.env`:

```text
OPENAI_API_KEY=your_real_key_here
```

Do not commit real secrets or place them in `.env.example`.

Start PostgreSQL and Redis:

```powershell
docker compose up -d postgres redis
```

Start the three application servers in separate terminals:

```powershell
cd H:\voice-ai-agent
npm run dev:backend
```

```powershell
cd H:\voice-ai-agent
npm run dev:frontend
```

```powershell
cd H:\voice-ai-agent
.\ai-services\venv\Scripts\Activate.ps1
npm run dev:ai
```

You can also start frontend, backend, and AI service together after Docker is running:

```powershell
npm run dev
```

Open:

- Frontend: `http://localhost:3000`
- Backend health: `http://localhost:4000/api/health`
- AI service health: `http://127.0.0.1:8088/health`

## Verification

```powershell
npm run build
npm run test
```

The test command runs backend Jest tests and AI-service Pytest coverage.

## Architecture

```text
Browser / Next.js
  - transcript input
  - browser voice capture
  - Socket.IO client
  - health + latency dashboard
        |
        v
NestJS backend
  - REST health endpoints
  - Socket.IO gateway
  - AI orchestration service
  - appointment tool executor
  - latency tracker
  - Redis memory service
        |
        +--> PostgreSQL
        |     - doctors
        |     - appointment slots
        |     - conflict checks
        |
        +--> Redis
        |     - active session memory with TTL
        |
        +--> OpenAI
        |     - tool selection
        |     - final assistant response
        |
        +--> FastAPI AI service
              - STT adapter
              - language detection
              - TTS adapter
```

Core conversation flow:

1. The browser sends either a typed transcript or recorded speech event to the backend over Socket.IO.
2. For audio input, the backend asks the FastAPI service to transcribe the audio.
3. The backend loads the session state from Redis and appends the latest user turn.
4. The orchestration service sends patient context, conversation state, and available appointment tools to OpenAI.
5. Tool calls are executed by the appointment service against PostgreSQL.
6. The backend generates the final response, optionally requests TTS from the AI service, emits events back to the browser, and records latency.

## Architectural Decisions

- **NestJS for orchestration:** The backend owns websocket sessions, tool execution, health checks, memory, and database access. This keeps scheduling rules close to the API surface and avoids putting business logic in the frontend.
- **FastAPI for AI utilities:** Speech-to-text, language detection, and text-to-speech are isolated behind a Python service because Python has better local ecosystem support for speech tooling.
- **Socket.IO instead of plain REST for conversation:** The UI can receive `ai:start`, streamed response chunks, TTS events, errors, and completion payloads without polling.
- **Redis for active memory:** Session state is low-latency, TTL-based, and replaceable with managed Redis in production.
- **PostgreSQL for appointments:** Scheduling is stateful, relational, and conflict-sensitive, so it belongs in a transactional database rather than prompt-only memory.
- **OpenAI tool calling for reasoning:** Appointment actions are exposed as tools so the model can choose between booking, rescheduling, cancellation, conflict handling, and clarification.
- **Graceful degradation:** If Redis, TTS, or OpenAI quota is unavailable, the demo keeps running where possible and reports the degraded dependency through health endpoints.

## Memory Design

Active session memory lives in Redis under:

```text
voice-ai:session:{sessionId}
```

Each session stores:

- `sessionId`
- `languagePreference`
- `pendingIntent`
- `patientContext`
- rolling `conversationContext`
- `updatedAt`

The active session TTL is six hours. This is long enough for a patient call or same-day retry, but short enough to avoid stale conversational state lingering forever.

Memory is used in two places:

- **Within-session context:** Tracks current intent, recent messages, pending confirmations, and selected language.
- **Across-session preference placeholder:** Patient language and context are represented in session data. A production version should move durable preferences into a patient profile table with consent and audit controls.

If Redis is unavailable in local development, the backend falls back to in-process memory. The app remains usable, but memory will reset when the backend restarts and horizontal scaling will not share session state.

## Scheduling And Conflict Logic

The appointment service prevents:

- invalid date/time input
- booking in the past
- booking outside configured work hours
- double-booking a doctor for overlapping slots
- rescheduling or cancelling unknown appointments

When a requested slot is unavailable, the backend can offer future alternatives from available doctor slots. The intent is to keep hard scheduling guarantees in code and database queries, not in model text.

## Latency Breakdown

Latency is tracked in `backend/src/latency/latency-tracker.ts` and returned to the browser after a completed assistant response.

Tracked stages include:

- `sttLatencyMs` - audio transcription time when audio is used.
- `llmLatencyMs` - OpenAI orchestration and final-response time.
- `dbLatencyMs` - appointment tool/database time.
- `ttsLatencyMs` - speech synthesis time when TTS is used.
- `totalLatencyMs` - end-to-end backend handling time for the request.

The target is under 450 ms from speech end to first audio response. In this local demo, that target is aspirational when full STT, LLM, database calls, and TTS are all active. The implementation logs the breakdown so bottlenecks are visible and measurable.

Production optimizations for the 450 ms target:

- streaming STT instead of recording then uploading
- streaming model output
- lower-latency TTS provider or pre-warmed local TTS
- regional deployment near users
- connection pooling for PostgreSQL and Redis
- cached doctor availability windows
- interrupt/barge-in support to stop TTS playback mid-response

## Tradeoffs

- **Browser speech recognition first:** The UI prefers browser-native speech recognition where available. This improves local demo reliability, especially on Windows, but browser support varies.
- **MediaRecorder fallback:** Recorded audio can be sent to the AI service, but local STT depends on optional speech dependencies such as Whisper and FFmpeg.
- **Fallback response for OpenAI quota:** The app remains demoable when quota is unavailable, but genuine tool-calling requires a working OpenAI key with quota.
- **Redis fallback memory:** Local in-process fallback improves developer experience, but it is not suitable for multi-instance production deployments.
- **TTS is optional:** A text response is prioritized over failing the whole turn if TTS is unavailable.
- **Outbound campaign mode is not active in the main workspace:** Some reference code exists in legacy folders, but the active demo focuses on inbound appointment conversation.

## Known Limitations

- OpenAI quota is required for real model-driven tool orchestration.
- True streaming STT is not implemented.
- Barge-in interruption while the assistant is speaking is not implemented.
- Durable cross-session patient preferences are not fully wired to a production patient profile table.
- Outbound campaign scheduling is not implemented in the active `backend/` workspace.
- Authentication, authorization, consent capture, audit trails, and clinical data safeguards are not production-ready.
- The demo is local-first and not hardened for cloud deployment, observability, or autoscaling.
- Python 3.13 can run the FastAPI app, but full Whisper/PyTorch support is better on Python 3.11 or 3.12.

## Useful Commands

```powershell
npm run dev:frontend
npm run dev:backend
npm run dev:ai
npm run build
npm run test
docker compose logs -f postgres redis
docker compose down
```
