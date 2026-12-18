# Dev HQ

A self-hosted dashboard that shows the status of every project you work on with Claude. Claude reports to it over MCP while it works, so when you come back to a project you see where it left off, what's next and what's waiting on you, instead of scrolling a long session.

Each person deploys their own copy. Your data stays in your own Netlify site.

> Work in progress. See [SPEC.md](SPEC.md) for the full design.

## Development

```bash
npm install
npm test          # unit tests for the status rules and storage
npm run build     # type-check and build the frontend
```

## Layout

| Path | What lives there |
| --- | --- |
| `lib/` | Data model, status rules and storage, shared by every server function |
| `src/` | The React frontend |
| `test/` | Unit tests |
| `hq.config.json` | Your name, tagline and links. Nothing personal is hardcoded elsewhere. |
