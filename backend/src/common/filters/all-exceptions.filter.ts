import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Request, Response } from 'express';
import { IS_PRODUCTION } from '../../config';

// One place that turns every error into the same JSON shape.
// The shape is a superset of what the mobile app already receives: { status, message, error, timestamp }.
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
    private readonly logger = new Logger('Exceptions');

    catch(exception: unknown, host: ArgumentsHost) {
        const ctx = host.switchToHttp();
        const response = ctx.getResponse<Response>();
        const request = ctx.getRequest<Request>();

        let status = HttpStatus.INTERNAL_SERVER_ERROR;
        let body: Record<string, any> = { message: 'Internal server error' };

        if (exception instanceof HttpException) {
            status = exception.getStatus();
            const res = exception.getResponse();
            body = typeof res === 'string' ? { message: res } : { ...(res as object) };
        } else if ((exception as any)?.name === 'MulterError' || (exception as any)?.message === 'file format is not allowed!') {
            status = HttpStatus.BAD_REQUEST;
            body = { message: (exception as Error).message };
        } else if ((exception as any)?.type === 'entity.too.large') {
            status = HttpStatus.PAYLOAD_TOO_LARGE;
            body = { message: 'Request body is too large' };
        } else if ((exception as any)?.name === 'SequelizeUniqueConstraintError') {
            status = HttpStatus.CONFLICT;
            body = { message: 'Already exists' };
        } else {
            this.logger.error(
                `${request.method} ${request.originalUrl.split('?')[0]} -> ${(exception as Error)?.message}`,
                (exception as Error)?.stack,
            );
            // never leak internals in production
            if (!IS_PRODUCTION) body = { message: 'An unexpected error occurred.', error: (exception as Error)?.message };
        }

        const retryAfter = body.retryAfter;
        delete body.retryAfter;
        if (retryAfter) response.setHeader('Retry-After', String(retryAfter));

        const message = body.message ?? 'Error';
        response.status(status).json({
            ...body,
            status,
            message,
            // older clients read `error` as the human readable text
            error: typeof body.error === 'string' && status >= 500 ? body.error : (Array.isArray(message) ? message.join(', ') : message),
            timestamp: new Date().toISOString(),
        });
    }
}
