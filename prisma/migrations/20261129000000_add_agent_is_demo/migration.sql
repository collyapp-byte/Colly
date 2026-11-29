ALTER TABLE "Agent" ADD COLUMN IF NOT EXISTS "isDemo" BOOLEAN NOT NULL DEFAULT false;

UPDATE "Agent" SET "isDemo" = true WHERE "email" LIKE '%@colly.test' AND "isDemo" = false;
