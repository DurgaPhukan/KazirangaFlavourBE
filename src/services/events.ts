import type { ServerResponse } from 'http';

/**
 * In-process live-event hub (Server-Sent Events).
 * NOTE: works for a single server instance. When scaling to several instances,
 * back this with Redis pub/sub (publish in `emitTo`, subscribe and fan out locally).
 */
const clients = new Map<string, Set<ServerResponse>>();

const key = (userId: string) => `u:${userId}`;
const ADMINS = 'role:admin';

export const subscribe = (res: ServerResponse, userId: string, role: string) => {
  const keys = [key(userId), ...(role === 'admin' ? [ADMINS] : [])];
  for (const k of keys) {
    if (!clients.has(k)) clients.set(k, new Set());
    clients.get(k)!.add(res);
  }
  return () => {
    for (const k of keys) {
      clients.get(k)?.delete(res);
      if (!clients.get(k)?.size) clients.delete(k);
    }
  };
};

export interface LiveEvent {
  type: 'order:new' | 'order:updated' | 'notification';
  orderId?: string; // Mongo _id
  orderNumber?: string;
  status?: string;
  message?: string;
  title?: string;
  kind?: string;
  actionUrl?: string;
}

/** Push an event to specific users and (optionally) all admins. */
export const emitTo = (event: LiveEvent, userIds: string[], toAdmins = true) => {
  const targets = new Set<ServerResponse>();
  for (const id of userIds) clients.get(key(id))?.forEach((r) => targets.add(r));
  if (toAdmins) clients.get(ADMINS)?.forEach((r) => targets.add(r));
  const payload = `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
  targets.forEach((r) => {
    try { r.write(payload); } catch { /* client gone; cleanup happens on close */ }
  });
};

export const heartbeat = () => {
  clients.forEach((set) => set.forEach((r) => { try { r.write(': ping\n\n'); } catch { /* ignore */ } }));
};
setInterval(heartbeat, 25_000).unref();
