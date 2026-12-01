import { describe, expect, it } from 'vitest';
import type { Actor } from '@radiona/shared';
import { handleMessage, type ToolLike } from './protocol';

const actor: Actor = { id: 'u1', orgId: 'o1', kind: 'staff', orgRole: 'owner' };
const tools: ToolLike[] = [
  {
    name: 'echo',
    title: 'Echo',
    description: 'Says it back',
    inputSchema: { type: 'object' },
    write: false,
    run: async (_actor, args) => [args],
  },
  {
    name: 'mutate',
    title: 'Mutate',
    description: 'Changes things',
    inputSchema: { type: 'object' },
    write: true,
    run: async () => {
      throw new Error('boom');
    },
  },
];
const describeError = (error: unknown) => (error instanceof Error ? error.message : 'error');
const call = (message: unknown, scope: 'read' | 'write' = 'write') =>
  handleMessage(message, { actor, scope }, tools, describeError);

describe('MCP protocol', () => {
  it('negotiates a version it supports', async () => {
    const known = await call({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-03-26' },
    });
    expect(known).toMatchObject({ id: 1, result: { protocolVersion: '2025-03-26' } });
    const unknown = await call({
      jsonrpc: '2.0',
      id: 2,
      method: 'initialize',
      params: { protocolVersion: '1999-01-01' },
    });
    expect(unknown).toMatchObject({ result: { protocolVersion: '2025-11-25' } });
  });

  it('answers notifications with nothing and garbage with an error', async () => {
    expect(await call({ jsonrpc: '2.0', method: 'notifications/initialized' })).toBeNull();
    expect(await call({ hello: 'world' })).toMatchObject({ error: { code: -32600 } });
    expect(await call({ jsonrpc: '2.0', id: 3, method: 'nope' })).toMatchObject({
      error: { code: -32601 },
    });
  });

  it('hides and refuses write tools for read-only tokens', async () => {
    const listed = (await call({ jsonrpc: '2.0', id: 4, method: 'tools/list' }, 'read')) as {
      result: { tools: { name: string }[] };
    };
    expect(listed.result.tools.map((t) => t.name)).toEqual(['echo']);
    const refused = await call(
      { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'mutate', arguments: {} } },
      'read',
    );
    expect(refused).toMatchObject({ error: { code: -32602, message: 'This token is read-only' } });
  });

  it('returns results as text and structured content, failures as tool errors', async () => {
    const ok = await call({
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: { name: 'echo', arguments: { a: 1 } },
    });
    expect(ok).toMatchObject({ result: { structuredContent: { items: [{ a: 1 }] } } });
    const failed = await call({
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: { name: 'mutate', arguments: {} },
    });
    expect(failed).toMatchObject({
      result: { isError: true, content: [{ type: 'text', text: 'boom' }] },
    });
  });
});
