import type { Config } from '@netlify/functions';
import { isAuthorized, unauthorized } from '../../lib/auth.js';
import { Hq } from '../../lib/hq.js';
import { handleMcpRequest } from '../../lib/mcp.js';
import { createBlobStore } from '../../lib/storage.js';

export default async (request: Request) => {
  if (!isAuthorized(request)) return unauthorized();
  return handleMcpRequest(request, new Hq(createBlobStore()));
};

export const config: Config = {
  path: '/api/mcp',
  rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
