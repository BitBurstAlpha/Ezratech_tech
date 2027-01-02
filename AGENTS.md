<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->


## Development and Context Management Rules

- Do not perform a full repository inspection for every task.
- Read only the documentation relevant to the current task.
- Use `docs/FILE_MAP.md` to identify relevant source files.
- Inspect only the files and dependencies necessary for the requested implementation.
- Expand the inspection scope only when technically necessary.
- Do not reimplement completed features.
- Avoid unrelated refactoring and unnecessary file changes.
- Use targeted tests for minor changes.
- Run comprehensive checks for significant or shared-system changes.
- Update relevant documentation when architecture, business rules or feature status changes.
- Keep implementation reports concise.
- Do not merge, deploy or execute database migrations without explicit approval.
