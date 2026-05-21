import { Logger as TypeOrmLogger, QueryRunner } from 'typeorm';

export class DatabaseLatencyLogger implements TypeOrmLogger {
  logQuery(query: string, parameters?: any[], _queryRunner?: QueryRunner): void {
    console.log(
      '[latency]',
      JSON.stringify({
        event: 'database_query',
        stage: 'database',
        query,
        parametersCount: parameters?.length ?? 0,
      }),
    );
  }

  logQueryError(error: string | Error, query: string, parameters?: any[], _queryRunner?: QueryRunner): void {
    console.error(
      '[latency]',
      JSON.stringify({
        event: 'database_query_error',
        stage: 'database',
        error: error instanceof Error ? error.message : error,
        query,
        parametersCount: parameters?.length ?? 0,
      }),
    );
  }

  logQuerySlow(time: number, query: string, parameters?: any[], _queryRunner?: QueryRunner): void {
    console.log(
      '[latency]',
      JSON.stringify({
        event: 'latency_metric',
        stage: 'database',
        latencyMs: time,
        query,
        parametersCount: parameters?.length ?? 0,
      }),
    );
  }

  logSchemaBuild(message: string): void {
    console.log(message);
  }

  logMigration(message: string): void {
    console.log(message);
  }

  log(level: 'log' | 'info' | 'warn', message: any): void {
    if (level === 'warn') {
      console.warn(message);
      return;
    }
    console.log(message);
  }
}
