import { ConnectionManager } from './connection.manager';
import { WebsocketService } from './websocket.service';
import { WsEventType } from './websocket.events';

function socket(id = 'socket-1') {
  return {
    id,
    emit: jest.fn(),
  };
}

describe('WebsocketService', () => {
  let manager: ConnectionManager;
  let latencyLogger: { log: jest.Mock };
  let service: WebsocketService;

  beforeEach(() => {
    manager = new ConnectionManager();
    latencyLogger = { log: jest.fn() };
    service = new WebsocketService(manager, latencyLogger as any);
  });

  it('initializes a session and emits session_ready', () => {
    const client = socket();

    service.handleInitSession(client as any, {
      sessionId: 'session-1',
      patientId: 'patient-1',
      language: 'en',
    });

    expect(manager.getSession('session-1')?.patientId).toBe('patient-1');
    expect(client.emit).toHaveBeenCalledWith(WsEventType.SESSION_READY, {
      sessionId: 'session-1',
    });
  });

  it('streams transcript updates to the connected session', () => {
    const client = socket();
    manager.addConnection('session-1', client as any, 'patient-1', 'en');

    service.streamTranscript('session-1', 'hello', true, 4);

    expect(client.emit).toHaveBeenCalledWith(WsEventType.TRANSCRIPT_UPDATE, {
      sessionId: 'session-1',
      transcript: 'hello',
      isFinal: true,
      seq: 4,
    });
  });

  it('logs latency to logger and client', () => {
    const client = socket();
    manager.addConnection('session-1', client as any, 'patient-1', 'en');

    service.logLatency('session-1', 'speech_to_text', 123, 7);

    expect(latencyLogger.log).toHaveBeenCalledWith(
      expect.objectContaining({
        stage: 'speech_to_text',
        latencyMs: 123,
        sessionId: 'session-1',
        seq: 7,
      }),
    );
    expect(client.emit).toHaveBeenCalledWith(
      WsEventType.LATENCY,
      expect.objectContaining({
        sessionId: 'session-1',
        event: 'speech_to_text',
        ms: 123,
        seq: 7,
      }),
    );
  });
});
