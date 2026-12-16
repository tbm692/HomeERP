import { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { env } from '../config/env';

export function errorHandler(err: FastifyError, request: FastifyRequest, reply: FastifyReply) {
  const requestId = request.auditContext?.requestId || request.id;
  
  request.log.error({ err, requestId }, 'Request error');

  if (err instanceof ZodError) {
    return reply.code(400).send({
      error: 'Validation Error',
      message: 'Invalid request data',
      details: err.errors.map(e => ({
        field: e.path.join('.'),
        message: e.message
      })),
      requestId
    });
  }

  if (err.validation) {
    return reply.code(400).send({
      error: 'Validation Error',
      message: 'Invalid request data',
      details: err.validation.map((v: any) => ({
        field: v.instancePath.replace('/', '') || v.schemaPath,
        message: v.message
      })),
      requestId
    });
  }

  if (err.statusCode === 401) {
    return reply.code(401).send({
      error: 'Unauthorized',
      message: err.message || 'Authentication required',
      requestId
    });
  }

  if (err.statusCode === 403) {
    return reply.code(403).send({
      error: 'Forbidden',
      message: err.message || 'Access denied',
      requestId
    });
  }

  if (err.statusCode === 404) {
    return reply.code(404).send({
      error: 'Not Found',
      message: err.message || 'Resource not found',
      requestId
    });
  }

  if (err.statusCode === 429) {
    return reply.code(429).send({
      error: 'Too Many Requests',
      message: 'Rate limit exceeded',
      requestId
    });
  }

  const statusCode = err.statusCode || 500;
  const message = env.NODE_ENV === 'production' && statusCode === 500
    ? 'Internal Server Error'
    : err.message;

  return reply.code(statusCode).send({
    error: statusCode === 500 ? 'Internal Server Error' : 'Error',
    message,
    requestId
  });
}