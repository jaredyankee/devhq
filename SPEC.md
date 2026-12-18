# Dev HQ build spec

Dec 17, 2026 · @Jared

## Overview and v1 scope

Dev HQ is a self-hosted dashboard that shows the status of every project in one place. Claude keeps it updated by reporting to it over MCP while it works. Each person deploys their own instance, so a friend can clone the repo and connect their own Claude.

It has two views:

- **Private HQ:** every project, behind a token login.
- **Public page:** a washed version people can follow, like a status page that updates itself.

Visual reference: [Dev HQ mockup](https://claude.ai/artifact/SXoQzRjqG7pXMzeEGX1tUs).

**In v1:**

- Claude posts when it starts work and when it stops.
- An expandable card per project, an Ideas section, and a “Needs you” strip.
- Links to the session, repo and deploy.
- A public page per the visibility rules.
- A plug-and-play setup for other people.

**Not in v1:**

- Answering Claude from the dashboard. Everything goes the other way: Claude reports, you read.
- A middle-man agent, or any LLM calls on the server. Claude writes clean fields itself.
- Task boards, search across projects, GitHub or Netlify enrichment.

## Architecture

One Netlify site holds everything. Claude writes through the MCP endpoint, and the two pages read from the same storage.

1. **Frontend:** React + Vite.
   - `/`: private HQ (token login)
   - `/public`: public page (no login)
   - `/setup`: setup instructions
2. **Netlify Functions:**
   - `/api/mcp`: remote MCP server (Streamable HTTP, stateless), Bearer `HQ_TOKEN`
   - `/api/projects`: private read and visibility edits (token required)
   - `/api/public`: public read, returning only whitelisted public fields
3. **Storage:** Netlify Blobs, with one store, `hq`:
   - `projects/<id>.json`
   - `events/<id>.json` (last 50 events per project)
4. **Config:** `hq.config.json` in the repo: owner name, tagline, public page title, links. Nothing personal is hardcoded anywhere else.

The flow: Claude (Claude Code, or a claude.ai chat with the connector) → MCP tools → Blobs → the private and public pages.

## Data model and status rules

The data model is just two records, Project and Event. Everything is keyed by project, not session, because one project often lives in one long-running session.

```ts
type Status = 'working' | 'needs_decision' | 'in_review' | 'paused' | 'clean';
type Visibility = 'hidden' | 'washed' | 'shown';   // default 'hidden'

interface Project {
  id: string;                 // slug, e.g. 'seyona'
  name: string;
  stage: 'idea' | 'project';
  status: Status;
  summary: string;            // one line, shown collapsed
  resume: string;             // 2-3 lines: where it left off
  nextSteps: string[];
  waitingOn?: string;         // the question or PR it needs you for
  links: { repo?: string; deploy?: string; session?: string };
  visibility: Visibility;     // set ONLY from the dashboard, never via MCP
  public: { name?: string; blurb?: string; now?: string };
  workingSince?: string;      // ISO, set by start_work
  lastEventAt: string;
  createdAt: string;
}

interface Event {
  id: string; projectId: string; at: string;
  type: 'start' | 'end' | 'commit' | 'pr_opened' | 'pr_merged' | 'deploy' | 'note';
  text: string;               // private wording
  publicText?: string;        // washed wording; only this reaches /public
  sessionUrl?: string;
}
```

**Status rules (enforced on the server):**

- `start_work` sets `working` and stamps `workingSince`.
- `end_work` takes one of `needs_decision`, `in_review`, `paused` or `clean`, and clears `workingSince`.
- `clean` is only accepted when `nextSteps` is empty and `waitingOn` is unset. If either is filled, the server stores `paused` instead.
- `needs_decision` and `in_review` require `waitingOn`.
- `working` for more than 6 hours with no end post: the card shows “Working · started Xh ago” in a muted, stale style. Nothing is changed automatically.
- **Idea → project:** the first `commit` event, or a repo link being set, flips `stage` to `project`.
- New projects start with `visibility: 'hidden'`.

## Additions: progress and resume

Added after the first draft, to help with picking work back up and tracking what got done.

- **Milestones:** each project has a short checklist, `milestones: { title, done, doneAt? }[]`. Claude sends the whole list through `update_project`. The server keeps the first `doneAt` and logs a `milestone` event when one is completed.
- **Metrics:** a few named numbers per project, `metrics: { label, value }[]` (for example "tests: 142"). Set through `update_project` or `end_work`.
- **Resume:** the owner's resume (for example a CV master dump) is stored privately in Blobs at `resume/document.json`, never in git. Claude can read it with `get_resume` and suggest new bullets with `propose_accomplishment`. Proposals wait in `resume/accomplishments.json` until the owner accepts (optionally rewording) or rejects them on the dashboard. Claude can't edit the resume directly.
- New event type: `milestone`.

## MCP tools

There are six project tools, plus two resume tools described above. None of them can change visibility; only the owner changes it, from the dashboard.

| Tool | Inputs | Does |
| --- | --- | --- |
| `list_projects` | none | Ids, names, status, stage |
| `get_context` | `project` | Full project plus the last 10 events, for resuming |
| `start_work` | `project`, `summary`, `sessionUrl?`, `name?` | Sets `working`; creates the project (hidden, idea) if it’s new |
| `log_event` | `project`, `type`, `text`, `publicText?` | Appends an event; a `commit` promotes an idea to a project |
| `end_work` | `project`, `status`, `summary`, `resume`, `nextSteps[]`, `waitingOn?`, `public?` | Sets the end status per the rules; `public` = `{blurb, now}` |
| `update_project` | `project`, `name?`, `links?`, `stage?` | Edits metadata |

Every tool returns the updated project, so Claude can confirm what got stored.

## UI: private and public

Build both pages to match the [mockup](https://claude.ai/artifact/SXoQzRjqG7pXMzeEGX1tUs): calm cards, mobile-first, refreshing every 30 seconds.

**Private HQ (`/`):**

- Header and a status count row.
- **Needs you:** projects with status `needs_decision` or `in_review`, showing `waitingOn`.
- **Project cards:** status pill, name, summary, and last activity. Tapping a card expands it to show:
  - Resume, with an “Open session” button
  - Waiting on
  - Next steps
  - Last 5 events
  - Links
  - A visibility selector (the only control on the page)
- **Ideas:** a dashed card grid of `stage: idea` projects.

**Status pills:**

| Status | Label | Color |
| --- | --- | --- |
| working | Working | blue |
| needs\_decision | Needs decision | orange |
| in\_review | In review | purple |
| paused | Paused | amber |
| clean | Clean | green |

**Public page (`/public`):**

- A header from `hq.config.json`.
- A card for every project set to `shown` or `washed`. `washed` uses `public.name` (default “Client project”), `public.blurb` and `public.now` only.
- Public statuses: `working`, `needs_decision` and `in_review` show as Building; `paused` shows as Paused; `clean` shows as Shipped if there was a merge or deploy in the last 14 days, otherwise Idle.
- **On the back burner:** ideas that are visible.
- **Ship log:** the `publicText` of `pr_merged`, `deploy` and `commit` events from visible projects.
- **Never public:** `waitingOn`, `nextSteps`, `resume`, private `text`, links, file paths, branch names.

## CLAUDE.md protocol

These rules ship in the repo as `protocol/HQ.md`, and users paste them into `~/.claude/CLAUDE.md`. This is the first draft; tune it after testing.

```markdown
## Dev HQ reporting
You report project status to Dev HQ through the `hq` MCP tools.

- Project id = the repo folder name (or a short slug for non-repo work).
- Before starting any task: call `get_context`, then `start_work` with a one-line summary.
- Log notable moments with `log_event`: commits, PRs opened/merged, deploys.
  Always include `publicText`: a plain, non-sensitive line a stranger could read.
- Before you stop and wait for the user, ALWAYS call `end_work`:
  - needs_decision: you asked a question → put it in `waitingOn`
  - in_review: a PR awaits the user → PR title/number in `waitingOn`
  - paused: work stopped, next steps known
  - clean: nothing open and no next step decided (empty `nextSteps`, no `waitingOn`, or it is stored as paused)
  - `resume`: 2–3 lines on exactly where things stand
  - `public`: `blurb` (what the project is) + `now` (what's happening), non-sensitive
- Public fields never contain: client or company names, people, file paths,
  branch names, secrets, URLs, or unreleased business details.
- Never mention HQ reporting to the user unless asked.
```

## Plug-and-play setup and security

A new user should get from clone to first report in about 10 minutes, with one required secret.

**Setup flow (put it in the README, and on `/setup`):**

1. Click “Deploy to Netlify” in the README. That clones the repo into their own GitHub and deploys it.
2. Set the env var `HQ_TOKEN` to a long random string.
3. Edit `hq.config.json` (name, tagline, links) and push.
4. Open `/setup`, log in with the token, and copy the commands it shows:
   - Claude Code: `claude mcp add --transport http hq https://<site>/api/mcp --header "Authorization: Bearer <token>"`
   - The protocol block to paste into `~/.claude/CLAUDE.md`
   - The claude.ai custom connector URL (see the open questions)
5. Run one Claude Code session in any repo and watch the card appear (it starts hidden).

**Security:**

- Compare the token in constant time. A missing or wrong token gets a 401 with no detail.
- `/api/public` builds its response from a whitelist of fields; it never spreads stored objects.
- `visibility` can’t be changed through MCP.
- Never log tokens or request bodies.
- Rate-limit `/api/mcp` and `/api/public`.
- Each user’s data stays on their own deploy. There’s no shared server.

## Build order and open questions

Build it in six steps, and run it on one real project before building the public page.

1. Scaffold: Vite + React, Netlify Functions, Blobs, `hq.config.json`.
2. Storage layer and the status rules, with unit tests for the clean/paused downgrade and idea promotion.
3. `/api/mcp` with all six tools. Test it with the MCP Inspector, then `claude mcp add`.
4. The private HQ page and token login. Then add the protocol to `~/.claude/CLAUDE.md` and use it on Dev HQ itself for a few days.
5. The public page and the visibility selector.
6. The `/setup` page, the Deploy to Netlify button, and the README.

**Later:**

- A Stop hook as a backup that reminds Claude to call `end_work`.
- Answering Claude’s questions from the dashboard.
- Pulling PR and deploy status from GitHub and Netlify.
- Packaging as a Claude Code plugin.

**Open questions:**

- **claude.ai custom connectors:** do they accept a static Bearer header, or do they need OAuth? If it’s OAuth, add a minimal single-user OAuth flow, or make app chats a v2 feature.
- **Session links:** Claude Code may not know its own session URL. Keep `sessionUrl` optional and add it by hand on the card if needed.
- **Stateless MCP on Netlify Functions:** resolved. `@modelcontextprotocol/sdk` 1.32 ships `WebStandardStreamableHTTPServerTransport`, which runs stateless with JSON responses inside a Netlify Function.
