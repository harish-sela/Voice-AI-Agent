/**
 * Redis Memory Management
 * Central export for all Redis memory services, interfaces, and utilities
 */

export { RedisMemoryModule } from './redis-memory.module';
export { RedisMemoryService } from './redis-memory.service';
export { CachingService } from './caching.service';
export { HealthController } from './health.controller';
export { Cacheable, InvalidateCache } from './cache.decorators';

export type {
  SessionData,
  ConversationContext,
  ConversationMessage,
  PatientLanguagePreference,
  ActiveConversationState,
  PendingAppointmentState,
  RedisMemoryKey,
} from './memory.interfaces';

// Example usage (for reference/testing)
export { VoiceServiceExample } from './voice-service.example';
