export type LatencyStage =
  | 'speech_to_text'
  | 'language_detection'
  | 'llm_reasoning'
  | 'database'
  | 'text_to_speech'
  | 'total_response'
  | 'http_request'
  | 'websocket_event';

export interface LatencyMetric {
  stage: LatencyStage | string;
  latencyMs: number;
  sessionId?: string;
  seq?: number;
  requestId?: string;
  route?: string;
  method?: string;
  statusCode?: number;
  metadata?: Record<string, unknown>;
}

export interface LatencySummary {
  speechToTextLatencyMs?: number;
  languageDetectionLatencyMs?: number;
  llmReasoningLatencyMs?: number;
  databaseLatencyMs?: number;
  textToSpeechLatencyMs?: number;
  totalResponseLatencyMs?: number;
}
