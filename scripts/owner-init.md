# Owner Initialization & Cloudflare Access Setup

This document explains how to configure owner-only access on Cloudflare Pages and read your stable subject ID (`OWNER_SUB`) from your own Cloudflare Access token.

## 1. Enable Cloudflare Access (Zero Trust)

1. In Cloudflare Zero Trust, create an Access Application covering your Pages domain and `*.pages.dev` preview URLs.
2. Configure your Identity Provider (IdP) with **multi-factor authentication (MFA) required**.
3. Set the Access policy to allow only your specific owner email/identity (no self-registration, no first-login ownership grant).
4. Copy your **Team Domain** (e.g., `yourteam.cloudflareaccess.com`) and **Application Audience (AUD) tag**.

## 2. Read Your Stable Subject ID (`OWNER_SUB`) Locally

Sign in to your Access-protected URL in a browser, then open DevTools or visit `https://<your-domain>/cdn-cgi/access/get-identity` to inspect your JSON identity, or decode your `CF_Authorization` cookie JWT locally (never paste tokens into third-party websites):

```bash
# Decode the payload of your Cloudflare Access JWT locally (no network call)
node -e '
  const token = process.argv[1];
  const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
  console.log("OWNER_SUB:", payload.sub);
  console.log("Email:", payload.email);
' "<PASTE_YOUR_CF_AUTHORIZATION_JWT>"
```

Copy the printed `sub` value (e.g., a stable UUID or provider subject ID).

## 3. Set Server-Side Secrets in Cloudflare Pages

Set these in Cloudflare Pages → Settings → Environment Variables (encrypted secrets for Production and Preview):

- `OWNER_SUB` = `<your stable sub ID>`
- `ACCESS_TEAM_DOMAIN` = `<yourteam>.cloudflareaccess.com`
- `ACCESS_AUD` = `<your Access AUD tag>`
- `SITE_VISIBILITY` = `private` (default; change to `public` when launching publicly)

If `OWNER_SUB` is missing, `functions/_middleware.ts` denies all requests by default.

## 4. Free-Plan Limits Check

Before switching `SITE_VISIBILITY` to `public`, verify current Cloudflare Pages & Access free-plan limits (Workers/Functions daily request quota, Access seat limits, and WAF rate-limiting rules) in your Cloudflare dashboard. Do not enable paid add-ons without owner approval.
