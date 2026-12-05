# EasyReading

Classic-book summaries for English learners. Phases 1–6 provide the monorepo,
public catalogue API, content pipeline, and a responsive React frontend with
three reading levels, a quiet chapter reader, Google-only sign-in and personal
reading progress, profiles and bookmarks.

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

Windows troubleshooting: `tsx watch` can hang before listening when stdin is a
pipe, as with root `pnpm dev` / `pnpm --parallel`. The API dev script uses
`node --watch --env-file-if-exists=.env --import tsx src/server.ts` to avoid this
hang while keeping tsx for TypeScript loading.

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
validation is implemented by the content pipeline. Seed-content tests need no database.

See [the ERD and relation/deletion decisions](docs/erd.md). Repository code can call
`getPrismaClient()` for a shared lazy client, and `disconnectPrisma()` to release it.
Importing the module does not connect; the health route does not use the database.

## Workspace

- `apps/web`: React, Vite, Tailwind v4; a schema-validated API connection check.
- `apps/api`: Express 5; routes → controllers → services → repositories.
- `packages/shared`: Zod schemas and inferred TypeScript types, exported as source.
- `scripts/content-pipeline`: durable offline batch generation, validation and import.

The API bundle includes the shared workspace source via tsup `noExternal`.
Vitest covers the shared contracts and Supertest covers the API. Packages without
tests are skipped by the recursive test command.

Husky's `prepare` activates the pre-commit hook, which runs lint-staged.

## Content pipeline (Phase 3)

No LLM is called by the website. Pipeline tests use a fake provider and an
in-memory database port: no network, database, or paid calls. The initial adapter
is Claude; providers implement the four-method LLMProvider interface and register
in providers/factory.ts. Once an adapter is registered, LLM_PROVIDER selects it
without changing submit, collect, or import. This release ships only the Claude
adapter; multi-provider comparison is deferred.

Copy scripts/content-pipeline/.env.example to scripts/content-pipeline/.env and
set ANTHROPIC_API_KEY. The pipeline loads only that optional environment file;
process environment values take precedence. Set DATABASE_URL for import. Keep
keys out of shell arguments, logs and Git. Before any paid run, set a spend limit
in the Anthropic Console workspace billing settings.
The default model is exactly claude-haiku-5-5. Do not select another model without
updating the pricing calculation in providers/claude.ts; current cost accounting
is specific to Haiku 5.5.

```sh
# Free: verify real chapter headings and expected counts, without an API key
pnpm --filter @easyreading/content-pipeline verify
# Paid only when you execute these against a real provider
pnpm content:submit --book alices-adventures-in-wonderland
pnpm content:collect --book alices-adventures-in-wonderland
pnpm content:collect --wait
# Read every generated chapter and its quiz against the original before import
pnpm content:import --book alices-adventures-in-wonderland
# Explicit attestation after manually correcting ALL flagged chapters
pnpm content:import --book alices-adventures-in-wonderland --hand-fixed
```

The five configured books have metadata, Open Library cover URLs, expected source
chapter counts, and individual heading patterns. Character lists are short,
hand-written editorial lists in books.config.json; no extra LLM call is used.
Long chapters split at deterministic 4,000-word boundaries, with consecutive
unique order values and retained sourceChapter/part fields. All expected counts
must match before submission; the check rejects table-of-contents duplicates.
Chapter counts are not yet verified. Run the free verify command and adjust
edition-specific patterns before spending money. The runtime never caches an
HTTP error or missing markers.

The real NGSL 1.2 frequency CSV (2,809 lemmas) and supplementary CSV are committed
under wordlists/, with [attribution and license](packages/content-core/wordlists/ATTRIBUTION.md).
Beginner uses ranks 1–1000; Intermediate uses the full list plus supplementary
words; Advanced has no vocabulary cap. Word forms use wink-lemmatizer before
lookup. Abbreviations, quotes, possessives, contractions and hyphen components
are handled. Known character names and capitalized non-list words away from
sentence starts are excluded as proper nouns. This heuristic can misclassify
capitalized common words: the human review is still necessary. Grammar, fidelity,
vocabulary definitions and quiz correctness need manual review too. Automated
thresholds are exactly the starting CEFR table in task.md: Beginner mean <=12,
Flesch >=80; Intermediate mean 12–18, Flesch 60–80; Advanced mean >=18,
Flesch <60. Beginner/Intermediate off-list tokens must be <=5%.

Results and per-level metrics go to content/<slug>/chNN.json and report.json.
Partial files keep passing levels while repairs run. Complete results are cached
by SHA-256 of source text, prompt version, and provider/model. Failed validation
repairs include concrete errors and request only the failing level, at most two
rounds per level. Transport/schema failures have at most two retries; unsuccessful
repair requests also consume a repair round. Exhausted chapters become needs_review.
Collection prints pending batch counts and exits, or polls every minute with
--wait. The report and terminal table include mean sentence length, Flesch,
off-list ratio, pass/fail, retry counts, all observed input/output/cache usage and
estimated USD cost, including invalid responses. Haiku 5.5 rates are $0.10/$0.50
per million input/output tokens up to 100K input, $0.50/$2.50 beyond, halved for
batch. Cache reads are 0.1x input; cache writes use 1.25x (5m) or 2x (1h).
Provider failures that expose no usage cannot be independently costed; reconcile
with Console billing. Structured output is still validated with Zod. Thinking
blocks are ignored; only end_turn responses are parsed, with 24,000 max_tokens.
The Claude adapter uses the installed SDK's jsonSchemaOutputFormat helper to
remove unsupported schema constraints before submission; Zod still enforces all
lengths, numeric bounds and quiz option counts on the returned JSON.

### Jobs, interruptions and recovery

content/ is intended for Git (only a placeholder is committed until generation).
cache/ and jobs/ are ignored: jobs contain source text, batch IDs and accounting,
so back them up privately. Do not delete an active job to start over. Job state
pins provider/model/prompt version; archive only completed jobs when intentionally
regenerating with a new version. Cache hits are revalidated before reuse.

All mutations use one exclusive jobs/.lock across processes. JSON writes use a
same-directory temporary file, fsync and atomic rename. After a killed process,
first verify no pipeline process is running, then remove only jobs/.lock. Collected
results and their usage are checkpointed together by request ID, so replaying
unordered results skips accepted requests without double-counting tokens.
Unedited artifacts/cache are rebuilt from checkpoints on the next collect.

A submission intent and random safe custom IDs are durably written BEFORE batch
creation. SDK automatic retries are disabled. The batch ID is saved immediately
after the create response. Anthropic offers no transaction with our filesystem:
a crash/lost response between creation and saving the ID is inherently ambiguous.
The pipeline refuses to resubmit that intent, preventing an automatic double
charge. Match the persisted custom IDs against the batch in Anthropic Console
(or its API), then recover with:

```sh
pnpm content:collect --book <slug> --attach-batch <existing-batch-id>
```

If the request definitely never reached Anthropic, retain a backup and manually
remove the final ID-less intent only after verifying that fact in Console. If no
other batch exists, archive that never-submitted job and rerun submit. Never guess
or blindly clear an uncertain intent. A retry-batch crash uses the same recovery.
Definitive API 4xx rejections
(such as auth, invalid schema or oversized requests) automatically remove the
unaccepted intent, allowing another submit/collect after correcting the problem.
Timeouts, conflicts, connection errors and server failures retain the intent.
The spec's colon IDs are replaced by ch<order>_<random hex>, with chapter/level
mapping persisted in the intent, because Anthropic requires
[1–64 alphanumeric, underscore or hyphen characters](https://platform.claude.com/docs/en/api/http/beta/messages/batches/create).
Retrieve completed batches promptly, within Anthropic's result retention window.

Import requires the report manifest and every sequential chapter with all three
texts, vocabulary and quiz, even with --hand-fixed. Short per-level overviews
are hand-written in books.config.json (at most 1,000 characters each), validated
against the same CEFR/NGSL thresholds before submission and import, and written
to Summary.overview. Chapter text is never used as an overview.
Normal imports recompute quality rather than trusting edited scores. One serializable Prisma transaction
upserts book/summary/chapter by existing unique keys, preserving IDs, progress and
saved words. Extra old chapters are removed only if they have no user references;
otherwise the entire import refuses and rolls back so an editor can map them.
Concurrent DB writes fail transactionally and can be retried. No external DB is
contacted by tests.

Alice intentionally reuses the sample seed slug. Import updates orders 1 and 2 in
place and adds the remaining chapters; existing progress/saved words retain their
IDs, though the old two-part sample's chapter meanings differ from full source
chapters. Review those old positions editorially. The seed now skips Alice when
chapters beyond order 2 exist, preventing later seed runs from replacing the first
two imported chapters. Avoid running seed and import concurrently.

Remaining editorial work: real generation for five books, manual proofreading,
importing the reviewed corpus, optional provider comparisons, and reporting actual
paid corpus cost. Test fixtures do not replace that editorial work.

### Hand fixes

Finish collection before editing. Back up the chapter JSON, then correct its text,
title, vocabulary or quiz in content/<slug>/chNN.json. Keep order, hash and
generatedDigest unchanged. Generated files carry a digest of their JSON values;
submit/collect reruns detect edits, preserve the edited file byte-for-byte, and
protect it from late batch results and further automatic repair calls. Whitespace
and key ordering alone do not count as content edits.

Run content:collect --book <slug> after editing to refresh report.json and the
cache. Collection without --book applies the same protection to every job. The
report recomputes quality from the edited values and marks handEdited; it is the
authoritative metrics report, since edited chapter files are not rewritten.
Edits that pass all checks replace cached output; edits that fail checks or omit
required content remove any older cache entry. Import edited books with
content:import --book <slug> --hand-fixed to attest manual review. The flag never
waives required texts, vocabulary, quiz, or configured overview validation.

Malformed JSON or invalid output structure stops reconciliation without replacing
the file. Correct it and rerun collect. Legacy artifacts without generatedDigest
are conservatively protected as manual edits. If an old file is only an unedited
placeholder, back up both the file and job checkpoint. Remove only that confirmed
unedited placeholder and set its chapter's handEdited flag to false in the job
checkpoint before collecting again. Earlier job checkpoints gain configured overviews on load while
retaining their existing batch IDs and usage. Avoid editing while a pipeline
command is running.

## Public Backend API (Phase 4)

`GET /api/books` accepts `page` (default 1, maximum 100000), `limit` (default 12,
maximum 50), `q` (trimmed, 1-200 characters; literal, case-insensitive title or
author search), and `genre` (trimmed, 1-100 characters; exact case-insensitive
match). Repeated, array, unknown, and invalid query parameters return 400.
Empty or out-of-catalog pages return an empty list; `totalPages` is 0 for no matches.

- `GET /api/books/:slug`: book details and available levels in reading order.
- `GET /api/books/:slug/summaries/:level`: overview and ordered chapter metadata.
- `GET /api/chapters/:id`: content, book slug/title, level, and previous/next IDs.
- `GET /api/genres`: sorted `{ name, bookCount }` entries.
- `GET /api/health`: exactly `{ "status": "ok" }`, without database access or rate limiting.

Levels accept BEGINNER, INTERMEDIATE, and ADVANCED case-insensitively. Slugs use
lowercase letters/digits separated by hyphens (maximum 200 characters); chapter
IDs use Prisma's 25-character CUID format.
Success responses are `{ data }`; book lists also have
`meta: { page, limit, total, totalPages }`. Errors use
`{ error: { code, message, details? } }`, including `VALIDATION_ERROR` (400),
`INVALID_JSON` (400), `PAYLOAD_TOO_LARGE` (413), `NOT_FOUND` (404),
`RATE_LIMITED` (429), `BAD_REQUEST` (other 4xx), and `INTERNAL_ERROR` (500).
Validation details contain field paths/messages; internal error details stay private.
Shared Zod request/response contracts and inferred types live in `packages/shared`.

Swagger UI: <http://localhost:4000/api/docs>; OpenAPI 3 JSON:
<http://localhost:4000/api/docs.json>. Documentation schemas derive from shared Zod
schemas. Tests inject repositories and require no database.

API environment settings (see `apps/api/.env.example`): `CORS_ORIGIN` is a
comma-separated allowlist (default `http://localhost:5173`),
`RATE_LIMIT_WINDOW_MS` defaults to 60000, `RATE_LIMIT_MAX` to 100, and `LOG_LEVEL`
to `info` (silent during tests). `TRUST_PROXY` defaults to `false`; set `true`
behind Render/Koyeb only when requests come through the trusted nearest proxy.
The app trusts one hop when enabled; restrict direct access to that deployment.
Pino redacts authorization/cookie headers. SIGINT/SIGTERM close the HTTP server
and disconnect Prisma.

## Frontend MVP (Phase 5)

Routes: `/`, `/books`, `/books/:slug?level=beginner`, `/read/:chapterId`,
and `/about`, plus a 404 page. Search is debounced by 400ms; search, genre,
and page live in the URL. Invalid filters are normalized and empty values never
reach the strict API. Partial or missing levels and empty chapters have explicit
states. Cover failures use a local typographic fallback.

React Router splits pages into lazy chunks. TanStack Query validates all fetched
success/error bodies against shared Zod contracts and passes cancellation signals.
Queries stay fresh for five minutes, do not refetch on window focus, and retry
server failures once; 429 responses require a manual retry after a short wait.
Level switching matches chapter order, then the nearest order (earlier on a tie).
Zustand persists only text size (16–28px, default 20px) and light/dark mode locally.

The Tailwind v4 design uses Be Vietnam Pro and Source Serif 4 with non-blocking
Google Fonts stylesheets and system fallbacks. Reader text is 65ch wide with 1.7
line height. Themes use ink on cream and cream on warm dark brown; yellow/orange
controls always use ink. Reading help uses a native dialog for modal focus
trapping, Escape dismissal, labeling, and focus restoration.

### Original artwork and licenses

Pip the bookworm (happy, confused, surprised), pixel sprout/tree/forest icons,
and spark decorations are original SVG drawings created for EasyReading in
`apps/web/src/components.tsx`. No external mascot or reference-site artwork was
copied. These original SVG artworks are released under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
Open Library supplies remote covers; Project Gutenberg supplies source texts.
See [NGSL attribution](packages/content-core/wordlists/ATTRIBUTION.md) for exact
wordlist provenance and license. The About page explains AI-summary limitations.

### Frontend checks and deployment

`pnpm --filter @easyreading/web test` runs Vitest/jsdom tests for the API client,
URL normalization, chapter mapping, preference persistence, and UI interactions.
Full checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`,
and `pnpm format:check`.

Production hosting must rewrite frontend routes to `index.html` and route
`/api` to the backend; Vite's development proxy is absent from built files.
The catalogue needs a seeded PostgreSQL database and running API.
Lighthouse targets are Performance ≥85 and Accessibility ≥90. Measure against a
running production build and representative API; unit tests do not establish
these scores. Check routes at 375, 768, and 1280px with keyboard navigation,
failed covers, and both reader themes.

Measure Lighthouse on a production build: run `pnpm --filter @easyreading/web build`
and `pnpm --filter @easyreading/web exec vite preview`, then audit port 4173.
Never measure Lighthouse on the development server.

For authenticated testing with `vite preview`, add `http://localhost:4173` to
the API's `CORS_ORIGIN` (for example,
`CORS_ORIGIN=http://localhost:5173,http://localhost:4173`) and restart the API.
The default allowlist contains only port 5173, so login/refresh/logout requests
from preview's port 4173 are rejected by the Origin check until it is added.
If you use `127.0.0.1` or HTTPS, allowlist that exact origin instead. Ensure
preview routes `/api` to the running backend as well; the static build alone
does not supply an API.

## Authentication and personal reading (Phase 6)

Accounts use **Sign in with Google only**, through Google Identity Services' ID
token callback. There is no client secret or redirect flow. The official Google
button loads its SDK only on `/login`, with script-load retry, one initialization
per client, and cleanup of callbacks when the page unmounts. `/register` redirects
to `/login` with a validated internal return path.

Google Cloud Console setup:

1. Create/select a Google Cloud project. Configure its OAuth consent screen
   (Google Auth Platform **Branding** and **Audience**): app name, support/contact
   email, and appropriate audience. If the app is in testing, add your Google
   account as a test user.
2. In **Clients** (or APIs & Services → Credentials), create an OAuth client ID
   with application type **Web application**. Add both `http://localhost` and
   `http://localhost:5173` as authorized JavaScript origins. Add exact HTTPS
   frontend origins for deployment, and `http://localhost:4173` when using preview.
   This callback flow needs no authorized redirect URI.
3. Put that same public Web client ID in `GOOGLE_CLIENT_ID` in `apps/api/.env`
   and `VITE_GOOGLE_CLIENT_ID` in `apps/web/.env` (copy the `.env.example` files).
   Restart the API and Vite after changing them; rebuild the frontend for a
   changed production Vite variable. Never put a client secret in the frontend.
4. Keep the API's `CORS_ORIGIN` in sync with the frontend origins, including port
   4173 for preview. Google Console's allowlist and the API allowlist are separate.

See [Google's client setup guide](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)
and [server-side ID token verification](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token).
Missing configuration shows a clear sign-in-not-configured state on the web and
returns 503 from the API; development and tests can still start. Production
requires `GOOGLE_CLIENT_ID` and `JWT_SECRET`.

The API verifies signature, audience, issuer, expiry and `email_verified`, using
`google-auth-library`. Invalid tokens return a generic 401; Google key retrieval
failures return a retryable 503. Accounts are found only by the immutable Google
subject, never by matching email. A new subject whose email is already taken
returns 409 without linking accounts. Concurrent first logins for the same subject
resolve to one user. Initial names come from Google (trimmed to 80 characters,
falling back to the email local part). Subsequent logins preserve edited names,
levels and roles. Changed emails update unless another account holds the address;
in that case the existing account keeps its stored email and identity. Credentials
and Google subjects are never returned or logged.

Access tokens are HS256 JWTs valid for
15 minutes; the browser keeps them in memory. Set `JWT_SECRET` to at least 32
random characters in production. Development/test instances use an ephemeral
random secret when it is absent, so restarting the API invalidates access tokens.
Do not put secrets in Git or shell arguments.

Refresh tokens are opaque random values. Only SHA-256 hashes are stored in the
new `RefreshToken` table. The new migration is
`apps/api/prisma/migrations/20261204000001_refresh_tokens/migration.sql`; apply it
with the existing deployment migration process after reviewing it. It adds a
table and indexes. The subsequent
`20261204000002_google_only/migration.sql` removes the old authentication column
and adds unique, non-null `googleSub`. It locks the User table and **fails if any
users exist**, rather than deleting accounts or inventing Google identities. The
initial migration stays unchanged. Review both migrations before applying them;
no migration was applied as part of this implementation. The seed creates no users.
No database is needed for tests or Prisma client generation.

Every refresh consumes its token and inserts a replacement within one transaction.
A PostgreSQL transaction advisory lock on the family serializes refresh, reuse
detection and logout, with a conditional consume as an additional guard. Reuse
within 10 seconds returns `409 REFRESH_CONFLICT` without revocation or cookie
clearing; later reuse revokes the entire family. Logout also revokes the family.
Refresh expiry is 30 days from issuance. Access tokens remain valid until expiry.

The refresh cookie is always `HttpOnly; Secure; SameSite=Strict; Path=/api/auth`,
with an expiry. Deploy the frontend and `/api` on the same HTTPS origin (the
Strict cookie deliberately excludes cross-site deployment). For local work use
localhost in a browser that supports Secure localhost cookies, or an HTTPS dev
proxy. Do not disable the Secure flag. Cookie endpoints reject a present Origin
outside `CORS_ORIGIN`. Auth and `/me` responses have `Cache-Control: no-store`.
`AUTH_RATE_LIMIT_MAX` (10) and `AUTH_RATE_LIMIT_WINDOW_MS` (60000) control a
separate Google sign-in limiter; refresh does not consume that budget.
The general API rate limit still applies.

| Endpoint                                 | Behavior                                                                            |
| ---------------------------------------- | ----------------------------------------------------------------------------------- |
| `POST /api/auth/google`                  | Strict `{ credential }` Google ID token (1–8192 characters); starts a session (200) |
| `POST /api/auth/refresh`                 | Rotates cookie; returns user and accessToken                                        |
| `POST /api/auth/logout`                  | Revokes family; clears cookie; idempotent                                           |
| `GET /api/me` / `PATCH /api/me`          | Profile; update displayName/preferredLevel only                                     |
| `GET /api/me/progress/:chapterId`        | Saved progress or null; unknown chapter is 404                                      |
| `PUT /api/me/progress/:chapterId`        | `{ progressPercent: 0..100 }`; last write wins                                      |
| `GET /api/me/continue-reading`           | Latest chapter per book, at most 12; advances at 98%, omits completed books         |
| `GET /api/me/bookmarks`                  | The authenticated user's saved books                                                |
| `PUT` / `DELETE /api/me/bookmarks/:slug` | Idempotent bookmark toggle                                                          |

All personal endpoints use a bearer token and scope data to its subject.
`requireAuth` returns 401; `requireRole('ADMIN')` returns 403 for other roles.
There are no public admin routes yet. Shared Zod contracts validate request and
response bodies; Swagger documents the new endpoints and security schemes.

Frontend routes are `/login`, `/register`, `/profile` and `/library`. Protected
pages wait for silent session bootstrap; transient failures show retry instead
of redirecting to login. Login returns to a validated internal path. The client
shares a refresh within each tab, serializes session cookie operations across
tabs using Web Locks, and falls back to a localStorage bakery lock with renewable
leases. Storage contains lock/event metadata only, never tokens. Logout clears
local state and propagates to other tabs only after the server confirms family
revocation and cookie clearing. If logout fails (including offline, 5xx or 429),
the account stays signed in and Profile displays an error with a retry action.
Confirmed logout also calls Google's `disableAutoSelect` when the SDK is present.
Session generations discard stale responses, and changing users
clears personal query caches. Network, 5xx and 429 refresh failures preserve the
current account. Cross-tab locking requires browser storage to be available when
Web Locks is unavailable.
Proactive refresh uses the token's lifetime (`exp - iat`) from its monotonic
receipt time, so a skewed or adjusted client wall clock cannot create a refresh
loop. Continue reading uses one joined PostgreSQL query, returning at most 12
latest positions per book without fetching chapter text or neighbours per row.

The home page shows Continue reading, book details offer bookmarks, and My library
lists saved books. Profile's default level applies when a book URL has no `level`
parameter, with a fallback to an available level. Guests retain catalogue/reader
access. Reader progress is relative to the article, saves after scrolling settles
and every three seconds while dirty. All progress writes use fetch keepalive;
newer pending positions flush on chapter
exit, pagehide and visibility hidden. Restoration waits for saved progress and
fonts, happens once, and respects a reader who already scrolled, including during
session bootstrap. A pre-restore scroll neither moves the page nor overwrites
the saved position: saving waits for another scroll after restoration is ready.
Superseded writes are aborted to prevent older automatic retries after a newer
flush; a server write already accepted cannot be recalled by the browser. Failed loads
pause saving to avoid overwriting a good saved position. Short chapters count as
read. Keepalive remains best effort when offline or a browser forcibly terminates;
normal saves automatically refresh expired access tokens.

Auth tests use an injected Google verifier and in-memory repositories, with no
Google/network calls. Adapter tests mock the Google library and cover claim
validation and upstream-error mapping. Auth tests also cover rotation, concurrent
consumption, grace/reuse, logout, roles, strict validation, profile, progress and
bookmark isolation. Prisma adapter tests verify transaction/lock/conditional
query construction; actual PostgreSQL concurrency and migration application
should also be checked on a throwaway database before deployment. Web tests
cover refresh/retry, single-flight and fallback locks, transient failure, stale
sessions, guards/cache isolation and progress restore/flush protection.

## Learning features (Phase 7)

The reader supports dictionary lookup, saved vocabulary, speech and a chapter quiz.
Click an English word without selecting text to look up its meaning.
Contractions and hyphenated words stay together. A modal opens
immediately, traps focus through the native dialog, closes with Escape and restores
focus. Words do not add thousands of tab stops. Inline spans preserve serif text,
selection and article-based progress; quiz and mascot appear outside the article.

The browser calls the free Dictionary API directly at
`https://api.dictionaryapi.dev/api/v2/entries/en/<encoded-word>`. Requests time out
and abort after eight seconds. Zod validates responses. Successful definitions
persist across reloads in a versioned localStorage cache, validated on read and
bounded to 100 words. Unavailable, corrupt or full storage does not prevent lookup.
Inflight requests are deduplicated; 404 misses are cached only for the session.
A preconnect warms the connection; only words requested by the user are fetched.
Closing the popup ignores stale results while the shared
request finishes for the cache. Network, timeout, invalid JSON/schema and server
errors remain retryable. Pronunciation is available while loading and on misses or
errors. Only absolute HTTPS audio URLs play. Media errors, rejected playback or
failure to start within 1.2 seconds fall back to browser speech in en-US; missing
audio also uses browser speech. After a remote audio failure, subsequent clicks
use browser speech for the rest of the session. An error appears only if neither
method works. Pronouncing stops chapter ReadAloud, including paused speech.
Closing the popup or changing words stops pronunciation and ignores late events.
No paid API is used by these learning features.

Authenticated readers can save a definition, context sentence and chapter reference.
Guests see a login link. The protected **Từ vựng** page at `/vocabulary` lists,
filters, deletes and reviews saved words. Review snapshots all pages in alphabetical
order; marking a word remembered/unremembered persists mastery and advances only
after success, regardless of background refetches. List controls are disabled during
a review. Deleted chapters leave a null chapter reference and preserve the word.
All personal queries use the existing `['user', id, ...]` keys and session-change
cache clearing; protected requests use the existing refresh/auth fetch helper.

| Endpoint                         | Contract                                                                               |
| -------------------------------- | -------------------------------------------------------------------------------------- |
| `GET /api/me/words?after=<word>` | At most 100 words; follow `next` as `after` until null                                 |
| `PUT /api/me/words`              | Strict word/definition/contextSentence/chapterId; idempotent upsert, preserves mastery |
| `PATCH /api/me/words/:word`      | Strict `{ mastered: boolean }`; missing word returns 404                               |
| `DELETE /api/me/words/:word`     | Idempotent deletion                                                                    |

Every endpoint scopes writes and reads to the bearer subject, uses no-store, and
rejects unknown fields. Words are lowercase ASCII English tokens (up to 100 chars,
internal apostrophes/hyphens supported); definition and context limits are 4000 and
2000 chars. Unknown non-null chapter IDs return 404. OpenAPI includes these contracts.

Read aloud uses the browser Web Speech API with play, pause, resume, stop and speed.
Long sentences split into chunks of at most 180 characters. Changing speed during
playback restarts the current chunk at the new rate. While paused, speed changes
take effect only on resume; an unchanged rate resumes at the paused position.
Changing chapter/level or leaving cancels speech.
Generation guards discard stale utterance callbacks. Unsupported browsers display a
quiet explanation. Available voices and speech quality depend on the browser/device.

Chapter quizzes grade locally, show correct answers and change Pip's mood. Answers
reset on chapter navigation; empty quizzes render nothing. Additive migration
`apps/api/prisma/migrations/20261205000000_learning/migration.sql` adds JSONB
`Chapter.quiz` and boolean `SavedWord.mastered`; no real database migration is
applied by tests or client generation. Review and apply it separately before using
this version against an existing database. Initial migrations and the progress CHECK
are preserved. Rerun seed separately for sample quiz data; this implementation does
not run the seed against a database.

Pipeline prompt version is now 3.2.0. Import persists quiz for every level; schema
requires 3–5 questions, four options and an answer index 0–3, including hand-fixed
artifacts. Older one-question artifacts require manual correction before import;
hand-fixed waives quality thresholds, never quiz structure. Invalid/legacy stored
quiz JSON is safely exposed as an empty quiz. Seed questions cover shared facts
present in every level. Quiz semantic coherence is an editorial review responsibility.

Offline tests mock Dictionary API, Google, speech synthesis and repository/database
ports. They cover cache/misses/retries/timeouts, save/auth/isolation/pagination,
mastery/delete, stable flashcards, speech cancellation, quiz grading/reset, import
persistence/schema and seed quiz facts. Real-browser speech/audio behavior and actual
PostgreSQL migration application remain deployment checks.

## Admin (Phase 8)

Sign in with Google, then open `/admin`. Only users whose access token has the
ADMIN role see the Admin navigation or access these pages. Other signed-in users
see a 403 view; guests return through the existing login flow.

To grant your own account access, run this SQL yourself against the intended
local/development database, using the email of an account that has already signed in:

```sql
UPDATE "User" SET "role" = 'ADMIN' WHERE "email" = 'you@example.com';
```

Sign out and sign in again to obtain a token with the new role. Role changes take
effect in newly issued tokens; existing access tokens expire within 15 minutes.
No schema changes or database migrations are needed for Phase 8.

Admin supports book CRUD, one summary per book/level, overview edits, chapter CRUD
and quiz JSON editing (3–5 questions, four options, answer index 0–3). Deleting a
book or summary also deletes its dependent content; the UI asks for confirmation.
Chapter content saves recompute word count, Flesch and reading time at 200 words
per minute on the backend. Quality reports run the shared validator with the
current NGSL lexicon and support pagination and a failing-only filter. Because
pass/fail is derived rather than stored, the report scans bounded batches with
joined book/level context and filters before pagination; very large catalogs will
require additional validation caching in a later phase.

Configure `apps/api/.env` using `apps/api/.env.example`:

- `ANTHROPIC_API_KEY`: backend only; leave empty to disable AI (503 AI_NOT_CONFIGURED).
- `LLM_MODEL`: the existing Claude provider model, default `claude-haiku-5-5`.
- `AI_RATE_LIMIT_MAX=20`, `AI_RATE_LIMIT_WINDOW_MS=3600000`: per admin user quota.

“Tạo lại bằng AI” calls the provider's normal API, returns an unsaved preview,
validation scores/reasons and estimated USD cost from token usage. Review facts
and quiz compatibility, then choose “Lưu” to update content or discard the preview.
The database does not retain Gutenberg originals: regeneration uses the same-order
ADVANCED chapter as the richest available source, falling back to current content.
The prompt treats source text and quizzes as untrusted data. Generation never
changes the quiz or saves automatically. Provider failures return sanitized 502
AI_UPSTREAM_ERROR; quota exhaustion returns 429 RATE_LIMITED. The AI quota is
independent of the generic API limiter. Rate-limit state is process-local; multiple
API instances need a shared rate-limit store before scaling horizontally.

All admin endpoints live under `/api/admin`, require a bearer ADMIN token and use
`Cache-Control: no-store`. Swagger at `/api/docs` documents schemas and errors.

Shared providers, prompts, schemas, validator and licensed wordlists now live in
`@easyreading/content-core`. The pipeline retains thin re-exports. Wordlists resolve
relative to that package, including in API tsx development and built production.
The API keeps content-core external; its workspace dependency and wordlists must
be deployed alongside the API. `pnpm install` prepares its JavaScript output and
`pnpm build` rebuilds it in workspace dependency order. After editing content-core
in development, run `pnpm --filter @easyreading/content-core build`.

The optional admin “Thêm sách mới” batch-job workflow is intentionally not implemented.
All admin API tests use an in-memory repository and fake providers; no real database
or paid LLM calls are needed.
