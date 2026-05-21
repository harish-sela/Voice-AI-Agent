import { io, Socket } from 'socket.io-client'

export type VoiceWsEvent =
  | 'init_session'
  | 'session_ready'
  | 'audio_chunk'
  | 'transcript_update'
  | 'ai_response'
  | 'latency'
  | 'error'
  | 'ping'
  | 'pong'
  | 'reconnect'

export interface InitSessionPayload {
  sessionId: string
  patientId: string
  language: string
}

export interface AudioChunkPayload {
  sessionId: string
  chunk: string
  seq: number
  timestamp: number
  mimeType: string
  isFinal?: boolean
}

export interface TranscriptUpdatePayload {
  sessionId: string
  transcript: string
  isFinal: boolean
  seq: number
}

export interface AiResponsePayload {
  sessionId: string
  response: string
  audioUrl?: string
  audioBase64?: string
  audioMimeType?: string
  seq: number
}

export interface LatencyPayload {
  sessionId: string
  event: string
  ms: number
  seq?: number
  stage?: string
  metrics?: Record<string, number>
  timestamp?: number
}

export type VoiceSocket = Socket

export function createWS(): VoiceSocket {
  const configuredUrl = process.env.NEXT_PUBLIC_WS_URL
  if (configuredUrl) {
    return io(configuredUrl, {
      transports: ['websocket'],
      path: '/socket.io',
    })
  }

  const isLocal =
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname)

  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
  const host = isLocal ? 'localhost:4000' : window.location.host

  return io(`${protocol}://${host}/ws`, {
    transports: ['websocket'],
    path: '/socket.io',
  })
}

export function sendWs<T>(socket: VoiceSocket | null, type: VoiceWsEvent, payload: T): boolean {
  if (!socket?.connected) return false
  socket.emit(type, payload)
  return true
}
