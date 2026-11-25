import 'server-only';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

/**
 * Storage abstraction (build-plan §7.10). Default is a local volume; set
 * STORAGE_DRIVER=s3 with the S3_* env to use S3/MinIO. All file access in the
 * app goes through this interface.
 */
export interface Storage {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
}

function localRoot(): string {
  return process.env.LOCAL_STORAGE_PATH ?? resolve(process.cwd(), '.data/uploads');
}

const localStorage: Storage = {
  async put(key, data) {
    const path = join(localRoot(), key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data);
  },
  async get(key) {
    return readFile(join(localRoot(), key));
  },
  async delete(key) {
    await rm(join(localRoot(), key), { force: true });
  },
};

function s3Config() {
  return {
    endpoint: process.env.S3_ENDPOINT || undefined,
    region: process.env.S3_REGION || 'us-east-1',
    bucket: process.env.S3_BUCKET || '',
    accessKeyId: process.env.S3_ACCESS_KEY || '',
    secretAccessKey: process.env.S3_SECRET_KEY || '',
  };
}

const s3Storage: Storage = {
  async put(key, data, contentType) {
    const { S3Client, PutObjectCommand } = await import('@aws-sdk/client-s3');
    const cfg = s3Config();
    const client = new S3Client({
      endpoint: cfg.endpoint,
      region: cfg.region,
      forcePathStyle: true,
      credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
    });
    await client.send(
      new PutObjectCommand({ Bucket: cfg.bucket, Key: key, Body: data, ContentType: contentType }),
    );
  },
  async get(key) {
    const { S3Client, GetObjectCommand } = await import('@aws-sdk/client-s3');
    const cfg = s3Config();
    const client = new S3Client({
      endpoint: cfg.endpoint,
      region: cfg.region,
      forcePathStyle: true,
      credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
    });
    const res = await client.send(new GetObjectCommand({ Bucket: cfg.bucket, Key: key }));
    const bytes = await res.Body?.transformToByteArray();
    if (!bytes) throw new Error('empty object');
    return Buffer.from(bytes);
  },
  async delete(key) {
    const { S3Client, DeleteObjectCommand } = await import('@aws-sdk/client-s3');
    const cfg = s3Config();
    const client = new S3Client({
      endpoint: cfg.endpoint,
      region: cfg.region,
      forcePathStyle: true,
      credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
    });
    await client.send(new DeleteObjectCommand({ Bucket: cfg.bucket, Key: key }));
  },
};

export function getStorage(): Storage {
  return process.env.STORAGE_DRIVER === 's3' ? s3Storage : localStorage;
}
