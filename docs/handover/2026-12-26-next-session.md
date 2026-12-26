# Handover: Invoicemonk, next session (written 26 Dec 2026)

Paste this into a new session: *"Read docs/handover/2026-12-26-next-session.md and continue from 'Next work'."*

## 1. The product and the setup

- **Invoicemonk:** compliance-first invoicing SaaS. Web app at https://app.invoicemonk.com, marketing site at https://invoicemonk.com (separate project, not in this repo).
- **Stack:** Vite + React 18 + TypeScript + shadcn/ui + TanStack Query; Supabase (Postgres, Auth, Edge Functions in Deno); Vercel hosts the web app; Brevo sends email; Stripe and Paystack take payments; PostHog, GA and Sentry for analytics and errors.
- **Supabase project:** `skcxogeaerudoadluexz` (the owner's own Supabase account, org "Invoicemonk Limited", free plan; logs are kept for only 1 day).
- **Lovable project:** `083179fa-7151-46d5-911e-87c00e5b8c8d`. Lovable edits and GitHub `main` sync both ways. The Lovable workspace is out of credits.
- **Deploys:**
  - **Web app:** pushing to `main` triggers a Vercel deploy within a few minutes.
  - **Edge functions:** a push to `main` also redeploys changed functions automatically. This was verified for `generate-report`: the deployed code matched the commit byte for byte.
  - **Database migrations:** these are **not** applied by a push. Apply them in the Supabase SQL editor, then commit the migration file so the repo matches.
- **Rules (see AGENTS.md):** never force-push or rewrite pushed history (it breaks Lovable). Never move storage objects with SQL. Product events go in `lifecycle_events` via `log_product_event` triggers. Lifecycle emails stay in test mode.
- **Warning:** Lovable says this Supabase database is **also connected to a project in another Lovable workspace**, which can overwrite secrets and integrations. The owner hasn't identified it yet.

## 2. What was fixed in the 26 Dec session (all on `main`)

| Commit | What |
|---|---|
| `a25476e` | **Sign-up was broken from 26 Nov to 26 Dec 2026** ("Database error saving new user"). The paid-only migration `20261126060541` added a guard to `provision_starter_subscription()` that blocked the auth trigger. The fix trusts `session_user = supabase_auth_admin`. Applied to production and verified with a live sign-up. |
| `456f412` | Turnstile: the old site key was rejected (400020). New key `0x4AAAAAAFOTWcJfZcsIw9ag` lives in `src/lib/turnstile.ts`, with a shared `TurnstileWidget` and no silent bypass. `app.invoicemonk.com` was added to the widget's hostnames. |
| `76ac4a9` | Bug batch: the Invoice Register counted voided invoices as outstanding (fix verified live: ₦0). Client name check rejected real names ("Nathan", "Google"). TIN now required for company clients only. Expense Inbox had a render loop. PDF print window was blocked by popup blockers. Issuing now asks for confirmation. Friendly send errors. Accounting is now gated by the plan's `accounting_enabled` flag. Copy fixes. |
| `e39a7f1` | Receipt send dialog: friendly error messages. |

**Email outage:** every app email (invoices, receipts, reminders) failed from **6 Oct to 26 Dec 2026** because the Brevo API key was disabled. The owner replaced `BREVO_API_KEY` (and the Supabase SMTP password); a test receipt sent successfully at 13:38 on 26 Dec. Customers who sent invoices in that window may not know they never arrived.

## 3. Still open (not done)

**Owner to verify:**
- **Sign-up and Turnstile:** do a real sign-up with Turnstile. If it fails, `TURNSTILE_SECRET_KEY` doesn't match the widget.
- **PDF download:** check it on the live site; the automated browser can't test popups.
- **Test email:** confirm the test receipt email arrived.

**Known bugs still to fix:**
- **False "Viewed" status:** an invoice is marked "Viewed" when the owner opens the client link. It needs a server change in the `view-invoice` function.
- **Overlap:** the Tawk.to chat bubble covers the feedback prompt's buttons; the feedback prompt shows on every page.
- **Breadcrumb:** always reads "Dashboard > Dashboard".
- **Plan names don't match:** "Free" / "Starter (legacy)" / "Pro, SME, Biz". Billing shows USD prices to Nigerian accounts. Public pages still say "Start Free" although sign-up is paid-only.
- **Numbering:** one invoice is numbered `INV-1784138840117` (timestamp fallback); receipt numbering changed format.
- **Formatting:** product prices show without thousands separators.
- **Payment History:** the card cuts off the amount column.
- **Tracking:** the security rules in `vercel.json` (CSP) block Google Analytics image beacons and Sentry ingest; allow `*.googletagmanager.com` in img-src and Sentry's ingest host in connect-src.
- **Dependencies:** GitHub Dependabot reports 11 vulnerabilities (1 critical, 2 high).
- **Lint:** about 400 lint errors, mostly `any`. Leave them unless touching a file.
- **Supabase-level CAPTCHA:** enforcement is OFF, pending confirmation that the mobile app (if live) can send Turnstile tokens.

**Test data left in the owner's account:** invoice **INV-0063** (₦1,000, issued and paid, labelled "TEST … app audit") and receipt **RCP-B42A-0002**. A test user "IM Audit Test" (the owner's Gmail `+imtest1` alias) was created on 26 Dec.

**Testing notes:**
- **Admin bypass:** the owner's account is a **platform admin**, so it skips every plan limit. Use a non-admin account to test gating.
- **Local testing:** `npx vite` on port 8080 runs against the **production** database.
- **Logout ends every session:** logging out calls `signOut({scope:'global'})`. A logout on any device kills every session, and server functions then return 401 "Invalid or expired token" while the page still looks logged in.
- **Free plan limit:** 3 invoices a month.

## 4. Customer picture (from the database, 26 Dec)

About 175 businesses; only about 35 have ever issued an invoice; 58 never set a country.

| Country | Businesses | Issued an invoice |
|---|---|---|
| Nigeria | 32 | 8 |
| US | 28 | 11 |
| UK | 10 | 3 |
| France | 9 | 3 |
| Saudi Arabia | 9 | 5 |

**Takeaway:** activation (getting to "invoice sent and paid") matters more than new markets.

## 5. Next work: agreed feature plan, in order

### A. Automated late-invoice chaser (paid feature): build first

> **Status (26 Dec, later session): built, not yet live.** Plan gating decided: all paid plans (`starter_paid`, `professional`, `business`); free/legacy `starter` keeps plain reminders. The chaser is opt-in per business (Settings → Notifications → Late-invoice chaser).
> - Migration `supabase/migrations/20261226160000_invoice_chaser.sql` (tables `invoice_chaser_settings`, `reminder_pauses`, `invoice_reminders`; `tier_limits` rows; `notify_admin_email_failure`; cron job re-created with `x-cron-secret`).
> - Logic: `supabase/functions/_shared/invoice-chaser.ts` (tests: `src/lib/invoice-chaser.test.ts`, including a day-by-day simulation). `send-due-date-reminders` runs the chaser and then the plain reminders; `send-invoice-reminder` logs to the same timeline.
> - UI: reminder timeline and pause switch on the invoice page, pause switch on the client page, settings card.
> - **Deploy order matters:** apply the migration in the SQL editor *before* pushing. A push redeploys the edge functions, and they need the new tables.
> - **Live since 26 Dec** (migration applied, code pushed).
> - **Cron jobs fixed (26 Dec):** most pg_cron jobs had been returning 401 for months, because they never sent a valid `x-cron-secret`. There is now a random `CRON_SECRET` in Vault. The jobs read it at run time, and functions accept it through the service-role-only RPC `verify_cron_secret` (`_shared/cron-auth.ts`), so nothing has to be copied by hand. Working again: `send-due-date-reminders`, `check-overdue-invoices` (now once per overdue invoice, then weekly, as one digest per owner), `send-renewal-reminders`, `sync-subscriptions`, `lock-commissions`. **Still off on purpose:** `daily-lifecycle-campaigns` (test mode, low priority) and `weekly-cleanup-expired-records` (it deletes data, and it expects the service-role key; review before enabling).
> - Dry run: POST the function with `x-cron-secret` and body `{"dry_run": true, "as_of": "2027-01-15"}` to see what would be sent on that date. It sends nothing and writes nothing.

**Already exists (reuse it, don't rebuild):**
- **Scheduled reminders:** `send-due-date-reminders` already emails clients on a schedule, before and after the due date.
- **Reminder settings:** stored in `user_preferences`: `reminder_schedule`, `overdue_reminder_enabled`, `overdue_reminder_schedule`, `reminder_email_template`. Settings UI is in `src/pages/app/Settings.tsx` and `use-user-preferences.ts`.
- **Manual reminder:** `send-invoice-reminder` sends one by hand and bumps `invoices.reminder_count` and `last_reminder_sent_at`.
- **Owner notifications:** `check-overdue-invoices` notifies the owner (not the client).
- **Online payments:** `create-payment-session`, Stripe Connect (`create-connect-account`) and Paystack (`create-paystack-subaccount`).
- **Email:** sent through the Brevo API (`BREVO_API_KEY`).

**To build:**
1. **Escalating tone per step:** friendly, then firm, then final notice, with per-step subject and body. Defaults based on days overdue; editable.
2. **Pay-now link in every reminder** when the business has online payments connected; otherwise bank details plus the invoice link.
3. **Per-invoice and per-client pause:** a "pause reminders" switch on the invoice page and the client page.
4. **Stop immediately** when the invoice is paid, voided or credited. Never send twice in a day.
5. **Reminder timeline on the invoice page:** what was sent, when, and to whom. Log it to the audit trail and `lifecycle_events`.
6. **Failure alert:** if Brevo returns an auth or 5xx error, notify platform admins (e.g. an `ADMIN_EMAIL_FAILURE` notification, plus a Sentry event) so a silent outage can't happen again.
7. **Plan gating:** decide with the owner which plans get automatic chasing; use `tier_limits` and `check_tier_limit_business`.

**Done when:** an overdue test invoice gets the right step emails on schedule (simulate the dates), stops on payment, appears in the timeline, and the tests pass.

### B. Proposal + e-sign + deposit link (paid feature): build second

**Already exists:**
- **Invoice kinds:** the `invoice_kind` enum is `standard | deposit | final`, with deposit percentage support in `InvoiceNew.tsx`.
- **Payments:** payment links and the public invoice page `/invoice/view/:verification_id`.
- **Records:** permanent records and the audit log (`log_audit_event`).
- **No estimates yet:** there are no estimates or proposals tables (only marketing mock-ups in `src/pages/marketing-shots/Estimates*`).

**To build:**
- **Proposal record:** a `proposals` table (scope, line items, terms, deposit %, status: draft, sent, viewed, accepted, declined, expired).
- **Public acceptance page:** the client types their name and ticks "I agree", and we record the time, IP address, user agent and a SHA-256 fingerprint of the exact proposal content. That's a simple electronic signature, not a qualified one.
- **On acceptance:** automatically create the deposit invoice and send the pay-now link. When the deposit is paid, mark the proposal "Won". Later, generate the final invoice minus the deposit.
- **New product area:** add it to `src/lib/product-registry.ts`.

### C. Free e-invoice checker (lead magnet on the marketing site)

- **Marketing page:** the brief for the marketing site builder is at `docs/marketing/free-einvoice-checker-brief.md`. It includes the API contract.
- **To build in this repo:** a public `check-einvoice` edge function (`verify_jwt = false` in `supabase/config.toml`).
  - **Protection:** Turnstile verification (reuse `validate-email`'s `verifyTurnstileToken`) and rate limiting by IP (`check_rate_limit` RPC in `_shared/validation.ts`).
  - **Privacy:** no storing of uploads; log only anonymous counts.
  - **Checks:** reuse format knowledge from `generate-xml-artifact` (UBL 3.0, XRechnung, ZUGFeRD, Factur-X, Chorus Pro, IRN, MTD VAT). Check the EN 16931 core rules (BT-codes) and that totals add up. Return the JSON shape in the brief.
  - **Free scope:** checking is free; corrected XML/PDF generation stays behind sign-up.

### D. W-8BEN / W-9 collector: dropped for now

It's an accounts-payable feature, needs sensitive US tax ID handling, and is a crowded market. A small alternative if wanted: let freelancers store their *own* W-8BEN/W-9 and attach it to invoices for US clients.

## 6. How to work in this repo

- **Run:** `bun install`, then `npx vite` (port 8080, prod DB), `npx vitest run`, `npx tsc -p tsconfig.app.json --noEmit`, `npx vite build`.
- **Pull first:** run `git pull --ff-only origin main` before starting. Lovable commits land on `main` too, and the local copy was once 60 commits behind.
- **Database checks:** use the Supabase dashboard SQL editor with read-only queries; ask the owner before any write to production.
- **Logs:** edge function logs are in Supabase → Edge Functions → *function* → Logs; auth errors are in Logs → Auth.
