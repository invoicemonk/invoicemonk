# Brief: Free "E-Invoice Checker" page for invoicemonk.com

**For:** the builder of the marketing site (invoicemonk.com)
**Goal:** a free public tool that ranks on Google for searches like "e-invoice validator", "check Factur-X invoice", "XRechnung validator", "Peppol invoice checker", and turns visitors into Invoicemonk sign-ups.
**Status:** page to be built on the marketing site. The checking engine (an API) is built separately inside the Invoicemonk app. This brief defines both sides so they match.

---

## 1. What the visitor experiences

1. Lands on **invoicemonk.com/tools/e-invoice-checker** (page title: *Free E-Invoice Checker: validate UBL, Peppol, Factur-X, ZUGFeRD and XRechnung invoices*).
2. Picks their country (default from browser locale) and does one of:
   - **Upload** an invoice file (`.xml`, or a `.pdf` with embedded XML for Factur-X/ZUGFeRD), max 5 MB, or
   - **Paste** the XML.
3. Completes the Cloudflare "Verify you are human" check.
4. Clicks **Check my invoice**.
5. Sees a result in a few seconds:
   - A big status: ✅ *Looks compliant* / ⚠️ *Fixable issues* / ❌ *Not compliant*
   - A score (e.g. 82/100) and the detected format (e.g. "Factur-X EN 16931").
   - A list of issues, worst first. Each shows: what's wrong, which field, and how to fix it in plain English.
6. Call to action under the results:
   - **"Fix these automatically and send compliant invoices — free to start"** → `https://app.invoicemonk.com/signup?ref=einvoice-checker`
   - Secondary: **"Email me this report"** (collects email; optional, see §5)

**Free:** checking, unlimited within rate limits.
**Behind sign-up (the hook):** creating a corrected compliant invoice (XML/PDF) and sending it. Do not offer a downloadable "auto-fixed" file on the free page.

## 2. Page content (for SEO)

- **H1:** Free E-Invoice Checker
- **Intro (2–3 sentences):** Check whether your invoice meets EU e-invoicing rules (EN 16931) before you send it. Supports UBL/Peppol BIS, Factur-X, ZUGFeRD and XRechnung. Nothing you upload is stored.
- **Section: "Who needs e-invoicing and when"**: a short table of country mandates (Belgium, Germany, France, Poland, Italy, Spain; UK status). ⚠️ Have someone confirm every date against official government sources before publishing. Dates change often, and wrong dates hurt trust and rankings.
- **Section: "What we check"**: required parties and VAT IDs, invoice number and dates, line items and totals adding up, VAT category codes and rates, currency, payment terms and bank details, format/schema validity.
- **Section: "Common errors we find"**: 5–8 examples with fixes (good for long-tail search).
- **FAQ** (use FAQ schema markup): Is it free? Do you store my invoice? What formats? Is a PDF an e-invoice? (No: an e-invoice is structured data; a plain PDF isn't.) What is Peppol? Does this guarantee compliance? (No; see disclaimer.)
- **Disclaimer (small print, required):** "This tool checks invoices against published e-invoicing standards. It is guidance, not legal or tax advice, and does not guarantee acceptance by tax authorities."
- Meta description, Open Graph image, canonical URL, and a link to the page from the main navigation or footer ("Free tools").

## 3. Design notes

- Match the existing invoicemonk.com look (brand green, Plus Jakarta-style headings, rounded cards).
- Results must be readable on mobile.
- Errors in red, warnings in amber, passes in green, each with an icon (not colour alone).
- While checking: a progress state ("Reading your invoice… Checking 47 rules…").
- Empty, error and rate-limited states:
  - "That file doesn't look like an e-invoice. Upload XML or a Factur-X PDF."
  - "Too many checks. Try again in a minute."
  - "Security check failed. Please try again."

## 4. API contract (the marketing page calls this)

**Endpoint:** `POST https://skcxogeaerudoadluexz.supabase.co/functions/v1/check-einvoice`
*(Built in the Invoicemonk app repo; not live yet. The page can be built against the example responses below.)*

**Headers:** `Content-Type: application/json`, `apikey: <Invoicemonk public anon key>` (the same public key the app uses; it is not a secret).

**Request body:**
```json
{
  "country": "FR",
  "filename": "invoice-123.xml",
  "content_base64": "<base64 of the uploaded file>",
  "turnstile_token": "<token from the Cloudflare widget>"
}
```
Pasted XML: send it base64-encoded in `content_base64` with `filename: "pasted.xml"`.

**Success response (200):**
```json
{
  "status": "fixable",
  "score": 82,
  "format_detected": "FACTUR_X",
  "profile": "EN 16931",
  "summary": { "errors": 2, "warnings": 3, "passed": 42 },
  "issues": [
    {
      "severity": "error",
      "code": "BUYER_VAT_MISSING",
      "field": "Buyer VAT identifier (BT-48)",
      "message": "The buyer's VAT number is missing.",
      "fix": "Add your client's VAT number (e.g. FR12345678901)."
    }
  ],
  "report_id": null
}
```
`status` is one of `compliant` | `fixable` | `not_compliant`. `severity` is `error` | `warning` | `info`.

**Error responses:**
- `400` `{ "error": "unsupported_file", "message": "…" }`
- `403` `{ "error": "turnstile_failed" }`
- `413` `{ "error": "file_too_large" }`
- `429` `{ "error": "rate_limited", "retry_after_seconds": 60 }`

Show `message` when present. Never show raw technical errors to visitors.

**Privacy promise the page can make (the API will honour it):** files are processed in memory, not stored, and not used for training. Only anonymous counts are kept (country, format, pass/fail) to improve the tool.

## 5. Tracking and lead capture

- Analytics events (PostHog/GA, same as the main site): `einvoice_checker_viewed`, `einvoice_checker_submitted` (country, format), `einvoice_checker_result` (status, error count), `einvoice_checker_cta_clicked`.
- Every link to the app carries `?ref=einvoice-checker` so sign-ups can be attributed.
- "Email me this report" (optional, phase 2): only with a clear consent checkbox; send through the app's existing email setup, not a new provider.

## 6. Security and setup checklist (marketing site)

- **Cloudflare Turnstile:** use the same public site key as the app (`0x4AAAAAAFOTWcJfZcsIw9ag`). In the Cloudflare dashboard, add `invoicemonk.com` and `www.invoicemonk.com` to that widget's allowed hostnames, or every check will fail.
- **Content Security Policy:** if the marketing site has one, allow `https://challenges.cloudflare.com` (scripts and frames) and `https://skcxogeaerudoadluexz.supabase.co` (connections).
- **File size:** limit uploads to 5 MB in the browser before sending.
- **No secrets in the page:** only the public anon key and the public Turnstile site key.

## 7. Done when

- The page is live at `/tools/e-invoice-checker`, linked from the site, with the copy, FAQ and disclaimer above.
- It works end to end against the live `check-einvoice` endpoint: valid file → compliant; broken file → listed issues; spam → blocked by Turnstile and rate limit.
- It reads well on mobile; Lighthouse SEO ≥ 95 and performance ≥ 85.
- The sign-up CTA carries `ref=einvoice-checker`, and the analytics events fire.
