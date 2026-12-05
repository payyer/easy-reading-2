BEGIN;
LOCK TABLE "User" IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM "User") THEN
        RAISE EXCEPTION 'Google-only migration requires an empty User table; existing accounts must be migrated explicitly';
    END IF;
END $$;
ALTER TABLE "User" DROP COLUMN "passwordHash", ADD COLUMN "googleSub" TEXT NOT NULL;
CREATE UNIQUE INDEX "User_googleSub_key" ON "User"("googleSub");
COMMIT;
