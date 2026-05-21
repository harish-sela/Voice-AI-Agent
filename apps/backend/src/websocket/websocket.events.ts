export enum WsEventType {
  // Client → Server
  INIT_SESSION = 'init_session',
  AUDIO_CHUNK = 'audio_chunk',
  RECONNECT = 'reconnect',
  // Server → Client
  SESSION_READY = 'session_ready',
  TRANSCRIPT_UPDATE = 'transcript_update',
  AI_RESPONSE = 'ai_response',
  LATENCY = 'latency',
  ERROR = 'error',
  // Bidirectional
  PING = 'ping',
  PONG = 'pong',
}

export interface InitSessionPayload {
  sessionId: string;
  patientId: string;
  language: string;
}

export interface AudioChunkPayload {
  sessionId: string;
  chunk: Buffer | string; // base64 or binary
  seq: number;
  timestamp: number;
}

export interface TranscriptUpdatePayload {
  sessionId: string;
  transcript: string;
  isFinal: boolean;
  seq: number;
}

export interface AiResponsePayload {
  sessionId: string;
  response: string;
  audioUrl?: string;
  seq: number;
}

export interface LatencyPayload {
  sessionId: string;
  event: string;
  ms: number;
  seq?: number;
  stage?: string;
  metrics?: Record<string, number>;
  timestamp?: number;
}

export interface ReconnectPayload {
  sessionId: string;
}
