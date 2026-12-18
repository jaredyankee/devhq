import type { Config } from '@netlify/functions';
import { isAuthorized, unauthorized } from '../../lib/auth.js';
import { Hq } from '../../lib/hq.js';
import { handle, json } from '../../lib/http.js';
import { RuleError } from '../../lib/rules.js';
import { createBlobStore } from '../../lib/storage.js';

export default async (request: Request) => {
  if (!isAuthorized(request)) return unauthorized();
  const hq = new Hq(createBlobStore());

  return handle(async () => {
    if (request.method === 'GET') {
      return json(await hq.getResume());
    }

    // Replace the resume document (for example, a fresh paste from CV master).
    if (request.method === 'PUT') {
      const { markdown } = (await request.json()) as { markdown: string };
      if (typeof markdown !== 'string') throw new RuleError('markdown must be a string.');
      return json(await hq.setResumeDocument(markdown));
    }

    // Accept or reject a proposed accomplishment.
    if (request.method === 'POST') {
      const { id, status, text } = (await request.json()) as { id: string; status: string; text?: string };
      if (status !== 'accepted' && status !== 'rejected') throw new RuleError('status must be accepted or rejected.');
      return json(await hq.reviewAccomplishment(id, status, text));
    }

    return json({ error: 'Method not allowed' }, 405);
  });
};

export const config: Config = { path: '/api/resume' };
