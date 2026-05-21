import { Injectable, Inject } from '@nestjs/common';
import Redis from 'ioredis';
import {
  SessionData,
  ConversationContext,
  PatientLanguagePreference,
  ActiveConversationState,
  PendingAppointmentState,
  ConversationMessage,
} from './memory.interfaces';

// TTL constants (in seconds)
const TTL = {
  SESSION: 30 * 60, // 30 minutes
  CONVERSATION: 24 * 60 * 60, // 24 hours
  PREFERENCES: 7 * 24 * 60 * 60, // 7 days
  ACTIVE_STATE: 60 * 60, // 1 hour
  PENDING_APPOINTMENT: 2 * 60 * 60, // 2 hours
};

// Redis key prefixes
const KEYS = {
  SESSION: (id: string) => `session:${id}`,
  CONVERSATION: (id: string) => `conversation:${id}`,
  PATIENT_PREFS: (id: string) => `patient:prefs:${id}`,
  ACTIVE_STATE: (id: string) => `state:active:${id}`,
  PENDING_APPT: (id: string) => `appointment:pending:${id}`,
  PATIENT_SESSIONS: (id: string) => `patient:sessions:${id}`,
};

@Injectable()
export class RedisMemoryService {
  constructor(@Inject('REDIS_CLIENT') private redis: Redis) {}

  // ============ Session Management ============

  async createSession(sessionData: SessionData): Promise<void> {
    const key = KEYS.SESSION(sessionData.sessionId);
    const data = JSON.stringify(sessionData);
    
    // Store session with TTL
    await this.redis.setex(key, TTL.SESSION, data);
    
    // Track patient's sessions for easier retrieval
    const patientSessionsKey = KEYS.PATIENT_SESSIONS(sessionData.patientId);
    await this.redis.sadd(patientSessionsKey, sessionData.sessionId);
    await this.redis.expire(patientSessionsKey, TTL.SESSION);
  }

  async getSession(sessionId: string): Promise<SessionData | null> {
    const key = KEYS.SESSION(sessionId);
    const data = await this.redis.get(key);
    return data ? JSON.parse(data) : null;
  }

  async updateSession(sessionId: string, updates: Partial<SessionData>): Promise<void> {
    const session = await this.getSession(sessionId);
    if (!session) throw new Error('Session not found');

    const updated = { ...session, ...updates, lastActivityAt: Date.now() };
    const key = KEYS.SESSION(sessionId);
    const data = JSON.stringify(updated);
    
    // Reset TTL on update
    await this.redis.setex(key, TTL.SESSION, data);
  }

  async deleteSession(sessionId: string): Promise<void> {
    const session = await this.getSession(sessionId);
    if (session) {
      await this.redis.del(KEYS.SESSION(sessionId));
      await this.redis.srem(KEYS.PATIENT_SESSIONS(session.patientId), sessionId);
    }
  }

  async getPatientSessions(patientId: string): Promise<string[]> {
    return this.redis.smembers(KEYS.PATIENT_SESSIONS(patientId));
  }

  // ============ Conversation Context Management ============

  async createConversation(context: ConversationContext): Promise<void> {
    const key = KEYS.CONVERSATION(context.conversationId);
    const data = JSON.stringify(context);
    await this.redis.setex(key, TTL.CONVERSATION, data);
  }

  async getConversation(conversationId: string): Promise<ConversationContext | null> {
    const key = KEYS.CONVERSATION(conversationId);
    const data = await this.redis.get(key);
    return data ? JSON.parse(data) : null;
  }

  async appendMessage(conversationId: string, message: ConversationMessage): Promise<void> {
    const conversation = await this.getConversation(conversationId);
    if (!conversation) throw new Error('Conversation not found');

    conversation.messages.push(message);
    conversation.lastMessageAt = Date.now();

    const key = KEYS.CONVERSATION(conversationId);
    const data = JSON.stringify(conversation);
    
    // Reset TTL
    await this.redis.setex(key, TTL.CONVERSATION, data);
  }

  async getConversationMessages(conversationId: string): Promise<ConversationMessage[]> {
    const conversation = await this.getConversation(conversationId);
    return conversation?.messages || [];
  }

  async deleteConversation(conversationId: string): Promise<void> {
    await this.redis.del(KEYS.CONVERSATION(conversationId));
  }

  // ============ Patient Language Preferences ============

  async cachePatientPreferences(prefs: PatientLanguagePreference): Promise<void> {
    const key = KEYS.PATIENT_PREFS(prefs.patientId);
    const data = JSON.stringify(prefs);
    await this.redis.setex(key, TTL.PREFERENCES, data);
  }

  async getPatientPreferences(patientId: string): Promise<PatientLanguagePreference | null> {
    const key = KEYS.PATIENT_PREFS(patientId);
    const data = await this.redis.get(key);
    return data ? JSON.parse(data) : null;
  }

  async invalidatePatientPreferences(patientId: string): Promise<void> {
    await this.redis.del(KEYS.PATIENT_PREFS(patientId));
  }

  // ============ Active Conversation State ============

  async setActiveState(state: ActiveConversationState): Promise<void> {
    const key = KEYS.ACTIVE_STATE(state.conversationId);
    const data = JSON.stringify(state);
    await this.redis.setex(key, TTL.ACTIVE_STATE, data);
  }

  async getActiveState(conversationId: string): Promise<ActiveConversationState | null> {
    const key = KEYS.ACTIVE_STATE(conversationId);
    const data = await this.redis.get(key);
    return data ? JSON.parse(data) : null;
  }

  async updateActiveState(conversationId: string, updates: Partial<ActiveConversationState>): Promise<void> {
    const state = await this.getActiveState(conversationId);
    if (!state) throw new Error('Active state not found');

    const updated = { ...state, ...updates };
    const key = KEYS.ACTIVE_STATE(conversationId);
    const data = JSON.stringify(updated);
    await this.redis.setex(key, TTL.ACTIVE_STATE, data);
  }

  async clearActiveState(conversationId: string): Promise<void> {
    await this.redis.del(KEYS.ACTIVE_STATE(conversationId));
  }

  // ============ Pending Appointment State ============

  async setPendingAppointment(state: PendingAppointmentState): Promise<void> {
    const key = KEYS.PENDING_APPT(state.appointmentId);
    const data = JSON.stringify(state);
    await this.redis.setex(key, TTL.PENDING_APPOINTMENT, data);
  }

  async getPendingAppointment(appointmentId: string): Promise<PendingAppointmentState | null> {
    const key = KEYS.PENDING_APPT(appointmentId);
    const data = await this.redis.get(key);
    return data ? JSON.parse(data) : null;
  }

  async updatePendingAppointment(appointmentId: string, updates: Partial<PendingAppointmentState>): Promise<void> {
    const state = await this.getPendingAppointment(appointmentId);
    if (!state) throw new Error('Pending appointment not found');

    const updated = { ...state, ...updates };
    const key = KEYS.PENDING_APPT(appointmentId);
    const data = JSON.stringify(updated);
    await this.redis.setex(key, TTL.PENDING_APPOINTMENT, data);
  }

  async clearPendingAppointment(appointmentId: string): Promise<void> {
    await this.redis.del(KEYS.PENDING_APPT(appointmentId));
  }

  // ============ Utility Methods ============

  async getConnectionStatus(): Promise<string> {
    try {
      await this.redis.ping();
      return 'connected';
    } catch (e) {
      return 'disconnected';
    }
  }

  async flushAll(): Promise<void> {
    await this.redis.flushall();
  }

  async getKeysByPattern(pattern: string): Promise<string[]> {
    const keys: string[] = [];
    let cursor = '0';

    do {
      const [nextCursor, batch] = await this.redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
      cursor = nextCursor;
      keys.push(...batch);
    } while (cursor !== '0');

    return keys;
  }

  async getTTL(key: string): Promise<number> {
    return this.redis.ttl(key);
  }
}
