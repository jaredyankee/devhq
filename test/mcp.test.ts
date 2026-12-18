import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { beforeEach, describe, expect, it } from 'vitest';
import { isAuthorized } from '../lib/auth.js';
import { Hq } from '../lib/hq.js';
import { handleMcpRequest } from '../lib/mcp.js';
import { createMemoryStore } from '../lib/storage.js';

let hq: Hq;
let client: Client;

/** Connects a real MCP client to the handler without a network in between. */
async function connect() {
  const transport = new StreamableHTTPClientTransport(new URL('http://hq.test/api/mcp'), {
    fetch: (url, init) => handleMcpRequest(new Request(url, init), hq),
  });
  const mcpClient = new Client({ name: 'test', version: '1.0.0' });
  await mcpClient.connect(transport);
  return mcpClient;
}

async function call(name: string, args: Record<string, unknown> = {}) {
  const result = (await client.callTool({ name, arguments: args })) as {
    isError?: boolean;
    content: { type: string; text: string }[];
  };
  const text = result.content[0].text;
  return { isError: Boolean(result.isError), text, json: result.isError ? undefined : JSON.parse(text) };
}

beforeEach(async () => {
  hq = new Hq(createMemoryStore());
  client = await connect();
});

describe('MCP server', () => {
  it('offers the eight tools and none that change visibility', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      'end_work',
      'get_context',
      'get_resume',
      'list_projects',
      'log_event',
      'propose_accomplishment',
      'start_work',
      'update_project',
    ]);
    for (const tool of tools) {
      expect(Object.keys(tool.inputSchema.properties ?? {})).not.toContain('visibility');
    }
  });

  it('runs a full session: start, commit, end', async () => {
    await call('start_work', { project: 'devhq', summary: 'Build MCP tools' });
    await call('log_event', { project: 'devhq', type: 'commit', text: 'Add tools', publicText: 'Added reporting tools' });
    const { json: project } = await call('end_work', {
      project: 'devhq',
      status: 'clean',
      summary: 'MCP tools done',
      resume: 'All eight tools work end to end.',
      nextSteps: ['Build the HQ page'],
    });

    expect(project).toMatchObject({ stage: 'project', status: 'paused', nextSteps: ['Build the HQ page'] });

    const { json: context } = await call('get_context', { project: 'devhq' });
    expect(context.recentEvents.map((event: { type: string }) => event.type)).toEqual(['end', 'commit', 'start']);
  });

  it('returns rule violations as readable tool errors', async () => {
    await call('start_work', { project: 'devhq', summary: 'Work' });
    const result = await call('end_work', {
      project: 'devhq',
      status: 'needs_decision',
      summary: 's',
      resume: 'r',
      nextSteps: [],
    });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/waitingOn/);
  });

  it('accepts accomplishment proposals but leaves them pending', async () => {
    await call('start_work', { project: 'devhq', summary: 'Work' });
    await call('propose_accomplishment', { project: 'devhq', text: 'Built a self-hosted MCP status server' });
    const { json: resume } = await call('get_resume');
    expect(resume.accomplishments[0].status).toBe('proposed');
  });
});

describe('isAuthorized', () => {
  const withHeader = (value?: string) =>
    new Request('http://hq.test', { headers: value ? { authorization: value } : {} });

  it('accepts only the exact Bearer token', () => {
    expect(isAuthorized(withHeader('Bearer secret-token'), 'secret-token')).toBe(true);
    expect(isAuthorized(withHeader('Bearer wrong'), 'secret-token')).toBe(false);
    expect(isAuthorized(withHeader(), 'secret-token')).toBe(false);
  });

  it('rejects everything when no token is configured', () => {
    expect(isAuthorized(withHeader('Bearer anything'), undefined)).toBe(false);
  });
});
