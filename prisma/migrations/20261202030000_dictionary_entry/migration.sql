CREATE TABLE "DictionaryEntry" (
  "key" TEXT NOT NULL,
  "word" TEXT NOT NULL,
  "translation" TEXT NOT NULL,
  "phonetic" TEXT,
  "partOfSpeech" TEXT,
  CONSTRAINT "DictionaryEntry_pkey" PRIMARY KEY ("key")
);
