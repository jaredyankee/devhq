import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { z } from 'zod';
import type { Hq } from './hq.js';
import { RuleError } from './rules.js';
import { END_STATUSES, LOGGABLE_EVENT_TYPES, PROJECT_COLORS } from './types.js';

const projectId = z.string().describe('Project id: the repo folder name, or a short slug for non-repo work.');
const metrics = z
  .array(z.object({ label: z.string(), value: z.string() }))
  .describe('A few named numbers worth tracking, e.g. { label: "tests", value: "142" }. Replaces the current list.');

/** Wraps a tool so rule violations come back to Claude as readable errors. */
async function reply(work: () => Promise<unknown>) {
  try {
    const result = await work();
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  } catch (error) {
    if (!(error instanceof RuleError)) throw error;
    return { isError: true, content: [{ type: 'text' as const, text: error.message }] };
  }
}

export function createMcpServer(hq: Hq): McpServer {
  const server = new McpServer({ name: 'dev-hq', version: '0.1.0' });

  server.registerTool(
    'list_projects',
    { description: 'List every project with its id, name, status and stage.' },
    () =>
      reply(async () =>
        (await hq.listProjects()).map(({ id, name, status, stage }) => ({ id, name, status, stage })),
      ),
  );

  server.registerTool(
    'get_context',
    {
      description: 'Get the full project and its last 10 events. Call this before starting work to pick up where things left off.',
      inputSchema: { project: projectId },
    },
    ({ project }) => reply(() => hq.getContext(project)),
  );

  server.registerTool(
    'start_work',
    {
      description: 'Mark a project as being worked on. Creates the project (hidden, as an idea) if it is new. If the returned project has no color, pick one with update_project.',
      inputSchema: {
        project: projectId,
        summary: z.string().describe('One line: what this session is doing.'),
        sessionUrl: z.string().url().optional().describe('Link back to this session, if known.'),
        name: z.string().optional().describe('Display name, if different from the id.'),
      },
    },
    (input) => reply(() => hq.startWork(input)),
  );

  server.registerTool(
    'log_event',
    {
      description: 'Record a notable moment: a commit, PR, deploy or note. A commit turns an idea into a project.',
      inputSchema: {
        project: projectId,
        type: z.enum(LOGGABLE_EVENT_TYPES),
        text: z.string().describe('Private wording, for the owner.'),
        publicText: z
          .string()
          .optional()
          .describe('A plain, non-sensitive line a stranger could read. No client names, paths, branches or URLs.'),
      },
    },
    (input) => reply(() => hq.logEvent(input)),
  );

  server.registerTool(
    'end_work',
    {
      description:
        'Call before you stop and wait for the user. Records where things stand so the next session can resume quickly.',
      inputSchema: {
        project: projectId,
        status: z
          .enum(END_STATUSES)
          .describe(
            'needs_decision: you asked a question. in_review: a PR awaits the user. paused: work stopped, next steps known. clean: nothing open; send an empty nextSteps and no waitingOn, or it is stored as paused.',
          ),
        summary: z.string().describe('One line shown on the collapsed card.'),
        resume: z.string().describe('2-3 lines on exactly where things stand.'),
        nextSteps: z.array(z.string()).describe('Short, concrete action items, most important first.'),
        waitingOn: z.string().optional().describe('The question or PR the user needs to look at. Required for needs_decision and in_review.'),
        public: z
          .object({ blurb: z.string().optional(), now: z.string().optional() })
          .optional()
          .describe('Non-sensitive wording: blurb = what the project is, now = what is happening.'),
        metrics: metrics.optional(),
      },
    },
    (input) => reply(() => hq.endWork(input)),
  );

  server.registerTool(
    'update_project',
    {
      description: 'Edit project metadata, color, links, milestones or metrics. Visibility can only be changed from the dashboard.',
      inputSchema: {
        project: projectId,
        name: z.string().optional(),
        color: z
          .enum(PROJECT_COLORS)
          .optional()
          .describe("The project's accent color on the dashboard. Pick one that suits the project when it has none; leave an existing color alone."),
        links: z
          .object({ repo: z.string().url().optional(), deploy: z.string().url().optional(), session: z.string().url().optional() })
          .optional(),
        stage: z.enum(['idea', 'project']).optional(),
        milestones: z
          .array(z.object({ title: z.string(), done: z.boolean() }))
          .optional()
          .describe('The full milestone checklist. Replaces the current list; completion dates are kept.'),
        metrics: metrics.optional(),
      },
    },
    (input) => reply(() => hq.updateProject(input)),
  );

  server.registerTool(
    'get_resume',
    {
      description: "Read the owner's resume and the accomplishments already proposed, so new proposals match its style and avoid duplicates.",
    },
    () => reply(() => hq.getResume()),
  );

  server.registerTool(
    'propose_accomplishment',
    {
      description:
        'Suggest a resume bullet for something notable the owner did in this project. It waits on the dashboard until the owner accepts or rejects it.',
      inputSchema: {
        project: projectId,
        text: z.string().describe('One resume-ready bullet: action, what was built, measurable result where possible.'),
        impact: z.string().optional().describe('Why it matters, or the numbers behind it.'),
      },
    },
    (input) => reply(() => hq.proposeAccomplishment(input)),
  );

  return server;
}

/** Handles one stateless MCP request: a fresh server and transport per call. */
export async function handleMcpRequest(request: Request, hq: Hq): Promise<Response> {
  const server = createMcpServer(hq);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(request);
}
