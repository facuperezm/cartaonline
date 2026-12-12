CREATE TABLE "AuthUser" (
 id text PRIMARY KEY, name text NOT NULL, email text NOT NULL UNIQUE,
 "emailVerified" boolean NOT NULL DEFAULT false, image text,
 "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now()
);

-- Never merge owners if two legacy emails differ only in case. A uniqueness
-- violation aborts this migration for manual reconciliation before cutover.
INSERT INTO "AuthUser" (id,name,email,image,"createdAt","updatedAt")
SELECT "userId",name,lower(trim(email)),"imageUrl","createdAt","updatedAt"
FROM "User" WHERE "deletedAt" IS NULL;

CREATE TABLE "AuthSession" (
 id text PRIMARY KEY, token text UNIQUE NOT NULL,
 "userId" text NOT NULL REFERENCES "AuthUser"(id) ON DELETE CASCADE,
 "expiresAt" timestamptz NOT NULL, "ipAddress" text, "userAgent" text,
 "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON "AuthSession" ("userId");

CREATE TABLE "AuthAccount" (
 id text PRIMARY KEY, "accountId" text NOT NULL, "providerId" text NOT NULL,
 "userId" text NOT NULL REFERENCES "AuthUser"(id) ON DELETE CASCADE,
 "accessToken" text, "refreshToken" text, "idToken" text, scope text, password text,
 "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz,
 "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now(),
 UNIQUE ("providerId","accountId")
);
CREATE INDEX ON "AuthAccount" ("userId");

CREATE TABLE "AuthVerification" (
 id text PRIMARY KEY, identifier text NOT NULL, value text NOT NULL,
 "expiresAt" timestamptz NOT NULL, "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON "AuthVerification" (identifier);

CREATE TABLE "AuthRateLimit" (
 id text PRIMARY KEY, key text NOT NULL UNIQUE, count integer NOT NULL, "lastRequest" bigint NOT NULL
);
