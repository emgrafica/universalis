# universalis.music

One Node service runs the product site, the accounts and the browser player. It has no npm dependencies: it uses Node's built-in HTTP, crypto and SQLite modules, and needs Node 22.13 or newer.

| Path | What it is |
| --- | --- |
| `/` | Product page: how it works, features, platforms, plans, galleries |
| `/signup`, `/signin` | Email sign-in link or Sign in with Apple. No passwords. |
| `/account` | Account details, news emails, sign out, delete account |
| `/play/` | The browser player (signed-in accounts only), built by `npm run build:play` |
| `/privacy`, `/support` | Privacy notice and help |
| `/api/auth/apple`, `/api/me`, `/api/signout` | For the apps: swap a native Sign in with Apple token for a session token |
| `/api/gallery/:collection` | Art Institute of Chicago public-domain works, cached for six hours |
| `/healthz` | Railway health check |

## Run locally

```sh
npm run build:play
npm start            # http://localhost:3000
```

Without `RESEND_API_KEY`, sign-in links are printed in the terminal instead of being emailed.

## Deploy on Railway

1. Create a project from the GitHub repo `emgrafica/universalis` and pick the branch to deploy. `railway.json` sets the build (`npm run build:play`), the start command and the health check.
2. Add a **Volume** to the service, mounted at `/data`.
3. Set these variables:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `PUBLIC_URL` | `https://universalis.music` |
| `DATABASE_PATH` | `/data/universalis.db` |
| `DATA_CONTROLLER` | Your registered trading name and postal address. The GDPR requires the privacy notice to show them, and the service refuses to start without them. |
| `RESEND_API_KEY` | From Resend, once universalis.music is verified there |
| `MAIL_FROM` | `Universalis <hello@universalis.music>` |
| `APPLE_SERVICES_ID` | The Services ID for the website, e.g. `music.universalis.web`. Leave it unset to hide the Apple button. |
| `APPLE_BUNDLE_ID` | `studio.emgrafica.universalis` (the default) |

4. Under **Settings → Networking**, add the custom domain `universalis.music` (and `www.universalis.music` if you want it). Then create the DNS records Railway shows you at your domain registrar. The bare domain needs a registrar that supports CNAME flattening or ALIAS records. If yours doesn't, move the DNS to Cloudflare, which is free.

## Email

- **Resend** (sign-in emails): add universalis.music as a sending domain and create the DNS records it lists (SPF, DKIM and a return-path record).
- **Mailboxes:** hello@ and privacy@universalis.music need a mail host of your choice, such as iCloud+ custom domain, Google Workspace, Fastmail or your registrar's email. The host's MX records sit alongside Resend's records without conflict.

## Sign in with Apple

In the Apple Developer account:

1. **Identifiers → App IDs:** turn on Sign in with Apple for `studio.emgrafica.universalis`.
2. **Identifiers → Services IDs:** create `music.universalis.web`. Turn on Sign in with Apple, choose the App ID above as primary, and add:
   - domain: `universalis.music`
   - return URL: `https://universalis.music/auth/apple/callback`
3. **Private email relay:** Apple sends nothing on our behalf. Sign-in emails go only to addresses that people type in themselves, so no relay setup is needed.

An Apple account and an email account join up when Apple shares a verified email that matches an existing account.

## Security notes

- Sessions are random 256-bit tokens. Only their SHA-256 hash is stored. They expire after 30 days and are deleted along with the account.
- Sign-in links work once and last 15 minutes. Opening a link shows a **Continue** button, so email scanners can't use the link up.
- Sending is limited to 3 links per address and 10 per IP address every 15 minutes.
- Forms check the `Origin` header. Site pages send a strict Content Security Policy and turn off camera and microphone access. The player's own pages allow both for the same site only.

## Not done yet

- Terms of use, before Premium and ads launch.
- Premium payments (Stripe on the web, StoreKit in the apps) and ads, with consent.
- A native Sign in with Apple screen in the iOS app, using `/api/auth/apple`.
- Database backups: a scheduled copy of `/data/universalis.db`, or a move to Railway Postgres as the user base grows.
