# Fix the Turnstile security check

## Goal
Make Cloudflare Turnstile work reliably on email registration and password login in both the Lovable preview and Vercel deployment. This is only about the human-verification check; no font form or typography changes.

## Work
1. Replace the hardcoded site key with a public build setting used by both registration and login. Configure the Lovable preview and Vercel environments separately, and ensure the Cloudflare widget allows both deployed hostnames. Keep the secret key out of browser code.
2. Use Supabase Auth's built-in Turnstile CAPTCHA verification for signup and password sign-in: enable the provider in the connected Supabase project's Auth settings, store the secret there, and pass the widget token with each auth request. Do not rely on a browser-only check or the email-validation endpoint as proof of a human.
3. Make missing configuration, failed challenges, expired tokens, and verification errors block email registration/login with a clear message and retry path; never silently continue without a valid token. Preserve the existing email validation behavior separately.
4. Verify valid, missing, expired, and invalid-token behavior on both pages, and confirm the preview and Vercel hostnames use the intended Cloudflare widget.

## Technical notes
- The current signup page has a hardcoded Turnstile site key and can proceed when the widget is unavailable. The current login page has no Turnstile flow; password sign-in is sent directly through the shared auth context.
- The connected Supabase project's Auth CAPTCHA setting is separate from an Edge Function secret. Supabase's documented CAPTCHA integration supports Turnstile for signup and sign-in and verifies tokens in Auth.
- If Supabase Auth or Cloudflare settings require access that is unavailable from the project, stop at that boundary and provide the exact dashboard setting needed; do not weaken the check to make the screen appear to work.