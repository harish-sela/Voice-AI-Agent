import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { elapsedMs, nowMs } from './latency-tracker';
import { LatencyLoggerService } from './latency-logger.service';

@Injectable()
export class LatencyInterceptor implements NestInterceptor {
  constructor(private readonly latencyLogger: LatencyLoggerService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const startedAt = nowMs();
    const http = context.switchToHttp();
    const req = http.getRequest();
    const res = http.getResponse();

    return next.handle().pipe(
      tap(() => {
        const latencyMs = elapsedMs(startedAt);
        const route = req?.url ?? 'unknown';
        res?.setHeader?.('X-Response-Latency-Ms', latencyMs.toString());

        this.latencyLogger.log({
          stage: 'http_request',
          latencyMs,
          method: req?.method,
          route,
          statusCode: res?.statusCode,
          requestId: req?.headers?.['x-request-id'],
        });
      }),
    );
  }
}
