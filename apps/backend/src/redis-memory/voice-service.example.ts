import { Injectable } from '@nestjs/common';
import { RedisMemoryService } from '../redis-memory/redis-memory.service';
import { 
  SessionData,
  ConversationContext,
  ActiveConversationState,
  ConversationMessage,
} from '../redis-memory/memory.interfaces';

/**
 * Example voice service showing Redis memory integration
 * Demonstrates session management, conversation tracking, and state management
 */
@Injectable()
export class VoiceServiceExample {
  constructor(private redisMemory: RedisMemoryService) {}

  /**
   * Initialize a new voice session
   */
  async initializeSession(patientId: string, language: string = 'en'): Promise<SessionData> {
    const sessionData: SessionData = {
      sessionId: this.generateId(),
      patientId,
      language,
      startedAt: Date.now(),
      lastActivityAt: Date.now(),
    };

    await this.redisMemory.createSession(sessionData);
    console.log(`[Session] Created ${sessionData.sessionId} for patient ${patientId}`);

    return sessionData;
  }

  /**
   * Start a conversation within a session
   */
  async startConversation(sessionId: string): Promise<ConversationContext> {
    const session = await this.redisMemory.getSession(sessionId);
    if (!session) throw new Error('Session not found');

    const context: ConversationContext = {
      conversationId: this.generateId(),
      sessionId,
      patientId: session.patientId,
      messages: [],
      startedAt: Date.now(),
      lastMessageAt: Date.now(),
    };

    await this.redisMemory.createConversation(context);
    
    // Update session with conversation reference
    await this.redisMemory.updateSession(sessionId, { conversationId: context.conversationId });
    console.log(`[Conversation] Started ${context.conversationId} in session ${sessionId}`);

    return context;
  }

  /**
   * Process user voice input (transcribed to text)
   */
  async processUserInput(conversationId: string, transcript: string, language: string): Promise<void> {
    const message: ConversationMessage = {
      role: 'user',
      text: transcript,
      timestamp: Date.now(),
      language,
    };

    await this.redisMemory.appendMessage(conversationId, message);
    console.log(`[Message] User: "${transcript.substring(0, 50)}..."`);
  }

  /**
   * Send AI response and track latency
   */
  async sendAIResponse(
    conversationId: string,
    responseText: string,
    latencyMs: number,
    language: string,
  ): Promise<void> {
    const message: ConversationMessage = {
      role: 'assistant',
      text: responseText,
      timestamp: Date.now(),
      language,
      latencyMs,
    };

    await this.redisMemory.appendMessage(conversationId, message);
    console.log(`[Message] AI (${latencyMs}ms): "${responseText.substring(0, 50)}..."`);
  }

  /**
   * Track conversation state transitions
   */
  async transitionState(
    conversationId: string,
    patientId: string,
    newStatus: 'recording' | 'processing' | 'responding' | 'idle',
    step: string,
  ): Promise<void> {
    const existing = await this.redisMemory.getActiveState(conversationId);
    const state: ActiveConversationState = existing || {
      conversationId,
      patientId,
      status: 'idle',
      currentStep: 'init',
      metadata: {},
    };

    state.status = newStatus;
    state.currentStep = step;
    state.metadata.lastTransition = Date.now();

    await this.redisMemory.setActiveState(state);
    console.log(`[State] ${conversationId}: ${newStatus} → ${step}`);
  }

  /**
   * End session and clean up
   */
  async endSession(sessionId: string): Promise<void> {
    const session = await this.redisMemory.getSession(sessionId);
    if (!session) return;

    // Clean up related conversation if exists
    if (session.conversationId) {
      await this.redisMemory.clearActiveState(session.conversationId);
      
      // In production, you would persist conversation to database here
      const conv = await this.redisMemory.getConversation(session.conversationId);
      if (conv) {
        console.log(`[Cleanup] Persisting ${conv.messages.length} messages to DB`);
        // await this.db.saveConversationLog(conv);
      }

      await this.redisMemory.deleteConversation(session.conversationId);
    }

    await this.redisMemory.deleteSession(sessionId);
    console.log(`[Session] Ended ${sessionId}`);
  }

  /**
   * Get session summary for debugging
   */
  async getSessionSummary(sessionId: string): Promise<any> {
    const session = await this.redisMemory.getSession(sessionId);
    if (!session) return null;

    const conv = session.conversationId 
      ? await this.redisMemory.getConversation(session.conversationId)
      : null;

    const state = session.conversationId
      ? await this.redisMemory.getActiveState(session.conversationId)
      : null;

    return {
      session,
      conversation: conv ? {
        id: conv.conversationId,
        messageCount: conv.messages.length,
        duration: conv.lastMessageAt - conv.startedAt,
      } : null,
      activeState: state,
      ttl: await this.redisMemory.getTTL(`session:${sessionId}`),
    };
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(7)}`;
  }
}
