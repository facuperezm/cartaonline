<div align="center">
    <img src="public/favicon.ico" height="50px" width="auto" /> 
<h3>
 cartaonline.
</h3>
<p>Cartaonline is a streamlined store management application designed specifically for local restaurants. It provides an intuitive platform for restaurants to effortlessly upload and manage their menus.</p>

<span>&nbsp;✦&nbsp;</span>
<a href="https://cartaonline.facupm.dev">Live website</a>
<span>&nbsp;✦&nbsp;</span>

![App Screenshot](./public/screenshot.webp)

</div>

## Stack

Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, Radix and TanStack Table. PostgreSQL stores menu, billing and identity data through Drizzle and a bounded pg pool. Better Auth handles email codes and optional Google sign-in. Owners can enable Mercado Pago subscriptions. Images use Cloudflare R2 and Sharp. Menu transcription uses AI SDK with OpenAI.

## Local setup

Use Node 24 and the pnpm release pinned in package.json. Copy `.env.example` to `.env` if the file does not already exist. Configure a dedicated local PostgreSQL database, a unique random `BETTER_AUTH_SECRET` of at least 32 characters, `NEXT_PUBLIC_APP_URL`, `SMTP_URL` and `SMTP_FROM`. The email flow needs a working mailbox or local SMTP capture service.

```sh
pnpm install --frozen-lockfile
pnpm migrate
pnpm seed
pnpm dev
```

The optional local seed adds Casa Córdoba and a sample dish without clearing tables. See [the cutover guide](MIGRATION.md) before running migrations against an existing installation. Google, R2, OpenAI, Mapbox and Mercado Pago are optional for local development.

## Restaurant workflows

- Open `/demo` for a fictional café with five styles. Open `/crear` to paste up to 30 rows before signup. Each row contains section, dish and price in pesos, separated by tabs or semicolons. Continue in the same tab to retain the draft.
- The first restaurant starts a 14-day Pro trial without a card. Gratis allows one location and 15 products. Pro allows one location and unlimited products at ARS 29,900 monthly or ARS 299,000 annually. Existing Pro agreements keep their previous terms and three-location allowance. Assisted setup is a separate ARS 49,900 inquiry by email.
- Review AI drafts before publishing. Trial owners get one attempt and paid Pro owners get three per calendar month. A successful repeat of the same file within the same account and month reuses the stored draft. Failed attempts reserve budget. Originals are sent to OpenAI for transcription.
- Owners manage their team by verified email per location. They notify invitees directly. Managers edit products and see visits and WhatsApp clicks. Staff can update availability. Owners manage schedules, uploads, settings, access and billing.
- Printed links keep the store ID. City changes redirect to the canonical address. Paused menus hide restaurant data. Published items and schedules remain visible after trial expiry. New additions follow the current plan.

## Verification

Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`. Oxlint runs with type information and `pnpm format` uses Oxfmt. The optional `pnpm hooks:install` installs Lefthook in the checkout. Renovate configuration is in `renovate.json` and requires the repository integration.

For integration tests, export the disposable loopback `DATABASE_URL` to the shell. Run `pnpm test:db` with permission to create and drop isolated test schemas. The tests use local fixtures and simulated payment responses.

For browser tests use the seeded local database, an installed Playwright Chromium shell and the following environment in both terminals. Use a fresh database for each test session. Never point these tests at customer data. The test suite creates accounts and menus. It listens for local email codes on port 25271 while running.

```sh
export NEXT_PUBLIC_APP_URL=http://127.0.0.1:3217
export SMTP_URL=smtp://127.0.0.1:25271
export SMTP_FROM=carta@example.test
export USAGE_ADMIN_ID=demo-owner
```

Run `pnpm build` and `pnpm start --hostname 127.0.0.1 --port 3217` in the first terminal. Run `pnpm test:e2e` in the second. Set `CHROMIUM_PATH` only for a separate Chromium headless shell. Playwright uses isolated contexts, a mock keychain and no saved authentication state. Tests include a local menu performance sample.

Review the [Córdoba pilot](PILOT.md) before onboarding real businesses.

## 📈 Planned Features

- [x] AI-powered menu import from images/PDFs
- [ ] MercadoPago payment integration for online orders
- [x] Gratis and Pro subscription tiers with a 14-day trial for new owners
- [ ] Analytics dashboard (sales, customer behavior, product performance)
- [ ] Multi-language support
- [ ] Customer review system
- [ ] Promotions and discount codes
- [ ] Advanced SEO optimizations

## Author

- [Facundo Perez Montalvo](https://facuperezm.com)

[![portfolio](https://img.shields.io/badge/my_portfolio-000?style=for-the-badge&logo=ko-fi&logoColor=white)](https://facuperezm.com)
[![linkedin](https://img.shields.io/badge/linkedin-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/facuperezm/)
[![github](https://img.shields.io/badge/github-555?style=for-the-badge&logo=github&logoColor=white)](https://github.com/facuperezm)
