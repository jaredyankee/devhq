# Dev HQ

A self-hosted dashboard that Claude keeps up to date over MCP. See [SPEC.md](SPEC.md) for the design and [README.md](README.md) for setup.

## Working in this repo

- This is a public repo meant for others to copy. Keep code readable: full words over shorthand, simple implementations over clever ones, and comments only where the reason isn't obvious.
- Nothing personal is hardcoded outside `hq.config.json` (and `.mcp.json`, which points at the owner's own deploy).
- Run `npm test` and `npm run build` before committing.
- Every change goes to the owner as a pull request, grouped by related tasks.

## Reporting

This repo reports its own progress to Dev HQ. Project id: `devhq`.

@protocol/HQ.md
