-- Additive only: preserve ReadingProgress's existing range CHECK.
ALTER TABLE "Chapter" ADD COLUMN "quiz" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "SavedWord" ADD COLUMN "mastered" BOOLEAN NOT NULL DEFAULT false;
