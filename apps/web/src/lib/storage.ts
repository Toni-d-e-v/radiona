import 'server-only';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { getOrgSettings } from '@radiona/db';
import { decryptSecret } from './crypto';

/**
 * Storage abstraction (build-plan §7.10). Default is a local volume. The owner
 * can pick S3/MinIO under Settings → Storage; until they do, STORAGE_DRIVER and
 * the S3_* env decide. All file access in the app goes through this interface.
 */
export interface Storage {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
}

export interface S3Config {
  endpoint: string | undefined;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export interface StorageConfig {
  driver: 'local' | 's3';
  /** Where the choice came from: Settings → Storage, or the server's env. */
  source: 'settings' | 'env';
  /** S3 details when any are known, even while local is active: old files may live there. */
  s3: S3Config | null;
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

function envS3(): S3Config | null {
  const bucket = process.env.S3_BUCKET;
  if (!bucket) return null;
  return {
    endpoint: process.env.S3_ENDPOINT || undefined,
    region: process.env.S3_REGION || 'us-east-1',
    bucket,
    accessKeyId: process.env.S3_ACCESS_KEY || '',
    secretAccessKey: process.env.S3_SECRET_KEY || '',
  };
}

async function loadConfig(): Promise<StorageConfig> {
  const settings = await getOrgSettings();
  const driver = settings?.storageDriver;
  if (driver === 'local' || driver === 's3') {
    const s3 =
      settings?.s3Bucket && settings.s3AccessKey
        ? {
            endpoint: settings.s3Endpoint || undefined,
            region: settings.s3Region || 'us-east-1',
            bucket: settings.s3Bucket,
            accessKeyId: settings.s3AccessKey,
            secretAccessKey: settings.s3SecretKey
              ? (decryptSecret(settings.s3SecretKey) ?? '')
              : '',
          }
        : envS3();
    return { driver, source: 'settings', s3 };
  }
  return {
    driver: process.env.STORAGE_DRIVER === 's3' ? 's3' : 'local',
    source: 'env',
    s3: envS3(),
  };
}

// Every file request would otherwise read the settings row.
let cached: { config: Promise<StorageConfig>; at: number } | null = null;
const CACHE_MS = 30_000;

export function getStorageConfig(): Promise<StorageConfig> {
  if (!cached || Date.now() - cached.at > CACHE_MS) {
    cached = { config: loadConfig(), at: Date.now() };
    // A failed read must not stick for the whole window.
    cached.config.catch(() => {
      cached = null;
    });
  }
  return cached.config;
}

/** Call after saving Settings → Storage so the next request uses the new choice. */
export function forgetStorageConfig(): void {
  cached = null;
}

export function s3Storage(cfg: S3Config): Storage {
  async function client() {
    const { S3Client } = await import('@aws-sdk/client-s3');
    return new S3Client({
      endpoint: cfg.endpoint,
      region: cfg.region,
      forcePathStyle: true,
      credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
    });
  }
  return {
    async put(key, data, contentType) {
      const { CreateBucketCommand, PutObjectCommand } = await import('@aws-sdk/client-s3');
      const s3 = await client();
      const put = () =>
        s3.send(
          new PutObjectCommand({
            Bucket: cfg.bucket,
            Key: key,
            Body: data,
            ContentType: contentType,
          }),
        );
      try {
        await put();
      } catch (error) {
        // A fresh bucket that was never created: make it once, then retry.
        if (!(error instanceof Error) || error.name !== 'NoSuchBucket') throw error;
        await s3.send(new CreateBucketCommand({ Bucket: cfg.bucket }));
        await put();
      }
    },
    async get(key) {
      const { GetObjectCommand } = await import('@aws-sdk/client-s3');
      const res = await (
        await client()
      ).send(new GetObjectCommand({ Bucket: cfg.bucket, Key: key }));
      const bytes = await res.Body?.transformToByteArray();
      if (!bytes) throw new Error('empty object');
      return Buffer.from(bytes);
    },
    async delete(key) {
      const { DeleteObjectCommand } = await import('@aws-sdk/client-s3');
      await (await client()).send(new DeleteObjectCommand({ Bucket: cfg.bucket, Key: key }));
    },
  };
}

/** The active store first, then the other one, which still holds files from before a switch. */
async function stores(): Promise<[Storage, Storage | null]> {
  const config = await getStorageConfig();
  const s3 = config.s3 ? s3Storage(config.s3) : null;
  if (config.driver === 's3') {
    if (!s3) throw new Error('S3 storage is selected but has no bucket configured.');
    return [s3, localStorage];
  }
  return [localStorage, s3];
}

const storage: Storage = {
  async put(key, data, contentType) {
    const [primary] = await stores();
    await primary.put(key, data, contentType);
  },
  async get(key) {
    const [primary, fallback] = await stores();
    try {
      return await primary.get(key);
    } catch (error) {
      if (!fallback) throw error;
      return fallback.get(key);
    }
  },
  async delete(key) {
    const [primary, fallback] = await stores();
    await primary.delete(key);
    await fallback?.delete(key).catch(() => undefined);
  },
};

export function getStorage(): Storage {
  return storage;
}
