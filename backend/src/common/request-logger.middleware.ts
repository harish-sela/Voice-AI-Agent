import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  use(request: Request, response: Response, next: NextFunction) {
    const started = performance.now();

    response.on('finish', () => {
      console.log(
        JSON.stringify({
          level: 'info',
          message: 'request_finished',
          method: request.method,
          path: request.originalUrl,
          statusCode: response.statusCode,
          latencyMs: Math.round(performance.now() - started),
        }),
      );
    });

    next();
  }
}
