Database access belongs in this layer. Call `getPrismaClient()` from `prisma.ts`
when a repository needs a query; it lazily creates and reuses one client/pool.
Call `disconnectPrisma()` when a script or process finishes using the database.
The health endpoint reports that the API is running without checking PostgreSQL.

The public catalog uses explicit field selections and RepeatableRead transactions
for book count/page and chapter adjacency. Queries order books by title then ID.

Verified with the installed Prisma 7.10.1 client and read-only PostgreSQL queries:
`contains` with `mode: 'insensitive'` emits `ILIKE ('%' || $1 || '%')`, passing the
input unchanged. Case-insensitive `equals` also emits `ILIKE`. Both therefore need
`escapeLike` for backslash, percent and underscore, including exact genre filters.
Request validation rejects NUL before database access. Tests inspect the actual
repository query arguments without requiring a database.
