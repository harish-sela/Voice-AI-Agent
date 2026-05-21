import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Injectable, Logger } from '@nestjs/common';
import { WebsocketService } from './websocket.service';
import { ConnectionManager } from './connection.manager';
import {
  WsEventType,
  InitSessionPayload,
  AudioChunkPayload,
  ReconnectPayload,
} from './websocket.events';

function getWsCorsOrigins(): string[] | string {
  const configured = process.env.CORS_ORIGINS ?? process.env.CORS_ORIGIN;
  if (!configured) return '*';

  const origins = configured
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return origins.includes('*') ? '*' : origins;
}

@WebSocketGateway({ namespace: '/ws', cors: { origin: getWsCorsOrigins(), credentials: true } })
@Injectable()
export class WebsocketGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;
  private readonly logger = new Logger(WebsocketGateway.name);

  constructor(
    private readonly wsService: WebsocketService,
    private readonly connectionManager: ConnectionManager,
  ) {}

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
    // Optionally, send a ping or handshake
    client.emit(WsEventType.PONG, { ts: Date.now() });
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    this.connectionManager.removeConnectionByClientId(client.id);
  }

  @SubscribeMessage(WsEventType.INIT_SESSION)
  handleInitSession(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: InitSessionPayload,
  ) {
    this.wsService.handleInitSession(client, payload);
  }

  @SubscribeMessage(WsEventType.AUDIO_CHUNK)
  handleAudioChunk(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: AudioChunkPayload,
  ) {
    this.wsService.handleAudioChunk(client, payload);
  }

  @SubscribeMessage(WsEventType.RECONNECT)
  handleReconnect(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: ReconnectPayload,
  ) {
    this.wsService.handleReconnect(client, payload);
  }

  @SubscribeMessage(WsEventType.PING)
  handlePing(@ConnectedSocket() client: Socket) {
    client.emit(WsEventType.PONG, { ts: Date.now() });
  }
}
