Database access belongs in this layer. Call `getPrismaClient()` from `prisma.ts`
when a repository needs a query; it lazily creates and reuses one client/pool.
Call `disconnectPrisma()` when a script or process finishes using the database.
The health endpoint reports that the API is running without checking PostgreSQL.
