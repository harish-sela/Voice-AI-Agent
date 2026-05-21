# System Architecture Overview

Complete architecture documentation for the Real-Time Multilingual Voice AI Appointment Booking System.

## System Layers

```
┌─────────────────────────────────────────────────────────────┐
│                    FRONTEND (Next.js)                       │
│  ├─ Voice Component (recording/playback)                   │
│  ├─ Transcript Panel (user messages)                       │
│  ├─ AI Response Panel (assistant messages)                 │
│  ├─ Appointment Card (booking confirmation)                │
│  ├─ Language Selector (en/hi/ta)                           │
│  └─ WebSocket Client (socket.io)                           │
└─────────────────────────────────────────────────────────────┘
                           ↕ (HTTP/WebSocket)
┌─────────────────────────────────────────────────────────────┐
│                    API GATEWAY (NestJS)                     │
│  ├─ REST Endpoints (/appointments, /campaigns, /health)   │
│  ├─ WebSocket Gateway (/ws)                                │
│  ├─ Request Logging (LatencyInterceptor)                   │
│  ├─ Error Handling                                         │
│  └─ CORS/Security Middleware                               │
└─────────────────────────────────────────────────────────────┘
                           ↕
┌─────────────────────────────────────────────────────────────┐
│              BUSINESS LOGIC LAYER (NestJS Modules)         │
│                                                             │
│  ┌─ Appointments Module                                    │
│  │  ├─ Controller: GET/POST/PUT/DELETE /appointments      │
│  │  ├─ Service: CRUD operations                           │
│  │  └─ Entity: Appointment (status, scheduling)           │
│  │                                                         │
│  ┌─ Conversation Module                                   │
│  │  ├─ Service: Store/retrieve message history            │
│  │  └─ Entity: ConversationLog (audit trail)              │
│  │                                                         │
│  ┌─ Multilingual Module                                   │
│  │  ├─ Service: Language-specific logic                   │
│  │  └─ Enum: Language codes (en/hi/ta)                    │
│  │                                                         │
│  ┌─ Campaign Module                                       │
│  │  ├─ Controller: POST /campaigns                        │
│  │  ├─ Service: CRUD campaigns & recipients               │
│  │  └─ Entity: Campaign, CampaignRecipient                │
│  │                                                         │
│  └─ [Other Modules...]                                    │
└─────────────────────────────────────────────────────────────┘
                    ↕                    ↕
        ┌───────────────────┐   ┌───────────────────┐
        │  PostgreSQL       │   │  Redis            │
        │  (Persistence)    │   │  (Session/State)  │
        │                   │   │                   │
        │ ├─ Doctor         │   │ ├─ Sessions       │
        │ ├─ Patient        │   │ ├─ Conversations  │
        │ ├─ Appointment    │   │ ├─ Preferences    │
        │ ├─ Conversation   │   │ ├─ Active States  │
        │ └─ Campaign       │   │ └─ Pending Apt    │
        └───────────────────┘   └───────────────────┘
```

## Data Flow: Voice Appointment Booking

### User Initiates Call (Real-time)

```
1. Frontend: User clicks microphone
   ├─ MediaRecorder starts capturing audio
   ├─ WebSocket connects to /ws gateway
   └─ POST /ws/init-session

2. Backend: WebSocket Gateway receives connection
   ├─ Validate JWT/token
   ├─ Create session record
   ├─ Store in Redis (TTL: 30 min)
   ├─ Emit: { type: 'session_ready', sessionId: '...' }
   └─ Emit: { type: 'listening_ready' }

3. Frontend: Updates UI
   ├─ Show "Listening..." status
   ├─ TranscriptPanel shows: "Say appointment details"
   └─ MicrophoneButton shows recording indicator
```

### User Speaks (Captured & Processed)

```
4. Frontend: MediaRecorder captures audio blob
   └─ Send via WebSocket: { type: 'audio_chunk', data: blob }

5. Backend: WebSocket Handler receives audio
   ├─ Append to Redis conversation context
   ├─ POST to AI Orchestrator (async)
   ├─ Emit: { type: 'transcribing' }
   └─ Wait for transcription response

6. AI Orchestrator (Separate Service)
   ├─ Speech-to-Text: Convert audio → "I need to book appointment"
   ├─ NLU: Extract intent (booking), language (en)
   ├─ Entity extraction: dates, doctors, reasons
   └─ POST response back to backend

7. Backend: Receives transcription
   ├─ Store in Redis: conversation:${id}
   ├─ Append message: { role: 'user', text: '...', latencyMs: 2341 }
   ├─ Emit to Frontend: { type: 'transcript_update', text: '...' }
   ├─ Trigger AI response generator
   └─ Emit: { type: 'thinking' }

8. Frontend: Shows transcript
   ├─ TranscriptPanel updates with user's words
   └─ AIResponsePanel shows: "Thinking..."
```

### AI Generates Response (Context-Aware)

```
9. Backend: AI Response Generation
   ├─ Fetch from Redis:
   │  ├─ conversation:${id} (full history)
   │  ├─ patient:prefs:${patientId} (language/preferences)
   │  └─ state:active:${id} (current workflow step)
   ├─ GET /health/redis/stats (verify session alive)
   ├─ Call AI Model with context:
   │  ├─ System: "You are a helpful medical assistant"
   │  ├─ Context: "Previous messages: [...]"
   │  ├─ User: "I need to book appointment"
   │  └─ Response: "I can help! What date works?"
   ├─ Text-to-Speech: Convert response to audio
   ├─ Store in Redis:
   │  ├─ Append message: { role: 'assistant', text: '...' }
   │  ├─ Update state: { status: 'waiting_for_input', step: 'collect_date' }
   │  └─ Record latency: 1250ms
   └─ Send via WebSocket + audio stream

10. Frontend: Renders response
    ├─ AIResponsePanel shows: "I can help! What date works?"
    ├─ Play audio response via HTML5 Audio
    ├─ TranscriptPanel scrolls to latest
    └─ MicrophoneButton re-enables for next input
```

### User Confirms Appointment (Final Step)

```
11. Backend: Appointment Confirmation Flow
    ├─ User says: "Next Tuesday at 2 PM"
    ├─ Extract entities: date, time, doctor (from conversation context)
    ├─ Query PostgreSQL:
    │  └─ SELECT * FROM doctor_schedule WHERE day_of_week=2 AND time >= 14:00
    ├─ Show available doctors via conversational response
    ├─ User selects doctor
    ├─ Store in Redis:
    │  └─ appointment:pending:${appointmentId} (TTL: 2 hours)
    ├─ Emit to Frontend: { type: 'confirm_appointment', details: {...} }
    └─ Show AppointmentCard with details

12. Frontend: Confirmation Card
    ├─ Display: Doctor name, date, time
    ├─ Show: "Confirm? (Yes/No)"
    ├─ User clicks Yes
    └─ Send: { type: 'appointment_confirmed' }

13. Backend: Finalize Booking
    ├─ Validate appointment slot still available
    ├─ INSERT INTO appointments (...) VALUES (...)
    ├─ DELETE FROM Redis: appointment:pending:${id}
    ├─ Send confirmation email/SMS:
    │  └─ Query patient preferences from Redis cache
    ├─ Archive conversation to PostgreSQL:
    │  └─ INSERT INTO conversation_log (...) VALUES (...)
    ├─ Emit: { type: 'booking_complete' }
    └─ DELETE FROM Redis: session:${id}, conversation:${id}

14. Frontend: Success Screen
    ├─ "Appointment confirmed!"
    ├─ Show appointment details
    ├─ Offer: "Book another? (Restart)"
    └─ Clear local state
```

## Module Dependencies

```typescript
// AppModule orchestrates all modules
@Module({
  imports: [
    // Core infrastructure
    ConfigModule.forRoot(),
    TypeOrmModule.forRootAsync({...}), // PostgreSQL
    RedisMemoryModule,                 // Redis + caching
    
    // Business modules
    AppointmentsModule,
    DoctorsModule,
    PatientsModule,
    ConversationModule,
    WebsocketModule,                   // WebSocket gateway
    AiOrchestratorModule,
    MultilingualModule,
    CampaignModule,
    HealthModule,                      // Health checks
  ],
})
export class AppModule {}
```

## Entity Relationships

```
┌──────────────────────────────────────────────────────────────┐
│                        DOCTOR                                │
│  ├─ id (UUID, PK)                                            │
│ ├─ name, email, phone, specialization                        │
│  ├─ isActive (bool)                                          │
│  ├─ FK: 1:∞ Appointment (doctor_id)                          │
│  └─ FK: 1:∞ DoctorSchedule (doctor_id)                       │
├───────────────────────────────┬───────────────────────────────┤
│       DOCTORSCHEDULE          │        PATIENT                │
│  ├─ id (UUID, PK)             │  ├─ id (UUID, PK)             │
│  ├─ doctorId (FK)             │  ├─ firstName, lastName       │
│ ├─ dayOfWeek (0-6)            │  ├─ email, phone (unique)     │
│  ├─ startTime, endTime        │  ├─ dob, gender, address      │
│  ├─ slotDurationMinutes       │  ├─ isActive                   │
│  └─ createdAt, updatedAt      │  ├─ FK: 1:1 PatientPref       │
│                               │  ├─ FK: 1:∞ Appointment       │
│                               │  └─ FK: 1:∞ ConversationLog   │
└───────────────────────────────┴───────────────────────────────┘
                            ↕
                  ┌─────────────────────┐
                  │   APPOINTMENT       │
                  │  ├─ id (UUID, PK)   │
                  │  ├─ patientId (FK)  │
                  │  ├─ doctorId (FK)   │
                  │  ├─ scheduledAt     │
                  │  ├─ status (enum)   │
                  │  ├─ notes           │
                  │  └─ cancelReason    │
                  └─────────────────────┘
```

## Redis Key Prefixes & TTLs

| Prefix | TTL | Use Case | Example |
|--------|-----|----------|---------|
| `session:${id}` | 30m | Active user session | `session:user-123-abc` |
| `conversation:${id}` | 24h | Full message history | `conversation:conv-456` |
| `patient:prefs:${id}` | 7d | Cached preferences | `patient:prefs:pat-789` |
| `state:active:${id}` | 1h | Current workflow state | `state:active:conv-456` |
| `appointment:pending:${id}` | 2h | Provisional booking | `appointment:pending:apt-111` |
| `patient:sessions:${id}` | 7d | User's session IDs (set) | `patient:sessions:pat-789` |

## API Endpoints

### Appointments
```
GET    /appointments              - List all appointments
POST   /appointments              - Create appointment
GET    /appointments/:id          - Get appointment details
PUT    /appointments/:id          - Update appointment
DELETE /appointments/:id          - Cancel appointment
```

### Campaigns
```
GET    /campaigns                 - List campaigns
POST   /campaigns                 - Create campaign
GET    /campaigns/:id             - Campaign details
POST   /campaigns/:id/recipients  - Add recipients
```

### Health
```
GET    /health                    - Overall health
GET    /health/redis              - Redis connection status
GET    /health/redis/stats        - Redis statistics
```

### WebSocket (Real-time)
```
/ws                               - Socket.io gateway
├─ Connection                     - Establish session
├─ Event: audio_chunk             - Receive audio data
├─ Event: appointment_confirmed   - Booking finalization
└─ Event: disconnect              - Clean up session
```

## Environment Variables

```env
# PostgreSQL
POSTGRES_HOST=postgres
POSTGRES_PORT=5432
POSTGRES_DB=voice_ai
POSTGRES_USER=voice_user
POSTGRES_PASSWORD=secure_password

# Redis
REDIS_HOST=redis
REDIS_PORT=6379

# Application
NODE_ENV=development
APP_PORT=3000
```

## Deployment Architecture

```
┌─────────────────────────────────────────────────────┐
│              Docker Compose (Dev)                   │
│                                                     │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────┐ │
│  │  Frontend   │  │   Backend    │  │  Database  │ │
│  │ (Next.js)   │  │  (NestJS)    │  │ (Postgres) │ │
│  │ Port: 3001  │  │  Port: 3000  │  │ Port: 5432 │ │
│  └─────────────┘  └──────────────┘  └────────────┘ │
│                                                     │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────┐  │
│  │    Redis     │  │  AI Service  │  │ Voice    │  │
│  │  Port: 6379  │  │  (Optional)  │  │ Service  │  │
│  └──────────────┘  └──────────────┘  └──────────┘  │
│                                                     │
│  Network: voice-ai-network                         │
│  Volumes: postgres_data, redis_data                │
└─────────────────────────────────────────────────────┘
```

## Request Flow Example

### Booking Appointment - End to End

```
User starts voice interaction:
1. Browser connects to ws://backend:3000/ws
2. Sends: { cmd: 'start_session', patientId: 'pat-123', language: 'en' }
3. Backend creates Redis session:
   ├─ session:sess-xyz { patientId, language, startedAt }
   ├─ state:active:s-xyz { status: 'listening', step: 'greeting' }
   └─ conversation:conv-xyz { messages: [], createdAt }

4. Backend emits: { event: 'ready', sessionId: 'sess-xyz' }
5. Frontend enables microphone

6. User speaks: "I want to book appointment"
7. Frontend sends audio blob via WebSocket
8. Backend processes:
   ├─ AI transcribes: "I want to book appointment"
   ├─ Logs: conversation:conv-xyz.messages += { role: 'user', text: '...' }
   ├─ Queries: patient:prefs:pat-123 (from Redis cache)
   ├─ Generates: "Sure! What date would work for you?"
   ├─ Updates: state:active:s-xyz { step: 'collect_date' }
   └─ Sends response back

9. User says: "Next Tuesday at 2 PM"
10. Backend:
    ├─ Extracts intent/entities
    ├─ Queries PostgreSQL for available doctors
    └─ Stores: appointment:pending:apt-456 { date, time, doctor, status }

11. User confirms: "Looks good, book it"
12. Backend:
    ├─ Validates appointment is still available
    ├─ INSERT INTO appointments (...)
    ├─ INSERT INTO conversation_log (...) [full transcript]
    ├─ SEND email/SMS (via preferences)
    └─ Cleans up Redis: DELETE session, conversation, pending appointment

13. Frontend shows success and offers to restart
```

## Performance Characteristics

| Operation | Latency | Bottleneck | Optimization |
|-----------|---------|-----------|--------------|
| Session Create | <50ms | Redis write | Async handlers |
| Audio Receive | Real-time | Network | WebSocket optimized |
| Transcription | 1-3s | AI service | Streaming chunks |
| DB Lookup | 10-50ms | PostgreSQL | Redis cache layer |
| Response Generate | 1-5s | AI model | Cached context |
| Appointment Store | 30-100ms | PostgreSQL | Async commit |
| Total Turn | 5-10s | AI latency | Parallel prep |

## Security Considerations

- ✅ JWT authentication on WebSocket connections
- ✅ Rate limiting on REST endpoints
- ✅ CORS configured per domain
- ✅ Sensitive data (conversations) auto-deleted from Redis
- ✅ HTTPS/WSS enforced in production
- ✅ Database credentials in environment variables
- ✅ Input validation on all endpoints
- ⏳ GDPR compliance (data deletion, encryption)
- ⏳ Audit logging via ConversationLog entity

## Monitoring & Observability

**Health Checks:**
- Backend `/health` — Overall system
- Redis `/health/redis` — Connection + memory
- Database — Via TypeORM health module

**Logging:**
- Request latency (LatencyInterceptor)
- Conversation transcripts (ConversationLog)
- Errors + stack traces (Winston/Pino ready)

**Metrics (Ready for Prometheus):**
- Request count/latency
- Redis memory usage
- Session count
- Appointment booking success rate

---

**System ready for integration testing and deployment.**
