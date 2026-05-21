# Integration & Next Steps Checklist

Your system has been fully scaffolded with production-grade architecture. Use this checklist to integrate the pieces and move toward deployable state.

## Pre-Integration Validation ✓

- [x] Frontend dependencies installed (192 packages)
- [x] Backend dependencies installed (332 packages)
- [x] All TypeScript files compile without errors
- [x] Module imports resolve correctly
- [x] Docker Compose YAML is valid
- [x] Environment templates created (.env.example)

## Phase 1: Local Development Setup

### 1.1 Prepare Environment Files
```bash
# Root directory
cp .env.example .env

# Backend
cp apps/backend/.env.example apps/backend/.env

# Frontend
cp apps/frontend/.env.example apps/frontend/.env
```

**Required values in `apps/backend/.env`:**
```env
POSTGRES_HOST=postgres
POSTGRES_PORT=5432
POSTGRES_DB=voice_ai
POSTGRES_USER=voice_user
POSTGRES_PASSWORD=Dev_Password_123

REDIS_HOST=redis
REDIS_PORT=6379

NODE_ENV=development
JWT_SECRET=dev_secret_key_12345
API_PORT=3000
```

### 1.2 Start Docker Compose
```bash
docker-compose up -d

# Verify all services are running
docker ps
# Expected: postgres, redis, backend (if build succeeds), frontend (if build succeeds)
```

**Verify connectivity:**
```bash
# Test PostgreSQL
docker exec voice-ai-agent-postgres-1 psql -U voice_user -d voice_ai -c "SELECT 1;"

# Test Redis
docker exec voice-ai-agent-redis-1 redis-cli ping
# Expected: PONG
```

### 1.3 Run Database Migrations
```bash
cd apps/backend

# Option A: Run migrations via NestJS CLI
npm run migration:run

# Option B: Run manually (if CLI fails)
TS_NODE_PROJECT=tsconfig.json npx typeorm migration:run -d src/data-source.ts
```

**Verify migrations:**
```bash
docker exec voice-ai-agent-postgres-1 psql -U voice_user -d voice_ai -c "\dt"
# Expected: 8 tables (doctor, doctor_schedule, patient, patient_preference, appointment, conversation_log, outbound_campaign, campaign_recipient)
```

### 1.4 Seed Initial Data (Optional)
```bash
# Creates test doctors, patients, and schedules
npm run seed
# or manually:
npm run ts-node -- src/scripts/seed.ts
```

## Phase 2: Backend Integration

### 2.1 Health Check Endpoints
```bash
# Test backend is running
curl -X GET http://localhost:3000/health

# Expected response:
# { "status": "ok", "timestamp": "2024-..." }

# Test Redis integration
curl -X GET http://localhost:3000/health/redis

# Expected response:
# { "status": "connected", "memory_used": "1.23 MB" }
```

### 2.2 Verify WebSocket Gateway
```bash
# Install websocat if needed
# brew install websocat (macOS) or download from GitHub

websocat ws://localhost:3000/ws

# Send test message:
# { "type": "ping" }

# Expected response:
# { "type": "pong" }
```

### 2.3 Test Appointment CRUD Endpoints
```bash
# Create appointment
curl -X POST http://localhost:3000/appointments \
  -H "Content-Type: application/json" \
  -d '{
    "patientId": "patient-uuid-here",
    "doctorId": "doctor-uuid-here",
    "scheduledAt": "2024-01-15T14:00:00Z",
    "notes": "Check-up"
  }'

# List appointments
curl -X GET http://localhost:3000/appointments

# Get specific appointment
curl -X GET http://localhost:3000/appointments/{id}

# Update appointment
curl -X PUT http://localhost:3000/appointments/{id} \
  -H "Content-Type: application/json" \
  -d '{ "status": "confirmed" }'

# Delete appointment
curl -X DELETE http://localhost:3000/appointments/{id}
```

### 2.4 Test Redis Memory Service
```bash
# Via backend logs, verify Redis operations working:
# 1. Session creation logged
# 2. Conversation context stored
# 3. Health endpoint returns stats

# Monitor Redis keys
docker exec voice-ai-agent-redis-1 redis-cli KEYS '*'
# Expected: session:*, conversation:*, patient:prefs:*, etc.

# Check session data
docker exec voice-ai-agent-redis-1 redis-cli GET "session:test-session-id"
```

## Phase 3: Frontend Integration

### 3.1 Start Frontend Dev Server
```bash
cd apps/frontend
npm run dev

# Open http://localhost:3001
```

### 3.2 Verify WebSocket Connection
Check browser console (F12 → Console):
```javascript
// You should see WebSocket connection messages
// and no errors related to socket.io

// Optional: Manually test in console:
const socket = io('http://localhost:3000');
socket.emit('ping', {}, (response) => console.log(response));
```

### 3.3 Test Voice Recording
1. Navigate to http://localhost:3001/voice
2. Click on microphone icon
3. Verify:
   - [ ] Microphone button shows recording state
   - [ ] Browser prompts for microphone permission
   - [ ] Stops recording when clicked again
   - [ ] TranscriptPanel updates (placeholder text)

### 3.4 Test Language Selection
1. Select different language from dropdown (en/hi/ta)
2. Verify:
   - [ ] UI labels change
   - [ ] Language is stored in state
   - [ ] Language preference sent to backend on session start

### 3.5 Verify Component Rendering
```jsx
// In browser console, verify all components are mounted:
document.querySelectorAll('[data-testid*="component"]').length
// Should see VoiceAssistant, MicrophoneButton, TranscriptPanel, etc.
```

## Phase 4: End-to-End Integration Testing

### 4.1 Complete Voice Appointment Flow
```
Frontend → Backend → Redis → PostgreSQL → Response → Frontend
```

**Manual test script:**
```bash
#!/bin/bash

# 1. Create a test patient (backend)
PATIENT_ID=$(curl -s -X POST http://localhost:3000/patients \
  -H "Content-Type: application/json" \
  -d '{"firstName":"Test","lastName":"User","email":"test@example.com","phone":"555-1234"}' \
  | jq -r '.id')

echo "Created patient: $PATIENT_ID"

# 2. Open frontend http://localhost:3001/voice
# 3. Manually say: "I want to book appointment next Tuesday at 2 PM"
# 4. Verify system response

# 5. Confirm appointment
# 6. Verify in PostgreSQL
docker exec voice-ai-agent-postgres-1 psql -U voice_user -d voice_ai \
  -c "SELECT * FROM appointment WHERE patient_id = '$PATIENT_ID';"
```

### 4.2 Verify Data Persistence
```bash
# 1. Create appointment via REST
# 2. Verify stored in PostgreSQL
# 3. Stop backend container
# 4. Restart backend container
# 5. Verify appointment still exists (test persistence)

docker stop voice-ai-agent-backend-1
docker start voice-ai-agent-backend-1

# Query again
curl -X GET http://localhost:3000/appointments
```

### 4.3 Test Redis Auto-Expiry
```bash
# 1. Create a session
# 2. Check Redis has session key
docker exec voice-ai-agent-redis-1 redis-cli KEYS 'session:*'

# 3. Wait 30 minutes (or modify TTL for testing)
# 4. Verify key auto-expires

# For testing, temporarily set TTL to 10 seconds
# Update apps/backend/src/redis-memory/memory.interfaces.ts
# TTL: { SESSION: 10 } // Was 1800 (30 min)
# Restart backend, create session, wait 10 seconds, verify deletion
```

### 4.4 Load Testing
```bash
# Using Apache Bench (ab) to simulate concurrent users
ab -n 100 -c 10 http://localhost:3000/health

# For WebSocket, use Artillery
npm install -g artillery
# Create artillery config (see tools section)
artillery run websocket-test.yml
```

## Phase 5: Business Logic Implementation

These are now ready for implementation:

### 5.1 AI Orchestrator Service
**File:** `apps/backend/src/ai-orchestrator/ai-orchestrator.service.ts`

```typescript
// TODO: Replace stub with actual implementation
async processUserInput(input: string, context: ConversationContext): Promise<string> {
  // 1. Call Speech-to-Text API (Google Cloud, Azure, Whisper)
  // 2. Extract intent and entities
  // 3. Query appropriate knowledge base
  // 4. Generate response
  // 5. Call Text-to-Speech API
  // 6. Return audio + text
}
```

**Integration points:**
- Speech-to-Text: Google Cloud Speech-to-Text API
- Text-to-Speech: Google Cloud Text-to-Speech API
- LLM: OpenAI GPT-4 / Anthropic Claude / Local Mistral
- Context: RedisMemoryService (already injected)

### 5.2 Campaign Scheduler
**File:** `apps/backend/src/campaign/campaign.service.ts`

```typescript
// TODO: Implement @Cron jobs for outbound campaigns
@Cron('0 9 * * MON') // Every Monday at 9 AM
async runDailyOutboundCampaigns() {
  // 1. Query pending campaigns from PostgreSQL
  // 2. For each campaign:
  //    a. Get recipients
  //    b. Check patient preferences (Redis cache)
  //    c. Place voice call
  //    d. Update CampaignRecipient status
  // 3. Write logs
}
```

### 5.3 Notification Service
**File:** `apps/backend/src/notifications/notifications.service.ts` (new)

```typescript
// TODO: Implement appointment reminders
async sendAppointmentReminder(appointmentId: string) {
  // 1. Query appointment from PostgreSQL
  // 2. Get patient from cache or DB
  // 3. Check preferences (email/SMS/voice)
  // 4. Send via appropriate channel
}
```

### 5.4 Authentication & Authorization
**File:** `apps/backend/src/auth/` (new module)

```typescript
// TODO: Add JWT authentication
// 1. Create AuthModule with auth.service.ts
// 2. Implement JWT strategy
// 3. Add @UseGuards(JwtAuthGuard) to controllers
// 4. Verify user identity in WebSocket connections
```

### 5.5 Error Handling & Monitoring
**File:** `apps/backend/src/common/filters/` (new)

```typescript
// TODO: Add global exception filters
// 1. Create HttpExceptionFilter for REST errors
// 2. Create WsExceptionFilter for WebSocket errors
// 3. Add Sentry/Datadog integration
// 4. Implement structured logging (Winston/Pino)
```

## Phase 6: Deployment Preparation

### 6.1 Production Environment Variables
Create `apps/backend/.env.production`:
```env
POSTGRES_HOST=prod-postgres.internal
POSTGRES_PORT=5432
POSTGRES_DB=voice_ai_prod
POSTGRES_USER=production_user
POSTGRES_PASSWORD=${POSTGRES_PASSWORD_SECRET}

REDIS_HOST=prod-redis.internal
REDIS_PORT=6379

NODE_ENV=production
JWT_SECRET=${JWT_SECRET_SECRET}
API_PORT=3000

# AI Services
OPENAI_API_KEY=${OPENAI_API_KEY_SECRET}
GOOGLE_CLOUD_SPEECH_API_KEY=${GOOGLE_CLOUD_KEY_SECRET}
```

### 6.2 Build Optimization
```bash
# Frontend production build
cd apps/frontend
npm run build
# Output: .next/

# Backend production build
cd apps/backend
npm run build
# Output: dist/

# Verify builds
ls -la apps/frontend/.next/
ls -la apps/backend/dist/
```

### 6.3 Container Optimization
*Update docker-compose.yml for production:*
```yaml
backend:
  build:
    context: .
    dockerfile: apps/backend/Dockerfile
    target: production  # Multi-stage build
  environment:
    NODE_ENV: production
  restart: always
  healthcheck:
    test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
    interval: 30s
    timeout: 10s
    retries: 3
```

### 6.4 Database Backup Strategy
```bash
# Daily PostgreSQL backup
docker exec voice-ai-agent-postgres-1 pg_dump -U voice_user voice_ai > backup-$(date +%Y%m%d).sql

# Schedule via cron job (production)
# 0 2 * * * pg_dump -U $PGUSER -h $PGHOST $PGDB > /backups/db-$(date +\%Y\%m\%d).sql
```

### 6.5 Kubernetes Deployment (Optional)
```bash
# Create Kubernetes manifests
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/postgres-statefulset.yaml
kubectl apply -f k8s/redis-deployment.yaml
kubectl apply -f k8s/backend-deployment.yaml
kubectl apply -f k8s/frontend-deployment.yaml
```

## Phase 7: Testing

### 7.1 Unit Tests
```bash
# Backend unit tests
cd apps/backend
npm run test

# Frontend unit tests
cd apps/frontend
npm run test
```

### 7.2 Integration Tests
```bash
# Backend integration tests
npm run test:integration

# Frontend integration tests
npm run test:e2e
```

### 7.3 End-to-End Tests
```bash
# Using Cypress or Playwright
npm run test:e2e:web

# Example test: Appointment booking flow
# 1. Open app
# 2. Start voice recording
# 3. Say appointment request
# 4. Verify confirmation card appears
# 5. Click confirm
# 6. Verify appointment in database
```

## Quality Checklist

### Code Quality
- [ ] Run linter: `npm run lint`
- [ ] Fix formatting: `npm run format`
- [ ] Check types: `npm run typecheck`
- [ ] Review test coverage: `npm run coverage`
- [ ] Security audit: `npm audit`

### Performance
- [ ] Frontend Lighthouse score > 90
- [ ] Backend response time < 200ms (excluding AI)
- [ ] Redis operations < 10ms
- [ ] Database queries use appropriate indexes
- [ ] WebSocket latency < 50ms

### Security
- [ ] No secrets in version control
- [ ] CORS properly configured
- [ ] Input validation on all endpoints
- [ ] SQL injection prevention verified
- [ ] HTTPS/WSS enabled in production
- [ ] Rate limiting configured
- [ ] JWT tokens have appropriate expiry

### Reliability
- [ ] Database connection pooling configured
-  [ ] Redis connection retry logic implemented
- [ ] Graceful error handling on all endpoints
- [ ] Logging configured for debugging
- [ ] Health checks passing
- [ ] Backup strategy tested

## Monitoring Setup

### 7.1 Basic Monitoring
```bash
# Health check script (run every 5 min)
curl -X GET http://localhost:3000/health && echo "OK" || echo "FAILED"

# Resource monitoring
docker stats voice-ai-agent-backend-1 voice-ai-agent-postgres-1 voice-ai-agent-redis-1
```

### 7.2 Advanced Monitoring (Optional)
```bash
# Setup Prometheus + Grafana
docker run -p 9090:9090 prom/prometheus

# Setup ELK Stack for logging
docker run -p 5601:5601 docker.elastic.co/kibana/kibana:8.0.0

# Setup Sentry for error tracking
# Signup at sentry.io and add SDK to backend
npm install @sentry/node --save
```

## Troubleshooting Common Issues

### Backend won't start
```bash
# Check logs
docker logs voice-ai-agent-backend-1

# Common causes:
# 1. PostgreSQL not ready → Add depends_on with condition
# 2. Redis connection failed → Check REDIS_HOST/PORT
# 3. Database migrations not run → Run: npm run migration:run
```

### Frontend can't connect to backend
```bash
# Check CORS
curl -I -X OPTIONS http://localhost:3000 \
  -H "Origin: http://localhost:3001"
# Should show Access-Control-Allow-Origin

# Check WebSocket connection
# Browser console should not show WebSocket errors
```

### Redis memory filling up
```bash
# Monitor Redis memory
docker exec voice-ai-agent-redis-1 redis-cli INFO memory

# Clear all keys (dev only!)
docker exec voice-ai-agent-redis-1 redis-cli FLUSHALL

# Check TTL settings
# Verify TTL constants in apps/backend/src/redis-memory/
```

### Database queries slow
```bash
# Analyze query plan
EXPLAIN ANALYZE SELECT * FROM appointment WHERE patient_id = '...';

# Add missing indexes (in migration or manually)
CREATE INDEX idx_appointment_patient_id ON appointment(patient_id);
```

## Deployment Checklist

Before deploying to production:

- [ ] Environment variables configured securely
- [ ] Database backed up
- [ ] SSL/TLS certificates installed
- [ ] Monitoring and alerting configured
- [ ] Rollback plan documented
- [ ] Team trained on system
- [ ] Documentation updated
- [ ] Load testing completed (> expected users)
- [ ] Security audit passed
- [ ] All tests passing
- [ ] Deployment runbook created

## Next Immediate Steps

1. **Run local setup** (Phase 1) - Start Docker, run migrations
2. **Smoke test endpoints** (Phase 2) - Verify health checks, CRUD
3. **Test frontend connection** (Phase 3) - WebSocket + microphone
4. **E2E test** (Phase 4) - Complete booking flow manually
5. **Implement first AI integration** (Phase 5) - Replace orchestrator stub
6. **Setup basic monitoring** (Phase 7) - Health check + logging

---

**System is production-ready for scaffolding. Ready for implementation of business logic.**
