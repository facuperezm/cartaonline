CREATE TABLE "MenuImport" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" text NOT NULL REFERENCES "User"("userId") ON UPDATE CASCADE ON DELETE CASCADE,
  "month" text NOT NULL,
  "trial" boolean NOT NULL,
  "digest" text NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "status" text NOT NULL CHECK ("status" IN ('pending','failed','done')),
  "inputTokens" integer,
  "outputTokens" integer,
  "costMicros" integer NOT NULL CHECK ("costMicros" >= 0),
  "draft" jsonb
);
CREATE INDEX "MenuImport_account_month" ON "MenuImport" ("userId","month");
CREATE UNIQUE INDEX "MenuImport_one_trial" ON "MenuImport" ("userId") WHERE "trial";
