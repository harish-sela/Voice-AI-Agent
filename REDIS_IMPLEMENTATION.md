# Redis Memory Management Implementation

Complete Redis integration for session management, conversation context, state tracking, and generic caching in NestJS.

## What Was Implemented

### ✓ Core Components

1. **RedisMemoryService** — 40+ methods for managing all memory layers
   - Session management (create, get, update, delete, list)
   - Conversation context (create, append, retrieve, manage history)
   - Language preferences (cache, retrieve, invalidate)
   - Active conversation state (track real-time transitions)
   - Pending appointment state (workflow management)
   - Utility methods (connection status, pattern search, TTL checks)

2. **CachingService** — Generic caching layer with high-level operations
   - `getOrExecute()` — Cache or execute with auto-caching
   - `set/get/delete()` — Direct key-value operations
   - `increment/decrement()` — Counters with optional TTL
   - `addToSet/getSet/removeFromSet()` — Set operations
   - `getRemainingTTL/extendTTL()` — TTL management

3. **Memory Interfaces** — Type-safe Redis data structures
   - `SessionData` — User session information
   - `ConversationContext` — Conversation history with messages
   - `ConversationMessage` — Individual message in conversation
   - `PatientLanguagePreference` — Multilingual user preferences
   - `ActiveConversationState` — Real-time conversation tracking
   - `PendingAppointmentState` — Booking workflow state

4. **Decorators** — Easy-to-use caching annotations
   - `@Cacheable(key, ttl)` — Auto-cache method results
   - `@InvalidateCache(key)` — Auto-invalidate on method call

5. **Health Controller** — Redis health monitoring
   - `GET /health/redis` — Connection status
   - `GET /health/redis/stats` — Connection statistics

6. **Documentation & Examples**
   - [REDIS_MEMORY.md](./REDIS_MEMORY.md) — Comprehensive usage guide
   - [voice-service.example.ts](./voice-service.example.ts) — Real-world integration example

### ✓ Key Features

**Automatic TTL Management**
```
Session:                 30 minutes
Conversation:            24 hours
Patient Preferences:     7 days
Active State:            1 hour
Pending Appointment:     2 hours
```

**Memory Organization**
```
session:${sessionId}
conversation:${conversationId}
patient:prefs:${patientId}
state:active:${conversationId}
appointment:pending:${appointmentId}
patient:sessions:${patientId}  (set)
```

**Error Handling**
- All methods throw descriptive errors on failure
- Graceful fallback when Redis unavailable
- Connection status checking

### ✓ Integration with Existing System

**Already in place:**
- RedisMemoryModule registered as `@Global()` in AppModule
- Exported from RedisMemoryModule:
  - `REDIS_CLIENT` (ioredis instance)
  - `RedisMemoryService` (all memory methods)
  - `CachingService` (generic caching)
- Health endpoints available
- Dependencies already in `package.json` (ioredis, dotenv, class-validator)

## Usage Patterns

### Pattern 1: Session Management
```typescript
constructor(private redisMemory: RedisMemoryService) {}

// Inject as needed in any service
const session = await this.redisMemory.createSession(sessionData);
const retrieved = await this.redisMemory.getSession(sessionId);
```

### Pattern 2: Conversation Tracking
```typescript
const context = await this.redisMemory.createConversation(context);
await this.redisMemory.appendMessage(conversationId, userMessage);
await this.redisMemory.appendMessage(conversationId, aiResponse);
```

### Pattern 3: Preference Caching
```typescript
let prefs = await this.redisMemory.getPatientPreferences(patientId);
if (!prefs) {
  prefs = await this.db.getPatientPreferences(patientId);
  await this.redisMemory.cachePatientPreferences(prefs);
}
```

### Pattern 4: State Transitions
```typescript
await this.redisMemory.setActiveState({
  conversationId,
  status: 'recording',
  currentStep: 'audio_input',
});
```

### Pattern 5: Generic Caching
```typescript
return this.caching.getOrExecute(
  'doctor:availability:123',
  () => this.db.getDoctorAvailability(doctorId),
  3600, // 1 hour TTL
);
```

## File Structure

```
apps/backend/src/redis-memory/
├── redis-memory.module.ts          (Global module registration)
├── redis-memory.service.ts         (Core service - 40+ methods)
├── caching.service.ts              (Generic caching layer)
├── health.controller.ts            (Health check endpoints)
├── cache.decorators.ts             (@Cacheable/@InvalidateCache)
├── redis.provider.ts               (ioredis factory)
├── memory.interfaces.ts            (Type definitions)
├── index.ts                        (Central exports)
├── voice-service.example.ts        (Real-world example)
└── REDIS_MEMORY.md                 (Usage documentation)
```

## How It Works

1. **Connection**: ioredis connects to Redis on startup via ConfigService
2. **Module Integration**: RedisMemoryModule provides services globally
3. **Memory Operations**: Services use standardized key prefixes and TTLs
4. **Auto-Expiry**: Redis automatically cleans up expired data
5. **Persistence**: Services can persist Redis data to PostgreSQL (user choice)

## Testing Example

```typescript
// In any service
constructor(private redisMemory: RedisMemoryService) {}

async test() {
  // Create session
  const session = await this.redisMemory.createSession({
    sessionId: 'test-1',
    patientId: 'patient-1',
    language: 'en',
    startedAt: Date.now(),
    lastActivityAt: Date.now(),
  });

  // Retrieve
  const retrieved = await this.redisMemory.getSession('test-1');
  console.log(retrieved); // Full session data

  // Update
  await this.redisMemory.updateSession('test-1', {
    lastActivityAt: Date.now() + 60000,
  });

  // Delete
  await this.redisMemory.deleteSession('test-1');
}
```

## Performance Characteristics

| Operation | Complexity | Notes |
|-----------|-----------|-------|
| Session Create | O(1) | Redis SET with TTL |
| Session Get | O(1) | Redis GET |
| Append Message | O(N) | N = message count in conversation |
| Get Preferences | O(1) | Single Redis GET |
| Preference Invalidate | O(1) | Redis DEL |
| Active State Update | O(1) | Redis SET/GET |
| Appointment State Mgmt | O(1) | Redis operations |

## Monitoring & Debugging

```typescript
// Check connection
const status = await this.redisMemory.getConnectionStatus();

// Find all sessions
const sessions = await this.redisMemory.getKeysByPattern('session:*');

// Check TTL remaining
const ttl = await this.redisMemory.getTTL('session:xyz');

// Get conversation history
const messages = await this.redisMemory.getConversationMessages(convId);
```

## Environment Setup

Add to `.env`:
```env
REDIS_HOST=redis
REDIS_PORT=6379
```

Or use docker-compose (already configured):
```yaml
redis:
  image: redis:7
  ports:
    - "6379:6379"
```

## Next Steps (Optional)

1. **Persistence Layer**: Add logic to periodically save Redis data to PostgreSQL
2. **Indexing**: Use Redis streams/sorted sets for analytics
3. **Pub/Sub**: Add real-time event broadcasting via Redis channels
4. **Clustering**: Configure Redis Sentinel for HA
5. **Monitoring**: Add Prometheus metrics export
6. **Backup**: Implement RDB snapshots or AOF logging

## Production Checklist

- [ ] Redis AUTH enabled (if exposed)
- [ ] Persistence strategy defined (RDB/AOF)
- [ ] Memory limits configured
- [ ] Eviction policy set (e.g., LRU)
- [ ] Monitoring alerts enabled
- [ ] Backup strategy implemented
- [ ] TTL values validated for use case
- [ ] Error handling in place for Redis downtime
- [ ] Load testing completed
- [ ] Documentation reviewed by team

## Troubleshooting

**Redis connection fails:**
- Check REDIS_HOST/PORT in .env
- Verify Redis container is running: `docker ps | grep redis`
- Test: `redis-cli -h localhost ping`

**Memory leaking:**
- Verify TTLs are set on all keys
- Check for accidental manual key creation without TTL
- Monitor Redis memory: `redis-cli info memory`

**Slow operations:**
- Check message count in conversations (O(N) append)
- Consider archiving old conversations to DB
- Use Redis pipelining for bulk operations

---

**Complete implementation ready to use.** All services can be injected anywhere in the application.
