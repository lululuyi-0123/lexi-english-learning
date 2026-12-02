ALTER TABLE "PracticeSession"
  ADD COLUMN "config" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "questionIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "currentIndex" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "skippedIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "status" TEXT NOT NULL DEFAULT 'active',
  ADD COLUMN "draft" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "activeHints" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "activeMs" INTEGER NOT NULL DEFAULT 0;
CREATE INDEX "PracticeSession_userId_status_startedAt_idx" ON "PracticeSession"("userId", "status", "startedAt" DESC);
