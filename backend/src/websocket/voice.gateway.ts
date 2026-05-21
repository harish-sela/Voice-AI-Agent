import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { AiOrchestratorService } from '../ai-orchestrator/ai-orchestrator.service';
import type {
  VoiceAudioRequestDto,
  VoiceTranscriptRequestDto,
} from '../ai-orchestrator/dto/voice-request.dto';

@WebSocketGateway({
  path: '/ws',
  cors: {
    origin: (process.env.CORS_ORIGIN ?? 'http://localhost:3000')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    credentials: true,
  },
})
export class VoiceGateway implements OnGatewayConnection, OnGatewayDisconnect {
  constructor(private readonly orchestrator: AiOrchestratorService) {}

  @WebSocketServer()
  server!: Server;

  handleConnection(client: Socket) {
    client.emit('ready', { status: 'ok', clientId: client.id });
  }

  handleDisconnect(client: Socket) {
    console.log(
      JSON.stringify({
        level: 'info',
        message: 'websocket_disconnected',
        clientId: client.id,
      }),
    );
  }

  @SubscribeMessage('ping')
  handlePing(@MessageBody() payload: unknown, @ConnectedSocket() client: Socket) {
    client.emit('pong', {
      payload,
      timestamp: new Date().toISOString(),
    });
  }

  @SubscribeMessage('transcript')
  async handleTranscript(
    @MessageBody() payload: VoiceTranscriptRequestDto,
    @ConnectedSocket() client: Socket,
  ) {
    client.emit('ai:start', { sessionId: payload.sessionId });
    try {
      const result = await this.orchestrator.handleTranscript(payload);
      for (const chunk of this.chunkText(result.responseText)) {
        client.emit('ai:response:chunk', {
          sessionId: result.sessionId,
          text: chunk,
        });
      }
      if (result.tts?.audioUrl) {
        await this.emitAudioChunks(client, result.sessionId, result.tts.audioUrl);
      }
      client.emit('ai:tts', {
        sessionId: result.sessionId,
        tts: result.tts,
      });
      client.emit('ai:done', result);
    } catch (error) {
      client.emit('ai:error', {
        sessionId: payload?.sessionId,
        message: error instanceof Error ? error.message : 'AI orchestration failed',
      });
    }
  }

  @SubscribeMessage('audio')
  async handleAudio(
    @MessageBody() payload: VoiceAudioRequestDto,
    @ConnectedSocket() client: Socket,
  ) {
    client.emit('ai:start', { sessionId: payload.sessionId });
    try {
      const result = await this.orchestrator.handleAudio(payload);
      for (const chunk of this.chunkText(result.responseText)) {
        client.emit('ai:response:chunk', {
          sessionId: result.sessionId,
          text: chunk,
        });
      }
      if (result.tts?.audioUrl) {
        await this.emitAudioChunks(client, result.sessionId, result.tts.audioUrl);
      }
      client.emit('ai:tts', {
        sessionId: result.sessionId,
        tts: result.tts,
      });
      client.emit('ai:done', result);
    } catch (error) {
      client.emit('ai:error', {
        sessionId: payload?.sessionId,
        message: error instanceof Error ? error.message : 'AI orchestration failed',
      });
    }
  }

  private chunkText(text: string) {
    const words = text.split(/(\s+)/);
    const chunks: string[] = [];
    let current = '';
    for (const word of words) {
      if ((current + word).length > 48 && current) {
        chunks.push(current);
        current = '';
      }
      current += word;
    }
    if (current) chunks.push(current);
    return chunks;
  }

  private async emitAudioChunks(client: Socket, sessionId: string, audioUrl: string) {
    const response = await fetch(audioUrl);
    if (!response.ok) return;
    const bytes = Buffer.from(await response.arrayBuffer());
    const chunkSize = 24 * 1024;
    for (let index = 0; index < bytes.length; index += chunkSize) {
      client.emit('ai:tts:chunk', {
        sessionId,
        audioBase64: bytes.subarray(index, index + chunkSize).toString('base64'),
        index: Math.floor(index / chunkSize),
      });
    }
  }
}
