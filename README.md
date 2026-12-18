# Dev HQ

A self-hosted dashboard that shows the status of every project you work on with Claude. Claude reports to it over MCP while it works, so when you come back to a project you see where it left off, what's next and what's waiting on you, instead of scrolling a long session.

Each person deploys their own copy. Your data stays in your own Netlify site.

> Work in progress. See [SPEC.md](SPEC.md) for the full design.

## Installation

Every deployed copy has a step-by-step installation guide at `/setup`, with copy buttons and your site's address already filled in. The short version is below.

## Connect Claude

Dev HQ exposes an MCP server at `/api/mcp`, protected by the `HQ_TOKEN` environment variable you set on your Netlify site.

1. Add the server to Claude Code:

   ```bash
   claude mcp add --scope user --transport http hq https://<your-site>.netlify.app/api/mcp --header "Authorization: Bearer <your HQ_TOKEN>"
   ```

2. Paste [protocol/HQ.md](protocol/HQ.md) into `~/.claude/CLAUDE.md`. It tells Claude when to report and what to write, in every project.

## Using the dashboard

Open your site and log in with your `HQ_TOKEN`.

- **Projects** (`/`): what needs you, every project's status, and for each one where it left off, next steps, milestones, metrics and recent activity. The visibility selector controls what the public page will show.
- **Resume** (`/resume`): paste your resume once. Claude proposes new bullets as you work; accept (after editing, if you like) or reject them, then copy the accepted ones as Markdown.

## Development

```bash
npm install
npm test          # unit tests, plus an MCP client talking to the server
npm run dev       # local site and functions (needs the Netlify CLI)
npm run build     # type-check and build the frontend
```

## Layout

| Path | What lives there |
| --- | --- |
| `netlify/functions/` | Server endpoints, including the MCP server |
| `protocol/HQ.md` | Reporting rules for Claude, pasted into `~/.claude/CLAUDE.md` |
| `lib/` | Data model, status rules and storage, shared by every server function |
| `src/` | The React frontend: the private HQ and resume pages |
| `test/` | Unit tests |
| `.mcp.json`, `CLAUDE.md` | Let this repo report its own progress to the author's Dev HQ. Point `.mcp.json` at your site, or delete it, in your copy. |
| `hq.config.json` | Your name, tagline and links. Nothing personal is hardcoded elsewhere. |
