CREATE TABLE "GrammarExercise" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "itemId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "prompt" TEXT NOT NULL,
  "answer" TEXT NOT NULL,
  "acceptedAnswers" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "choices" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "explanation" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GrammarExercise_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "GrammarExercise_userId_kind_idx" ON "GrammarExercise"("userId","kind");
ALTER TABLE "GrammarExercise" ADD CONSTRAINT "GrammarExercise_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GrammarExercise" ADD CONSTRAINT "GrammarExercise_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "KnowledgeItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
