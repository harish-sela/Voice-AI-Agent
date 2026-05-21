// Session and memory interfaces for Redis storage

export interface SessionData {
  sessionId: string;
  patientId: string;
  language: string;
  startedAt: number;
  lastActivityAt: number;
  conversationId?: string;
}

export interface ConversationContext {
  conversationId: string;
  sessionId: string;
  patientId: string;
  messages: ConversationMessage[];
  startedAt: number;
  lastMessageAt: number;
}

export interface ConversationMessage {
  role: 'user' | 'assistant' | 'system';
  text: string;
  timestamp: number;
  language?: string;
  latencyMs?: number;
}

export interface PatientLanguagePreference {
  patientId: string;
  language: string;
  allowVoiceCall: boolean;
  allowSMS: boolean;
  allowEmail: boolean;
  preferredCallTime?: string;
}

export interface ActiveConversationState {
  conversationId: string;
  patientId: string;
  status: 'recording' | 'processing' | 'responding' | 'idle';
  currentStep: string;
  metadata: Record<string, any>;
}

export interface PendingAppointmentState {
  appointmentId: string;
  patientId: string;
  doctorId?: string;
  proposedDate?: string;
  status: 'pending_confirmation' | 'pending_payment' | 'pending_selection';
  metadata: Record<string, any>;
}

export type RedisMemoryKey = SessionData | ConversationContext | PatientLanguagePreference | ActiveConversationState | PendingAppointmentState;
