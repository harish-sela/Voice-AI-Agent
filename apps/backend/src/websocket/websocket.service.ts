import { Injectable, Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import {
  WsEventType,
  InitSessionPayload,
  AudioChunkPayload,
  TranscriptUpdatePayload,
  AiResponsePayload,
  LatencyPayload,
  ReconnectPayload,
} from './websocket.events';
import { ConnectionManager } from './connection.manager';
import { LatencyLoggerService } from '../latency/latency-logger.service';

@Injectable()
export class WebsocketService {
  private readonly logger = new Logger(WebsocketService.name);

  constructor(
    private readonly connectionManager: ConnectionManager,
    private readonly latencyLogger: LatencyLoggerService,
  ) {}

  handleInitSession(client: Socket, payload: InitSessionPayload) {
    this.connectionManager.addConnection(
      payload.sessionId,
      client,
      payload.patientId,
      payload.language,
    );
    client.emit(WsEventType.SESSION_READY, { sessionId: payload.sessionId });
    this.logger.log(`Session initialized: ${payload.sessionId}`);
  }

  handleAudioChunk(client: Socket, payload: AudioChunkPayload) {
    // Forward to AI pipeline (stub)
    this.logger.debug(`Audio chunk received for session ${payload.sessionId}, seq=${payload.seq}`);
    if (payload.timestamp) {
      this.logLatency(
        payload.sessionId,
        'audio_chunk_received',
        Date.now() - payload.timestamp,
        payload.seq,
        'websocket_event',
      );
    }
    // Here, you would push to a queue or process audio
  }

  handleReconnect(client: Socket, payload: ReconnectPayload) {
    // Restore session
    const session = this.connectionManager.getSession(payload.sessionId);
    if (session) {
      this.connectionManager.addConnection(
        payload.sessionId,
        client,
        session.patientId,
        session.language,
      );
      client.emit(WsEventType.SESSION_READY, { sessionId: payload.sessionId });
      this.logger.log(`Session reconnected: ${payload.sessionId}`);
    } else {
      client.emit(WsEventType.ERROR, { message: 'Session not found' });
    }
  }

  streamTranscript(sessionId: string, transcript: string, isFinal: boolean, seq: number) {
    const session = this.connectionManager.getSession(sessionId);
    if (session) {
      session.client.emit(WsEventType.TRANSCRIPT_UPDATE, {
        sessionId,
        transcript,
        isFinal,
        seq,
      } as TranscriptUpdatePayload);
    }
  }

  streamAiResponse(sessionId: string, response: string, audioUrl: string | undefined, seq: number) {
    const session = this.connectionManager.getSession(sessionId);
    if (session) {
      session.client.emit(WsEventType.AI_RESPONSE, {
        sessionId,
        response,
        audioUrl,
        seq,
      } as AiResponsePayload);
    }
  }

  logLatency(
    sessionId: string,
    event: string,
    ms: number,
    seq?: number,
    stage = event,
    metrics?: Record<string, number>,
  ) {
    this.latencyLogger.log({
      stage,
      latencyMs: ms,
      sessionId,
      seq,
      metadata: {
        event,
        metrics,
      },
    });

    const session = this.connectionManager.getSession(sessionId);
    if (session) {
      session.client.emit(WsEventType.LATENCY, {
        sessionId,
        event,
        ms,
        seq,
        stage,
        metrics,
        timestamp: Date.now(),
      } as LatencyPayload);
    }
  }
}
