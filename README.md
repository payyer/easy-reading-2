# EasyReading

Classic-book summaries for English learners. Phases 1–2 provide the workspace,
shared contracts, an API health endpoint, a minimal React connection page, and
a PostgreSQL schema with original sample summaries at three reading levels.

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
pnpm db:migrate
pnpm db:seed
pnpm dev
```

PowerShell also supports `Copy-Item` in place of `cp`. Environment files are
optional for the health endpoint and Vite, which do not need a running database.
Database commands require PostgreSQL and `DATABASE_URL` in `apps/api/.env` (or the
process environment, which takes precedence).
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
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm --filter @easyreading/api start
```

The production API can also run from the repository root with
`node apps/api/dist/server.js`. Set environment variables in the deployment
environment; Vite's development proxy is not part of the built frontend.

## Database

Prisma ORM 7.10.1 uses the PostgreSQL driver adapter and
`apps/api/prisma.config.ts`, following the
[Prisma 7 setup](https://www.prisma.io/docs/orm/v7). The API's install hook generates
the client automatically; no database or `.env` is needed for generation or the
quality checks. Generated TypeScript is ignored by Git, ESLint, and Prettier.
If installing with lifecycle scripts disabled, run `pnpm db:generate` afterward.

`pnpm db:migrate` applies committed migrations using `prisma migrate deploy`,
without prompts or a shadow database. For later schema changes, create and review
a migration with `pnpm --filter @easyreading/api exec prisma migrate dev --name <name>`.
The initial migration includes a custom progress-percent CHECK constraint.

`pnpm db:seed` runs an atomic, repeatable upsert of _Alice's Adventures in
Wonderland_ (Project Gutenberg #11): three overviews and two original condensed
chapters per level. It preserves IDs and user data, creates no users, and updates
the sample content on subsequent runs. Word counts and reading times are computed;
readability scores are editorial estimates. Formal CEFR vocabulary and readability
validation is planned for Phase 3. Seed-content tests need no database.

See [the ERD and relation/deletion decisions](docs/erd.md). Repository code can call
`getPrismaClient()` for a shared lazy client, and `disconnectPrisma()` to release it.
Importing the module does not connect; the health route does not use the database.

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
