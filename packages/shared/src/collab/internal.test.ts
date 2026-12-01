import { describe, expect, it } from 'vitest';
import { signCollabToken } from './token';
import { signInternalWrite, verifyInternalWrite } from './internal';

const SECRET = 'test-secret';
const claims = { pageId: 'p1', userId: 'u1', bodySha256: 'abc' };

describe('internal write token', () => {
  it('round-trips its claims', async () => {
    const token = await signInternalWrite(claims, SECRET);
    expect(await verifyInternalWrite(token, SECRET)).toEqual(claims);
  });

  it('rejects another secret', async () => {
    const token = await signInternalWrite(claims, SECRET);
    expect(await verifyInternalWrite(token, 'other')).toBeNull();
  });

  it('never accepts a websocket collab token', async () => {
    const token = await signCollabToken({ pageId: 'p1', userId: 'u1' }, SECRET);
    expect(await verifyInternalWrite(token, SECRET)).toBeNull();
  });
});
