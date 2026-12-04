# EasyReading

Classic-book summaries for English learners. Phase 1 provides the workspace,
shared contracts, an API health endpoint, and a minimal React connection page.

## Local setup

Use Node.js 22.12+ (or a newer supported LTS) and pnpm 9.11.0. The root Node
engine range is `>=22.12`.
Docker is needed only for the optional local PostgreSQL service.
In PowerShell, use `pnpm.cmd` if execution policy blocks `pnpm.ps1`.

```sh
pnpm install
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
docker compose up -d
pnpm dev
```

PowerShell also supports `Copy-Item` in place of `cp`. Environment files are
optional: the API and Vite work with defaults and do not need a running database.
If you change PostgreSQL credentials or ports, update the API's `DATABASE_URL` too.

Open <http://localhost:5173>. The API runs at <http://localhost:4000/api/health>.
Vite proxies `/api` to `VITE_API_PROXY_TARGET`, defaulting to port 4000.
The API loads its optional `.env` using Node's `--env-file-if-exists` flag.

## Commands

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm format:check
pnpm format
pnpm --filter @easyreading/api start
```

The production API can also run from the repository root with
`node apps/api/dist/server.js`. Set environment variables in the deployment
environment; Vite's development proxy is not part of the built frontend.

## Workspace

- `apps/web`: React, Vite, Tailwind v4; a schema-validated API connection check.
- `apps/api`: Express 5; routes → controllers → services → repositories.
- `packages/shared`: Zod schemas and inferred TypeScript types, exported as source.
- `scripts/content-pipeline`: TypeScript placeholder for a later phase.

The API bundle includes the shared workspace source via tsup `noExternal`.
Vitest covers the shared contracts and Supertest covers the API. Packages without
tests are skipped by the recursive test command.

Husky's `prepare` normally activates the pre-commit hook, which runs lint-staged.
If sandbox permissions prevent writing `.git/config`, hook activation remains
unverified; run `pnpm prepare` later in a checkout with normal Git permissions.
