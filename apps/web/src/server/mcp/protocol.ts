import type { Actor, ApiTokenScope } from '@radiona/shared';

/**
 * A minimal MCP server over Streamable HTTP, stateless (build-plan Phase 15):
 * each POST carries a JSON-RPC message or batch and gets a JSON answer; there are
 * no sessions and no server-sent events. That's all tools need, and it keeps the
 * surface small enough to read in one sitting. Kept free of I/O and Next so it
 * can be tested directly; errors are mapped by the caller-supplied `describe`.
 */

export const SUPPORTED_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const LATEST = SUPPORTED_VERSIONS[0] ?? '2025-06-18';

export interface ToolLike {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  write: boolean;
  run: (actor: Actor, args: Record<string, unknown>) => Promise<unknown>;
}

export interface Caller {
  actor: Actor;
  scope: ApiTokenScope;
}

interface Request {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: unknown;
}

type Response =
  | { jsonrpc: '2.0'; id: string | number | null; result: unknown }
  | { jsonrpc: '2.0'; id: string | number | null; error: { code: number; message: string } };

const INSTRUCTIONS =
  'radiona is an agency workspace: clients → projects → documents, tasks, time and invoices. ' +
  'Start with list_projects to find a project id. Documents are read and written as Markdown; ' +
  'update_page replaces the whole document. You act with the permissions of the token’s owner.';

function isRequest(value: unknown): value is Request {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as Request).jsonrpc === '2.0' &&
    typeof (value as Request).method === 'string'
  );
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** Structured content must be an object; lists are wrapped. */
function structured(value: unknown): Record<string, unknown> {
  if (Array.isArray(value)) return { items: value };
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : { value };
}

export async function handleMessage(
  message: unknown,
  caller: Caller,
  tools: ToolLike[],
  describe: (error: unknown) => string,
): Promise<Response | null> {
  if (!isRequest(message)) {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid request' } };
  }
  // Notifications (no id) get no answer.
  if (message.id === undefined) return null;
  const id = message.id;
  const ok = (result: unknown): Response => ({ jsonrpc: '2.0', id, result });
  const fail = (code: number, text: string): Response => ({
    jsonrpc: '2.0',
    id,
    error: { code, message: text },
  });
  const available = tools.filter((tool) => caller.scope === 'write' || !tool.write);

  switch (message.method) {
    case 'initialize': {
      const requested = record(message.params).protocolVersion;
      return ok({
        protocolVersion:
          typeof requested === 'string' && SUPPORTED_VERSIONS.includes(requested)
            ? requested
            : LATEST,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'radiona', title: 'radiona', version: '1.0.0' },
        instructions: INSTRUCTIONS,
      });
    }
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({
        tools: available.map((tool) => ({
          name: tool.name,
          title: tool.title,
          description: tool.description,
          inputSchema: tool.inputSchema,
          annotations: { readOnlyHint: !tool.write, openWorldHint: false },
        })),
      });
    case 'tools/call': {
      const params = record(message.params);
      const tool = available.find((t) => t.name === params.name);
      if (!tool) {
        const exists = tools.some((t) => t.name === params.name);
        return fail(
          -32602,
          exists ? 'This token is read-only' : `Unknown tool: ${String(params.name)}`,
        );
      }
      try {
        const result = await tool.run(caller.actor, record(params.arguments));
        return ok({
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          structuredContent: structured(result),
        });
      } catch (error) {
        // Tool failures go back to the model as results it can read and act on.
        return ok({ content: [{ type: 'text', text: describe(error) }], isError: true });
      }
    }
    default:
      return fail(-32601, `Method not found: ${message.method}`);
  }
}
