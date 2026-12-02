# Product activation & discovery

- [x] Phase 1: product inventory, event foundation, instrumentation
- [x] Phase 2: capability registry, optional stated-intent capture
- [x] Make the dashboard intent question focused and repeat it next visit when skipped
- [x] Phase 3: activation/abandonment records + daily job
- [x] Phase 4: contextual feedback and prompt throttling
- [x] Phase 5: lifecycle email safety — TEST MODE ONLY
- [x] Phase 6: admin Product Discovery dashboard
- [x] Audit follow-up: discovery area, per-workflow journeys, per-product rules, reactivation
- [x] Admin user timeline (stated / observed / inferred), dashboard filters, overview, funnel
- [x] Product feedback tab in Admin Feedback, once-per-visit prompt limit
- [x] Email processor reads DB config, logs every decision, dry-run, cooldown/duplicate check
- [x] Product tip email + opt-out switch (drafted; off until copy approved and enabled)
- [x] Phase 7: journey checks B,C,E,F,G,J,K passed in database; email rules (L) tested
- [x] Phase 7: database checks for A, H, I passed
- [ ] Phase 7: D and L dashboard checks, signed-in browser runs of A–L (blocked: needs test account secrets TEST_USER/TEST_PASS)
- [x] Product tip email copy redesigned around recorded journeys; awaiting review before any campaign enablement
- [x] Require a stated product-discovery answer before users enter onboarding setup
- [x] Brand dormant-research email previews and add guarded per-user/bulk manual sending with delivery audit

# Form validation rollout

- [ ] Add shared accessible field-error helpers
- [ ] Add full missing-field highlighting and first-error focus to onboarding
- [ ] Update core creation/editing forms
- [ ] Update settings, payment, invitation, auth, and send forms
- [ ] Add validation tests and verify desktop/mobile behavior
- [ ] Run type checks, tests, production build, and review roadmap

# Invoice identity display

- [x] Prefer the saved business name when the legal name is blank on public invoice pages and generated PDFs
- [x] Add coverage for legal, business, legacy, and missing issuer names

- [x] Dormant Research admin sends deliver to real recipients (no test mode)
- [x] Business pages retry instead of showing "Access Denied" on slow loads

# Shorter signup + one-page onboarding + unified invoice page

- [x] Migration: new signups gated on explicit plan choice (has_selected_plan=false via handle_new_user), reconcile existing users
- [ ] Signup: collect intent, country, entity type; persist answers for post-verification prefill
- [x] Plan selection: paid plan required for new signups; existing Free users retain dashboard access
- [x] VerifyEmail / Signup / BusinessRedirect route new users through plan choice
- [ ] Onboarding: consume signup answers (intent → user_intents, country/entity → business), single setup page
- [ ] InvoiceNew + InvoiceEdit: unified invoice-like layout (issuer & client top, dates, items, notes, template, sidebar totals)
- [ ] Type-check, tests, production build, verify

# Signup security and paid-only access

- [x] Confirmed an active annual Professional subscription remains selected and at the payment-method setup step; no account data changed
- [x] Let users finish onboarding without payment instructions and add them later in settings
- [x] Support paid checkout before business creation and persist/link the resulting user-level subscription
- [x] Protect plan selection from browser edits and enforce the same access rule on dashboard, onboarding, and business creation
- [x] Remove the Free exit for new signups while preserving existing Free accounts
- [x] Route email-verified new signups through paid plan selection and verify Stripe ownership, paid invoice, and active subscription
- [ ] Repair Turnstile after TURNSTILE_SECRET_KEY is added and Cloudflare’s allowed-host setting is confirmed (blocked: secret not configured)
- [x] Run focused paid-access and optional-payment tests; preview build is clean
- [ ] Verify a new account through a safe Stripe test checkout (requires a test-mode checkout/session)
