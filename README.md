# MH Services — Medical Device Tax Deductions site

A single-page marketing site with interactive revenue/tax calculators and a working lead form backed by a Vercel serverless function.

## Files

```
index.html        The site (copy, calculators, styles, client JS)
api/lead.js        Serverless function — emails leads via your Google mailbox (raw SMTP, zero dependencies)
vercel.json        Security headers, caching, clean URLs
robots.txt         Crawl rules + sitemap pointer
sitemap.xml        Single-page sitemap
README.md          This file
```

## Deploy to Vercel

**Option A — drag & drop (fastest):** Vercel dashboard → **Add New → Project → Deploy** and drop this folder in. Vercel detects the static site and the `api/` function automatically; no build step.

**Option B — CLI:**

```bash
npm i -g vercel      # if you don't have it
cd this-folder
vercel               # preview deploy
vercel --prod        # production deploy
```

**Option C — Git:** push the folder to a GitHub repo and import it in Vercel for auto-deploys on every push.

There is no build command and no framework — it's static HTML plus one Node serverless function, so it deploys in seconds.

## Turn on lead delivery (Environment Variables)

The form posts to `/api/lead`, which sends the lead through your own Google Workspace mailbox over SMTP — no third-party email service. Until you add the variables below, the form returns a delivery-unavailable error and offers direct contact and Calendly links. Failed requests do not log submitted contact, financial or message fields.

| Variable | Example | Purpose |
|----------|---------|---------|
| `SMTP_USER` | `marketing@thetaxfirm.us` | The Google Workspace mailbox that sends the notification |
| `SMTP_PASS` | `abcd efgh ijkl mnop` (no spaces) | A Google **App Password** for that mailbox (see below) |
| `LEAD_TO_EMAIL` | `chris@mhservicesllc.com` | Where leads land (optional; defaults to `SMTP_USER`) |

**Creating the App Password (one-time):**
1. The sending mailbox (e.g. `marketing@thetaxfirm.us`) must have **2-Step Verification** turned on — myaccount.google.com → Security → 2-Step Verification.
2. Then go to **myaccount.google.com → Security → App passwords**, create one named "Website leads," and copy the 16-character value.
3. If you don't see "App passwords," your Workspace admin has disabled it — an admin can allow it under Admin console → Security → Less secure apps / App passwords.

Set the variables in **Vercel → Project → Settings → Environment Variables** (mark `SMTP_PASS` as Sensitive), then **redeploy** — env changes only take effect on a new deployment.

An accepted SMTP response means the email service accepted the notification; it does not prove inbox delivery. Verify mailbox delivery and domain authentication separately using the configured provider.

## After deploying — quick checklist

- [ ] Create the Google App Password, set `SMTP_USER` / `SMTP_PASS` / `LEAD_TO_EMAIL`, and redeploy.
- [ ] Submit a test through the form and confirm the email arrives in the inbox.
- [ ] In Vercel, set **`mddeductions.com` as the primary domain** and make sure the other variant (`www.mddeductions.com`) redirects to it — the canonical URL, `sitemap.xml`, and `robots.txt` all point at the apex `https://mddeductions.com/`.
- [ ] Submit `sitemap.xml` in Google Search Console.
- [ ] Spot-check the page on a phone — the nav collapses to a hamburger and wide tables scroll horizontally.

## Notes

- Fonts (Fraunces + Archivo) load asynchronously and never block first paint.
- The form includes a hidden honeypot field; bot submissions are dropped silently.
- `vercel.json` sets a Content-Security-Policy scoped to the site's own origin plus Google Fonts. If you later add a third-party script (analytics, chat widget, pixel), add its domain to the `script-src` / `connect-src` directives or it will be blocked.

## Campaign attribution

`campaign-attribution.js` accepts only the approved LinkedIn campaign labels. A tab-scoped reference expires after 30 minutes and is omitted for GPC, DNT or `measurement=off`. It is forwarded to the exact Calendly event and included in website inquiry email notifications. Raw URLs, browsing history and arbitrary UTM values are not recorded.

After SMTP acceptance, the function logs a `lead_notification_accepted` event containing approved campaign labels only. This is a notification count, not a qualified-lead, booking or inbox-delivery count. Failed and honeypot submissions do not emit it. Existing historical logs are not modified.

Paid link tags: `utm_source=linkedin&utm_medium=paid_social&utm_campaign=md_deductions_20261208_14d&utm_content=md_paid01` (or `md_paid02`). Organic content labels remain `md01` through `md08`, campaign `md_deductions_20261208_21d`. Native LinkedIn leads must be counted in LinkedIn by campaign/form separately.

`/privacy` is the disclosure for the website and planned LinkedIn inquiry form. The build mirrors `privacy.html` into the served directory. Publish and verify it before using the URL in an ad. Tests use an isolated mocked SMTP transport: `node --test tests/*.test.cjs`. They do not send email or use live records.
