# Carta Online cutover

This release keeps Next.js, PostgreSQL, restaurant IDs and the existing Mercado Pago agreements. Run the migration separately from the application build. Rehearse on a private copy before applying it to a live database.

## Pre-merge checks

Run `pnpm check:release` with the intended production app environment injected by the hosting provider. It reads process variables only, reports names without values and makes no network requests. It checks required settings for email sign-in, paid checkout and media delivery. Configure Google and Mapbox in pairs when enabled. Verify the optional AI service separately. A passing check does not establish provider access. Keep owner exports and backups outside version control.

The CI job uses an isolated PostgreSQL service, a local SMTP inbox, simulated provider responses and an ephemeral Chromium profile. It dumps a legacy fixture before migration and restores into a fresh database. Check the original owner, printed QR, product price and agreement on a private production copy too. Never point CI or test fixtures at customer data.

## Existing restaurants

1. Take a restorable database backup. Record a sample of current QR destinations, product counts and payment references. Keep the old deployment and media available during the transition.
2. Verify that the existing Prisma history reaches `20260502123432_latest_mig_city`. Older databases need their original upgrade path reviewed before this release. The runner rejects incomplete migrations, unknown Prisma migrations and checksum changes. Leave the historical SQL in `prisma/migrations` unchanged. New SQL goes in numbered files in `drizzle`.
3. Freeze writes in the old app and identity provider. Reconcile every active owner's `User.userId` and email with Clerk's current verified primary email. Resolve missing, mismatched or duplicate addresses individually before proceeding. A cached contact email is insufficient proof of account ownership.
4. Prepare a protected JSON array from the independently verified records. Set `LEGACY_OWNERS_FILE` to its path in the migration environment only. The runner trusts that source and compares it to the database. It does not contact Clerk. Keep real records out of Git and logs. The example below contains fictional data.
5. Run `pnpm migrate` against the intended database using a direct connection. The transaction holds a migration lock, checks ownership and records checksums. An error rolls back pending changes. Rerunning after success skips the applied files. Empty databases need no identity file.
6. Check sign-in by email with a returning owner, a new owner and a staff member. Old Clerk sessions do not transfer. Confirm access to the correct stores and renewal dates, then check one printed QR and a previously hidden menu before opening writes. Route and reconcile any payment events received during the freeze.
7. If checks fail before reopening, keep writes paused, revert the deployment and restore the verified backup if the database transaction already committed. Reconcile all payment events before reopening. After new writes, preserve them before any rollback.

```json
[
  { "userId": "user_example", "email": "owner@example.test", "verified": true }
]
```

## Service checks

Media migration exits unsuccessfully in apply mode for failed copies, unrecognized links and changed rows. Review these before retrying. Preserve animations separately, since the WebP optimizer rejects multi-frame originals. Keep UploadThing available until the remaining references are resolved.

Reconcile any repeated payment notifications returning HTTP 503 with the provider. The local transaction may still be committing, or an old agreement may need manual reconciliation. Check a rejected monthly debit, an annual renewal and any agreements still marked active past their expected renewal date. An active provider status continues to grant access until a status change is received.

- **Better Auth** requires HTTPS in production, a stable unique secret, SMTP delivery and a working sender. Configure the exact public origin before the build. Google is optional. Set its callback to `/api/auth/callback/google` on that origin. Verify delivery, wrong codes, expiry, sign-out and the Google return flow with test accounts.
- **Mercado Pago** requires both the access token and webhook secret. Point the subscription and authorized-payment notifications to `/api/mercadopago`. Use test accounts for monthly and annual approval, retries, cancellations, grace and renewal. Reconcile any remote pending agreements after a network interruption before starting another checkout. No script reprices existing agreements. Multiple locations remain a sales inquiry for new customers. Verify the sales inbox in `src/config/plans.ts` before advertising assisted setup.
- **Cloudflare R2** uses separate private staging and delivery buckets. Restrict staging CORS to the application origin, PUT and Content-Type. Expire staged originals after one day. Set `R2_PUBLIC_URL` to a dedicated HTTPS origin without a path before building. Verify a logo, a cover and a product. Check 96, 320 and 640 px product variants and the 1280 px cover limit. Smaller originals retain their natural resolution.
- **Old media** stays readable at the original URLs. `pnpm migrate:media` counts eligible rows without fetching or changing files. `pnpm migrate:media --apply` is a separate write operation. It reads supported direct HTTPS links from utfs.io and the old UploadThing S3 host, checks the public copies byte for byte and updates only unchanged references. Originals remain in place. Review changed, failed and unsupported URLs before retiring the old service. Revalidate cached pages after an out-of-band copy.
- **AI** uses one attempt during the trial and three a month on paid Pro. The default estimated limits are US$0.12 per account per month and US$1 per day across the service, in Córdoba time. A zero daily cap pauses new requests. Set an independent provider budget and check the model rates in `src/lib/import-usage.ts`. Repeated files reuse completed drafts during the month. The database retains extracted drafts and costs. Decide a retention period before onboarding customers.
- **Monitoring** includes aggregate AI estimates on `/dashboard/uso` for the exact verified account ID in `USAGE_ADMIN_ID`. Leave it unset to disable access. Keep the seed account out of production. Server metrics cover errors, checkout, imports and image publishing. They require platform support to appear in production. Review the Córdoba pilot in [PILOT.md](PILOT.md).
