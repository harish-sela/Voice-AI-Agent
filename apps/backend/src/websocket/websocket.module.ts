import { Module } from '@nestjs/common';
import { WebsocketGateway } from './websocket.gateway';
import { WebsocketService } from './websocket.service';
import { ConnectionManager } from './connection.manager';

@Module({
  providers: [WebsocketGateway, WebsocketService, ConnectionManager],
  exports: [WebsocketGateway, WebsocketService, ConnectionManager],
})
export class WebsocketModule {}
