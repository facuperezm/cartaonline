-- Only agreements already on file keep the original three-location quota.
ALTER TABLE "Subscription"
  ADD COLUMN "locationLimit" integer NOT NULL DEFAULT 1 CHECK ("locationLimit" > 0),
  ADD COLUMN "annual" boolean NOT NULL DEFAULT false,
  ADD COLUMN "checkoutUrl" text;

UPDATE "Subscription" SET "locationLimit" = 3 WHERE "planType" = 'PRO';
