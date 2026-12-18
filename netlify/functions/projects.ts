import type { Config } from '@netlify/functions';
import { isAuthorized, unauthorized } from '../../lib/auth.js';
import { Hq } from '../../lib/hq.js';
import { handle, json } from '../../lib/http.js';
import { RuleError } from '../../lib/rules.js';
import { createBlobStore } from '../../lib/storage.js';
import { VISIBILITIES, type Visibility } from '../../lib/types.js';

const RECENT_EVENTS_PER_CARD = 5;

export default async (request: Request) => {
  if (!isAuthorized(request)) return unauthorized();
  const hq = new Hq(createBlobStore());

  return handle(async () => {
    if (request.method === 'GET') {
      const projects = await hq.listProjects();
      const withEvents = await Promise.all(
        projects.map(async (project) => ({ ...project, events: await hq.getEvents(project.id, RECENT_EVENTS_PER_CARD) })),
      );
      return json({ projects: withEvents });
    }

    if (request.method === 'PATCH') {
      const { id, visibility } = (await request.json()) as { id: string; visibility: Visibility };
      if (!VISIBILITIES.includes(visibility)) throw new RuleError('Visibility must be hidden, washed or shown.');
      return json(await hq.setVisibility(id, visibility));
    }

    return json({ error: 'Method not allowed' }, 405);
  });
};

export const config: Config = { path: '/api/projects' };
