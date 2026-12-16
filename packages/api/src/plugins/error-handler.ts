import { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { env } from '../config/env';

// Stable error codes for documentation + frontend tracing.
// See docs/ERRORS.md and openapi/openapi.yaml (components.schemas.Error).
export const ERROR_CODES: Record<number, string> = {
  400: 'ERR_VALIDATION',
  401: 'ERR_AUTH_REQUIRED',
  403: 'ERR_FORBIDDEN',
  404: 'ERR_NOT_FOUND',
  409: 'ERR_CONFLICT',
  429: 'ERR_RATE_LIMITED',
  500: 'ERR_INTERNAL',
  503: 'ERR_UNAVAILABLE'
};

function baseError(statusCode: number, message: string, requestId: string, extra: Record<string, unknown> = {}) {
  return {
    error: ERROR_CODES[statusCode] || 'ERR_UNKNOWN',
    code: ERROR_CODES[statusCode] || 'ERR_UNKNOWN',
    message,
    requestId,
    ...extra
  };
}

export function errorHandler(err: FastifyError, request: FastifyRequest, reply: FastifyReply) {
  const requestId = request.auditContext?.requestId || request.id;

  request.log.error({ err, requestId }, 'Request error');

  if (err instanceof ZodError) {
    return reply.code(400).send(baseError(400, 'Invalid request data', requestId, {
      details: err.errors.map(e => ({
        field: e.path.join('.'),
        message: e.message
      }))
    }));
  }

  if (err.validation) {
    return reply.code(400).send(baseError(400, 'Invalid request data', requestId, {
      details: err.validation.map((v: any) => ({
        field: v.instancePath.replace('/', '') || v.schemaPath,
        message: v.message
      }))
    }));
  }

  if (err.statusCode === 401) {
    return reply.code(401).send(baseError(401, err.message || 'Valid authentication required', requestId));
  }

  if (err.statusCode === 403) {
    return reply.code(403).send(baseError(403, err.message || 'Access denied', requestId));
  }

  if (err.statusCode === 404) {
    return reply.code(404).send(baseError(404, err.message || 'Resource not found', requestId));
  }

  if (err.statusCode === 409) {
    return reply.code(409).send(baseError(409, err.message || 'Conflict', requestId));
  }

  if (err.statusCode === 429) {
    return reply.code(429).send(baseError(429, 'Rate limit exceeded', requestId));
  }

  const statusCode = err.statusCode || 500;
  const message = env.NODE_ENV === 'production' && statusCode === 500
    ? 'Internal Server Error'
    : err.message;

  return reply.code(statusCode).send(baseError(statusCode, message, requestId));
}
