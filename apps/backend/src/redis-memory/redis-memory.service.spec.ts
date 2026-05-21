import { RedisMemoryService } from './redis-memory.service';

function redisMock() {
  const store = new Map<string, string>();
  const sets = new Map<string, Set<string>>();

  return {
    setex: jest.fn(async (key: string, _ttl: number, value: string) => {
      store.set(key, value);
      return 'OK';
    }),
    get: jest.fn(async (key: string) => store.get(key) ?? null),
    del: jest.fn(async (key: string) => {
      store.delete(key);
      return 1;
    }),
    sadd: jest.fn(async (key: string, value: string) => {
      const set = sets.get(key) ?? new Set<string>();
      set.add(value);
      sets.set(key, set);
      return 1;
    }),
    expire: jest.fn(async () => 1),
    srem: jest.fn(async (key: string, value: string) => {
      sets.get(key)?.delete(value);
      return 1;
    }),
    smembers: jest.fn(async (key: string) => Array.from(sets.get(key) ?? [])),
    ping: jest.fn(async () => 'PONG'),
    flushall: jest.fn(async () => {
      store.clear();
      sets.clear();
    }),
    keys: jest.fn(async () => Array.from(store.keys())),
    scan: jest.fn(async () => ['0', Array.from(store.keys())]),
    ttl: jest.fn(async () => 60),
  };
}

describe('RedisMemoryService', () => {
  it('creates, reads, and updates session memory', async () => {
    const redis = redisMock();
    const service = new RedisMemoryService(redis as any);

    await service.createSession({
      sessionId: 'session-1',
      patientId: 'patient-1',
      language: 'en',
      startedAt: 1,
      lastActivityAt: 1,
    });

    await expect(service.getSession('session-1')).resolves.toMatchObject({
      sessionId: 'session-1',
      patientId: 'patient-1',
    });

    await service.updateSession('session-1', { language: 'hi' });

    await expect(service.getSession('session-1')).resolves.toMatchObject({
      language: 'hi',
    });
    await expect(service.getPatientSessions('patient-1')).resolves.toEqual(['session-1']);
  });

  it('appends conversation messages and preserves order', async () => {
    const redis = redisMock();
    const service = new RedisMemoryService(redis as any);

    await service.createConversation({
      conversationId: 'conversation-1',
      patientId: 'patient-1',
      sessionId: 'session-1',
      messages: [],
      startedAt: 1,
      lastMessageAt: 1,
    });

    await service.appendMessage('conversation-1', {
      role: 'user',
      text: 'hello',
      timestamp: 2,
    });
    await service.appendMessage('conversation-1', {
      role: 'assistant',
      text: 'hi',
      timestamp: 3,
    });

    await expect(service.getConversationMessages('conversation-1')).resolves.toEqual([
      expect.objectContaining({ text: 'hello' }),
      expect.objectContaining({ text: 'hi' }),
    ]);
  });

  it('reports redis connection status', async () => {
    const redis = redisMock();
    const service = new RedisMemoryService(redis as any);

    await expect(service.getConnectionStatus()).resolves.toBe('connected');

    redis.ping.mockRejectedValueOnce(new Error('down'));
    await expect(service.getConnectionStatus()).resolves.toBe('disconnected');
  });
});
