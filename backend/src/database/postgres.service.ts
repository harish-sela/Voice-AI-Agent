import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Pool, QueryResult, QueryResultRow } from 'pg';
import { getEnv } from '../config/app-config';

@Injectable()
export class PostgresService implements OnModuleInit, OnModuleDestroy {
  private readonly pool = new Pool({
    host: getEnv('POSTGRES_HOST', '127.0.0.1'),
    port: Number(getEnv('POSTGRES_PORT', '5432')),
    user: getEnv('POSTGRES_USER', 'voiceai'),
    password: getEnv('POSTGRES_PASSWORD', 'change_me'),
    database: getEnv('POSTGRES_DB', 'voiceai_db'),
    max: 10,
  });

  async onModuleInit() {
    try {
      await this.ensureSchema();
    } catch (error) {
      console.warn(
        JSON.stringify({
          level: 'warn',
          message: 'postgres_schema_init_skipped',
          error: error instanceof Error ? error.message : 'PostgreSQL unavailable',
        }),
      );
    }
  }

  async onModuleDestroy() {
    await this.pool.end();
  }

  query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    values: unknown[] = [],
  ): Promise<QueryResult<T>> {
    return this.pool.query<T>(sql, values);
  }

  async transaction<T>(work: (client: { query: Pool['query'] }) => Promise<T>) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async health() {
    const started = performance.now();
    try {
      await this.query('SELECT 1');
      return { status: 'ok', latencyMs: Math.round(performance.now() - started) };
    } catch (error) {
      return {
        status: 'unavailable',
        latencyMs: Math.round(performance.now() - started),
        error: error instanceof Error ? error.message : 'PostgreSQL unavailable',
      };
    }
  }

  private async ensureSchema() {
    await this.query(`
      CREATE TABLE IF NOT EXISTS appointments (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL,
        doctor_id TEXT NOT NULL,
        start_time TIMESTAMPTZ NOT NULL,
        end_time TIMESTAMPTZ NOT NULL,
        status TEXT NOT NULL,
        reason TEXT,
        language TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await this.query(`
      CREATE INDEX IF NOT EXISTS idx_appointments_doctor_time
      ON appointments (doctor_id, start_time, end_time)
    `);
  }
}
