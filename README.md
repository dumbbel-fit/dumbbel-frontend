# Dumbbel.fit — Frontend

React + Vite single-page app for every DUMBBEL.fit surface, wired to the live API
(`https://dumbbel-api-424586757598.asia-south1.run.app`).

| Path | App (`X-App`) | What's there |
|---|---|---|
| `/` | — | Marketing site (features, how it works, member app, FAQ) |
| `/register` | `web` | Owner login → create gym → upload verification documents |
| `/admin` | `admin` | Gym dashboard: home, scan QR, check-ins, members, member detail, payments, plans, reminders, imports, staff, activity log, settings, account |
| `/member` | `member` | Member portal: rotating QR pass, visits calendar, payments & receipts, gyms / "this isn't mine", profile & weekly goal |
| `/console` | `console` | Internal: gym review (approve / reject / suspend / reinstate), documents, support phone change |

## Setup

```bash
npm install
cp .env.example .env     # fill in the Firebase web config
npm run dev              # http://localhost:5173
```

### Login (important)
`GET /v1/config` currently returns `auth_provider: "firebase"`, so login uses Firebase Phone Auth.
You must:
1. Put the Firebase **Web app** config in `.env` (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_APP_ID`) —
   Firebase console → Project `dumbbel-e448b` → Project settings → Your apps → Web app.
2. Firebase console → Authentication → Settings → **Authorised domains** → add your Hostinger domain
   (and `localhost` for development).

If the backend is switched to `AUTH_PROVIDER=2factor`, the app automatically uses `/auth/otp/send` + `/auth/otp/verify` instead — no rebuild needed.

## Deploy to Hostinger

```bash
npm run build
```
Upload **the contents of `dist/`** (including the hidden `.htaccess`) to `public_html/` via File Manager or FTP.
`.htaccess` rewrites all routes to `index.html` so deep links like `/admin/members` work.

## Notes
- Money is handled in paise; phones are sent as `{ "country": "IN", "number": "…" }`.
- Money/check-in POSTs send an `Idempotency-Key` (kept stable across retries of the same form).
- Access tokens are refreshed automatically via `/v1/auth/refresh`; each app keeps its own session.
- File uploads use `/v1/uploads/presign` → PUT → `file_key`; imports upload multipart directly.
