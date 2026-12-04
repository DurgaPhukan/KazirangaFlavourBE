import type { FastifyInstance } from 'fastify';
import { subscribe } from '../services/events.js';
import { config } from '../config/index.js';

/** Live updates via Server-Sent Events. EventSource can't send headers, so the JWT comes in the query string. */
export default async function eventRoutes(fastify: FastifyInstance) {
  fastify.get('/', { schema: { hide: true } }, async (request, reply) => {
    const { token } = request.query as { token?: string };
    let user: { id: string; role: string };
    try {
      user = fastify.jwt.verify(token || '') as { id: string; role: string };
    } catch {
      return reply.status(401).send({ success: false, message: 'Authentication required' });
    }

    const origin = request.headers.origin;
    const allowed = Array.isArray(config.cors.origin) ? config.cors.origin : [config.cors.origin];
    reply.hijack();
    const res = reply.raw;
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      ...(origin && allowed.includes(origin) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}),
    });
    res.write('retry: 3000\n: connected\n\n');
    const unsubscribe = subscribe(res, user.id, user.role);
    request.raw.on('close', unsubscribe);
  });
}
