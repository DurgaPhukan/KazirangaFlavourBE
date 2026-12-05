import { mkdir, writeFile } from 'fs/promises';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { config } from '../config/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

/** The folder app.ts serves under /uploads/ when the local driver is active. */
export const LOCAL_UPLOAD_ROOT = join(__dirname, '..', '..', 'uploads');

const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

let s3: S3Client | null = null;
const s3Client = (): S3Client => {
  // Credentials come from the standard AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY environment variables
  // (or an instance role, if one exists); nothing secret lives in code.
  s3 ??= new S3Client({
    region: config.storage.s3.region,
    ...(config.storage.s3.endpoint ? { endpoint: config.storage.s3.endpoint, forcePathStyle: true } : {}),
  });
  return s3;
};

/**
 * Store one already-validated image and return the public URL the storefront will load it from.
 * `origin` is only used by the local driver (this server's own address).
 */
export const saveImage = async (name: string, ext: string, bytes: Buffer, origin: string): Promise<string> => {
  if (config.storage.driver === 's3') {
    const { bucket, publicBaseUrl, keyPrefix } = config.storage.s3;
    const key = `${keyPrefix}${name}`;
    await s3Client().send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: bytes,
        ContentType: CONTENT_TYPES[ext] ?? 'application/octet-stream',
        // file names are unique and never overwritten, so browsers and the CDN can cache them for good
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
    return `${publicBaseUrl}/${key}`;
  }

  await mkdir(LOCAL_UPLOAD_ROOT, { recursive: true });
  await writeFile(join(LOCAL_UPLOAD_ROOT, name), bytes);
  return `${origin}/uploads/${name}`;
};
