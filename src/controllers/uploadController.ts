import type { FastifyRequest, FastifyReply } from 'fastify';
import { mkdir, writeFile } from 'fs/promises';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { nanoid } from 'nanoid';
import { config } from '../config/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
// Same folder app.ts serves under /uploads/
/** Product photos never need more than this, whatever MAX_FILE_SIZE allows elsewhere. */
const MAX_IMAGE_BYTES = Math.min(config.upload.maxFileSize, 5 * 1024 * 1024);
const UPLOAD_ROOT = join(__dirname, '..', '..', 'uploads');

/** Identify the real image type from its first bytes; the client-supplied mimetype/extension is never trusted. */
const sniff = (b: Buffer): { ext: string } | null => {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg' };
  if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: 'png' };
  if (b.length > 12 && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return { ext: 'webp' };
  if (b.length > 12 && (b.subarray(0, 6).toString() === 'GIF87a' || b.subarray(0, 6).toString() === 'GIF89a')) return { ext: 'gif' };
  return null;
};

/** POST /vendor/upload-image — one image per request (multipart field "file"); returns its public URL. */
export const uploadImage = async (request: FastifyRequest, reply: FastifyReply) => {
  let buffer: Buffer;
  try {
    const part = await request.file({ limits: { fileSize: MAX_IMAGE_BYTES } });
    if (!part) return reply.status(400).send({ success: false, message: 'No file received' });
    buffer = await part.toBuffer();
    // the stream is cut at the limit instead of failing, so a truncated file means it was too big
    if (part.file.truncated) throw Object.assign(new Error('too large'), { code: 'FST_REQ_FILE_TOO_LARGE' });
  } catch (err: any) {
    if (err?.code === 'FST_REQ_FILE_TOO_LARGE') {
      return reply.status(413).send({ success: false, message: `Image is too large (max ${Math.round(MAX_IMAGE_BYTES / 1024 / 1024)} MB)` });
    }
    return reply.status(400).send({ success: false, message: 'Could not read the uploaded file' });
  }

  const kind = sniff(buffer);
  if (!kind) return reply.status(400).send({ success: false, message: 'Only JPG, PNG, WebP or GIF images are allowed' });

  await mkdir(UPLOAD_ROOT, { recursive: true });
  const name = `${Date.now()}-${nanoid(10)}.${kind.ext}`;
  await writeFile(join(UPLOAD_ROOT, name), buffer);

  const origin = `${request.protocol}://${request.host}`;
  reply.status(201).send({ success: true, data: { url: `${origin}/uploads/${name}` } });
};
