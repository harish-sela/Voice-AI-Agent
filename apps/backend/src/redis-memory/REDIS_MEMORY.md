# Redis Memory Management

Comprehensive Redis integration for session management, conversation context, and state tracking in the voice AI appointment booking system.

## Overview

The Redis memory service manages:
- **Session Management**: Temporary user session storage with 30-minute TTL
- **Conversation Context**: Full conversation history with 24-hour TTL
- **Patient Preferences**: Cached multilingual preferences with 7-day TTL
- **Active Conversation State**: Real-time conversation tracking with 1-hour TTL
- **Pending Appointment State**: In-flight appointment bookings with 2-hour TTL

## Architecture

```
RedisMemoryModule (Global)
├── REDIS_CLIENT (ioredis connection)
├── RedisMemoryService (memory management)
├── CachingService (generic caching layer)
└── @Cacheable/@InvalidateCache (decorators)
```

## Usage Examples

### Session Management

```typescript
import { RedisMemoryService } from './redis-memory/redis-memory.service';
import { SessionData } from './redis-memory/memory.interfaces';

export class VoiceGateway {
  constructor(private redisMemory: RedisMemoryService) {}

  async handleConnection(client: Socket) {
    const sessionData: SessionData = {
      sessionId: generateUUID(),
      patientId: client.data.patientId,
      language: 'en',
      startedAt: Date.now(),
      lastActivityAt: Date.now(),
    };
    
    // Create session (30-minute TTL)
    await this.redisMemory.createSession(sessionData);
    
    // Get session
    const session = await this.redisMemory.getSession(sessionData.sessionId);
    
    // Update activity
    await this.redisMemory.updateSession(sessionData.sessionId, {
      lastActivityAt: Date.now(),
    });
    
    // Get all sessions for patient
    const sessions = await this.redisMemory.getPatientSessions(client.data.patientId);
  }
}
```

### Conversation Context

```typescript
import { ConversationContext, ConversationMessage } from './redis-memory/memory.interfaces';

export class ConversationService {
  constructor(private redisMemory: RedisMemoryService) {}

  async initializeConversation(patientId: string, sessionId: string) {
    const context: ConversationContext = {
      conversationId: generateUUID(),
      sessionId,
      patientId,
      messages: [],
      startedAt: Date.now(),
      lastMessageAt: Date.now(),
    };
    
    // Create conversation (24-hour TTL)
    await this.redisMemory.createConversation(context);
    return context;
  }

  async addUserMessage(conversationId: string, text: string) {
    const message: ConversationMessage = {
      role: 'user',
      text,
      timestamp: Date.now(),
    };
    
    // Append message (updates TTL)
    await this.redisMemory.appendMessage(conversationId, message);
  }

  async addAssistantResponse(conversationId: string, text: string, latencyMs: number) {
    const message: ConversationMessage = {
      role: 'assistant',
      text,
      timestamp: Date.now(),
      latencyMs,
    };
    
    await this.redisMemory.appendMessage(conversationId, message);
  }

  async getFullConversation(conversationId: string) {
    return this.redisMemory.getConversation(conversationId);
  }
}
```

### Patient Preferences

```typescript
export class PatientService {
  constructor(
    private redisMemory: RedisMemoryService,
    private db: TypeOrmService,
  ) {}

  async getPatientPreferences(patientId: string) {
    // Try cache first
    let prefs = await this.redisMemory.getPatientPreferences(patientId);
    
    if (!prefs) {
      // Fetch from DB and cache (7-day TTL)
      prefs = await this.db.patientPreference.findOne(patientId);
      if (prefs) {
        await this.redisMemory.cachePatientPreferences(prefs);
      }
    }
    
    return prefs;
  }

  async updatePatientPreferences(patientId: string, updates: Partial<PatientLanguagePreference>) {
    // Update DB
    await this.db.patientPreference.update(patientId, updates);
    
    // Invalidate cache
    await this.redisMemory.invalidatePatientPreferences(patientId);
  }
}
```

### Active Conversation State

```typescript
export class StateService {
  constructor(private redisMemory: RedisMemoryService) {}

  async setRecordingState(conversationId: string) {
    const state: ActiveConversationState = {
      conversationId,
      patientId: '', // set from context
      status: 'recording',
      currentStep: 'audio_input',
      metadata: { recordingStart: Date.now() },
    };
    
    await this.redisMemory.setActiveState(state);
  }

  async transitionToProcessing(conversationId: string) {
    await this.redisMemory.updateActiveState(conversationId, {
      status: 'processing',
      currentStep: 'transcription',
    });
  }

  async transitionToResponding(conversationId: string) {
    await this.redisMemory.updateActiveState(conversationId, {
      status: 'responding',
      currentStep: 'ai_synthesis',
    });
  }

  async clearState(conversationId: string) {
    await this.redisMemory.clearActiveState(conversationId);
  }
}
```

### Pending Appointment State

```typescript
export class AppointmentBookingService {
  constructor(private redisMemory: RedisMemoryService) {}

  async startBookingFlow(appointmentId: string, patientId: string) {
    const state: PendingAppointmentState = {
      appointmentId,
      patientId,
      status: 'pending_selection',
      metadata: {
        flowStart: Date.now(),
        options: [],
      },
    };
    
    // Store state (2-hour TTL)
    await this.redisMemory.setPendingAppointment(state);
  }

  async updateBookingSelection(appointmentId: string, doctorId: string, date: string) {
    await this.redisMemory.updatePendingAppointment(appointmentId, {
      doctorId,
      proposedDate: date,
      status: 'pending_confirmation',
      metadata: { doctorSelected: Date.now() },
    });
  }

  async confirmAppointment(appointmentId: string) {
    // Save to DB
    await this.db.appointment.save(appointmentId);
    
    // Clear pending state
    await this.redisMemory.clearPendingAppointment(appointmentId);
  }

  async abortBooking(appointmentId: string) {
    await this.redisMemory.clearPendingAppointment(appointmentId);
  }
}
```

### Generic Caching Service

```typescript
export class ExpensiveQueryService {
  constructor(private caching: CachingService) {}

  async getDoctorAvailability(doctorId: string) {
    // Auto cache result for 1 hour
    return this.caching.getOrExecute(
      `doctor:availability:${doctorId}`,
      () => this.db.getDoctorSchedule(doctorId),
      3600, // 1 hour TTL
    );
  }

  // Or use decorator
  @Cacheable('doctor:details', 86400) // 24 hours
  async getDoctorDetails(doctorId: string) {
    return this.db.getDoctor(doctorId);
  }
}
```

### Counter and Set Operations

```typescript
export class AnalyticsService {
  constructor(private caching: CachingService) {}

  async trackConversationStart(patientId: string) {
    // Increment counter (TTL: 24 hours)
    await this.caching.increment(`analytics:conversations:${patientId}`, 86400);
  }

  async addPatientToSegment(segmentId: string, patientId: string) {
    // Add to set
    await this.caching.addToSet(`segment:${segmentId}`, patientId);
  }

  async isPatientInSegment(segmentId: string, patientId: string): Promise<boolean> {
    return this.caching.isInSet(`segment:${segmentId}`, patientId);
  }

  async getSegmentMembers(segmentId: string): Promise<string[]> {
    return this.caching.getSet(`segment:${segmentId}`);
  }
}
```

## Key Features

### Automatic TTL Management

Each data type has a predefined TTL:
- **Session**: 30 minutes (active session tracking)
- **Conversation**: 24 hours (persistent context for follow-ups)
- **Preferences**: 7 days (minimize DB hits)
- **Active State**: 1 hour (real-time conversation state)
- **Pending Appointment**: 2 hours (booking workflow)

### Memory Prefixes

All keys use prefixes for organization:
```
session:${sessionId}                    → SessionData
conversation:${conversationId}          → ConversationContext
patient:prefs:${patientId}             → PatientLanguagePreference
state:active:${conversationId}         → ActiveConversationState
appointment:pending:${appointmentId}   → PendingAppointmentState
patient:sessions:${patientId}          → Set of session IDs
```

### Connection Status Check

```typescript
const status = await this.redisMemory.getConnectionStatus();
console.log(status); // 'connected' or 'disconnected'
```

## Error Handling

All methods throw descriptive errors:
```typescript
try {
  await this.redisMemory.getPendingAppointment('invalid-id');
} catch (e) {
  // Error: Pending appointment not found
}
```

## Best Practices

1. **Session TTL**: Keep short (30min) to avoid stale data
2. **Preferences Caching**: Long TTL (7d) with invalidation on update
3. **Conversation Cleanup**: Persist to DB before TTL expiry for audit trail
4. **State Transitions**: Track state status for debugging
5. **Fallback Logic**: Handle Redis unavailability gracefully

## Performance Tips

- Batch operations where possible (use Redis pipelines)
- Cache database queries with CachingService
- Use decorators for transparent caching
- Monitor TTL expirations to see data age
- Use Redis monitoring for slow operations

## Debugging

```typescript
// Get all keys matching pattern
const keys = await this.redisMemory.getKeysByPattern('session:*');

// Check remaining TTL
const ttl = await this.redisMemory.getTTL(`session:${sessionId}`);
console.log(`Expires in ${ttl} seconds`);

// Flush all data (dev only)
await this.redisMemory.flushAll();
```

## Environment Config

In `.env`:
```env
REDIS_HOST=redis
REDIS_PORT=6379
```

In Docker:
```yaml
redis:
  image: redis:7
  ports:
    - "6379:6379"
```
