CREATE TABLE "MenuEditor" (
  "storeId" text NOT NULL REFERENCES "Store"(id) ON DELETE CASCADE,
  email text NOT NULL,
  PRIMARY KEY ("storeId", email)
);
CREATE INDEX ON "MenuEditor" (email);
