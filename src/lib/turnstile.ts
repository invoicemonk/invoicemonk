/**
 * Cloudflare Turnstile (human check) configuration.
 *
 * The site key is public by design, so it lives here in code rather than in a
 * build-time env var: that way Lovable previews and the Vercel deployment can
 * never drift apart. The matching SECRET key is never in this repo; it is the
 * TURNSTILE_SECRET_KEY secret used by the validate-email edge function.
 *
 * Both keys must come from the same Cloudflare Turnstile widget, and that widget
 * must list app.invoicemonk.com (and any preview hostnames) as allowed.
 */
export const TURNSTILE_SITE_KEY = '0x4AAAAAAFOTWcJfZcsIw9ag';

export const TURNSTILE_SCRIPT_URL =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
