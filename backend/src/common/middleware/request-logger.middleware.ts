import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { IS_TEST } from '../../config';

// One line per request with a request id the client can quote in a bug report.
@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
    private readonly logger = new Logger('HTTP');

    use(req: Request, res: Response, next: NextFunction) {
        const id = (req.headers['x-request-id'] as string) || randomUUID();
        res.setHeader('x-request-id', id);
        const started = process.hrtime.bigint();
        res.on('finish', () => {
            if (IS_TEST) return;
            const ms = Number(process.hrtime.bigint() - started) / 1e6;
            this.logger.log(`${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} ${ms.toFixed(1)}ms ${id}`);
        });
        next();
    }
}
