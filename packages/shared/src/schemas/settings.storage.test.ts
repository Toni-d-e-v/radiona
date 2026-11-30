import { describe, expect, it } from 'vitest';
import { storageSchema } from './settings';

describe('storageSchema', () => {
  it('accepts local storage with nothing else', () => {
    expect(storageSchema.safeParse({ driver: 'local' }).success).toBe(true);
  });

  it('needs a bucket and access key for S3', () => {
    const missing = storageSchema.safeParse({ driver: 's3', bucket: '', accessKey: '' });
    expect(missing.success).toBe(false);
    const full = storageSchema.safeParse({
      driver: 's3',
      endpoint: 'https://minio.example.com',
      region: 'eu-central-1',
      bucket: 'uploads',
      accessKey: 'key',
      secretKey: '',
    });
    expect(full.success).toBe(true);
  });

  it('rejects an endpoint that isn’t a URL', () => {
    const parsed = storageSchema.safeParse({
      driver: 's3',
      endpoint: 'minio:9000',
      bucket: 'b',
      accessKey: 'k',
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects unknown drivers', () => {
    expect(storageSchema.safeParse({ driver: 'ftp' }).success).toBe(false);
  });
});
