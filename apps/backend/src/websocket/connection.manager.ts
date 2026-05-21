import { Injectable, Logger } from '@nestjs/common';
import { Socket } from 'socket.io';

interface SessionInfo {
  sessionId: string;
  client: Socket;
  patientId: string;
  language: string;
  connectedAt: number;
  lastSeen: number;
}

@Injectable()
export class ConnectionManager {
  private readonly logger = new Logger(ConnectionManager.name);
  private sessions = new Map<string, SessionInfo>(); // sessionId → info
  private clientToSession = new Map<string, string>(); // client.id → sessionId

  addConnection(sessionId: string, client: Socket, patientId: string, language: string) {
    this.sessions.set(sessionId, {
      sessionId,
      client,
      patientId,
      language,
      connectedAt: Date.now(),
      lastSeen: Date.now(),
    });
    this.clientToSession.set(client.id, sessionId);
    this.logger.log(`Session ${sessionId} connected (client ${client.id})`);
  }

  removeConnectionByClientId(clientId: string) {
    const sessionId = this.clientToSession.get(clientId);
    if (sessionId) {
      this.sessions.delete(sessionId);
      this.clientToSession.delete(clientId);
      this.logger.log(`Session ${sessionId} disconnected (client ${clientId})`);
    }
  }

  getSession(sessionId: string): SessionInfo | undefined {
    return this.sessions.get(sessionId);
  }

  getSessionByClientId(clientId: string): SessionInfo | undefined {
    const sessionId = this.clientToSession.get(clientId);
    return sessionId ? this.sessions.get(sessionId) : undefined;
  }

  updateLastSeen(sessionId: string) {
    const session = this.sessions.get(sessionId);
    if (session) session.lastSeen = Date.now();
  }

  allSessions(): SessionInfo[] {
    return Array.from(this.sessions.values());
  }
}
