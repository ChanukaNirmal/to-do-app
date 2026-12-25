# DailyWin — Daily Flow 🌿

**DailyWin** is a Sinhala-first daily planner, recurring routine, goals and motivation PWA. Plan what you want to finish **today**, **this week**, or **by a custom deadline**; tick them off; follow a weekly recurring schedule; track goals, streaks and insights; and get reminders and a day-end summary. It is installable on your phone and works offline after the first load.

The app is free for **3 days**. After that, users continue by sending a **Rs 50 reload** receipt/screenshot with their **request key** on WhatsApp. The admin verifies the reload and generates an **approval key** tied to that request key at the separate admin portal (**`/adxix`**). The customer pastes the approval key into DailyWin to activate their paid plan.

---

## Features

- **අදේ වැඩ (Today)** — add tasks with a title/notes, category, deadline (today / this week / custom date), time and reminder. Quick-add from the top card, tick tasks off with animated progress ring and confetti when you hit your daily target, plus day tabs for **Today / This week / Custom / All**.
- **Daily Routine (Schedule)** — build a weekly looping routine from time blocks that repeat on chosen weekdays, mark blocks done each day, start from ready-made templates (student, office, fitness, etc.) and change any block time whenever you want.
- **Goals** — track long-term goals with progress %, target dates, milestones, category, linked tasks and completion celebrations.
- **Mission Passed celebration** — when **Today Missions**, a **Goal**, or the **Daily Routine** reaches 100%, the `mission passed-1.mp4` clip plays once with no playback controls and disappears automatically. Settings → **Mission Passed** lets you turn it off or choose **Confetti** / **Golden Glow** instead (default: video).
- **ප්‍රගතිය (Insights)** — current/best streak, 12-week consistency heatmap, weekly progress vs. target, category breakdown, schedule blocks done, goals completed, and motivating messages.
- **Motivation & summaries** — a fresh Sinhala quote each day, streak cues, encouraging nudges, a **දවසේ සාරාංශය (Day summary)** modal with copy-summary, and an optional automatic day-end summary at a time you choose (default 9:00 PM).
- **Reminders** — per-task and per-block reminders with browser notifications (when permission is granted) plus in-app reminder toasts.
- **Next-day tasks your way** — choose whether unfinished tasks automatically reappear the next day (**Settings → ඊළඟ දවසේ වැඩ**), or override it per task when adding/editing. When carry-over is off, an evening **"හෙට දවස සැලසුම් කරමු"** reminder (default 8:30 PM, configurable) opens a quick "add tomorrow's tasks" sheet.
- **Installable PWA** — explicit install button in the header/sidebar/settings, guided install instructions for Android/iOS, manifest shortcuts and icons, offline-friendly service worker.
- **Sinhala-first UI** with crisp Noto Sans Sinhala / Noto Serif Sinhala typography, generous whitespace, smooth staggered animations, warm emerald / cream / apricot design, light (default) / dark / system themes, desktop sidebar + mobile bottom navigation.
- **Local-first data** — everything is stored in your browser's `localStorage`; export / import JSON backups and reset data from Settings.
- **3-day free trial + Rs 50 reload activation** with signed request keys, approval keys and entitlements (no database required).

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org) (App Router, Turbopack) + React 19 |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS v4, custom design tokens in `app/globals.css` |
| Icons | `lucide-react` |
| Confetti | `canvas-confetti` |
| Storage | Browser `localStorage` (no database, no user accounts) |
| Licensing | Stateless HMAC-SHA256 signed keys (Web Crypto / Node `crypto`) |
| PWA | `app/manifest.ts`, `public/sw.js`, generated PNG icons |
| Hosting | [Vercel](https://vercel.com) |

---

## Quick start (local)

Requirements: **Node.js 20.9+** (built with Node 22) and npm.

```bash
npm install
cp .env.example .env.local   # then edit the values (Windows: copy .env.example .env.local)
npm run dev
```

Open <http://localhost:3000>.

Production check locally:

```bash
npm run build
npm start
```

Other scripts:

```bash
npm run typecheck   # tsc --noEmit
npm run icons       # regenerate PWA icons in public/icons + app/favicon.ico
```

> `.env.local` is git-ignored. The copy in this workspace contains **local development** credentials — generate your own before going live. If `ADMIN_PASSWORD` contains `#`, put it in quotes inside `.env.local` (for example `ADMIN_PASSWORD="My#Secret"`), otherwise everything after `#` is treated as a comment. Vercel environment variables are stored verbatim and need no quotes.

---

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `LICENSE_SECRET` | ✅ | Random secret, **at least 32 characters**. Signs request keys, approval keys and entitlement tokens. Changing it invalidates all existing request/approval keys and paid entitlements. |
| `ADMIN_PASSWORD` | ✅ | Password for the `/adxix` admin portal. Use a long, unique password and share it only with admins. |

Generate a strong secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

If either variable is missing on the server, the app shows a setup-needed screen (and the admin portal shows configuration instructions) instead of crashing.

---

## Deploying to Vercel

### Option A — Vercel CLI

```bash
npm i -g vercel
vercel login
vercel link
vercel env add LICENSE_SECRET production
vercel env add ADMIN_PASSWORD production
# Optional: also add both for preview/development if you use them
vercel --prod
```

### Option B — Git + Vercel dashboard

1. Push this folder to a Git repository (GitHub/GitLab/Bitbucket).
2. In Vercel: **Add New → Project → Import** the repository. Framework preset **Next.js** is detected automatically; no build settings need changing.
3. Before the first deploy (or right after), open **Project → Settings → Environment Variables** and add `LICENSE_SECRET` and `ADMIN_PASSWORD` for Production (and Preview if you want previews to work).
4. Deploy / **Redeploy** so the variables take effect.

Your app is then at `https://<your-project>.vercel.app`, and the admin portal is at **`https://<your-project>.vercel.app/adxix`** (the path is appended to the site URL).

### After deploying — checklist

- [ ] Open `/` → onboarding appears → finish onboarding → 3-day trial starts.
- [ ] Open `/adxix` → log in with `ADMIN_PASSWORD` → look up the request key from Settings → generate an approval key.
- [ ] Paste the approval key into the app → paid plan activates.
- [ ] Install the app on a phone via the **Install** button (HTTPS is required for PWA install and notifications; Vercel provides it automatically).
- [ ] Keep `.env.local` out of Git and never share `LICENSE_SECRET` or `ADMIN_PASSWORD`.

---

## Free trial, Rs 50 reload & approval keys

### Customer flow

1. On first launch, DailyWin creates a unique **request key** (format `RQ-XXXX-XXXX-…`, 32 random characters plus a checksum) signed with `LICENSE_SECRET`. The **3-day free trial** is counted from the request key's issue time.
2. When the trial ends (or any time before, from **Settings → DailyWin License**), the paywall asks the customer to continue for **Rs 50**.
3. The customer reloads **Rs 50** to one of these numbers and sends the reload receipt/screenshot together with their **Request Key** on WhatsApp:
   - **0787 386 366** → `https://wa.me/94787386366`
   - **0718 950 143** → `https://wa.me/94718950143`

   (The paywall and Settings screen have one-tap WhatsApp buttons with a ready message that already contains the request key.)
4. After verification, the admin generates an **approval key** and sends it back (copyable reply message is provided in the admin portal).
5. The customer pastes the approval key into DailyWin (paywall or Settings → **Approval key එකක් ඇතුළත් කරන්න**) and taps **සක්‍රීය කරන්න**. The plan becomes active.

### Admin flow — `/adxix`

1. Go to `https://<your-site>/adxix` and enter `ADMIN_PASSWORD`.
2. **Step 1 — Look up:** paste the customer's request key. The portal validates its signature and shows registration time, trial end and whether the trial is still active.
3. **Step 2 — Choose plan length:** `7`, **`30` (default)**, `90`, `365` days, **Lifetime**, or a **Custom** number between 1 and 3650 days.
4. **Step 3 — Generate:** create a signed approval key bound to that request key. Copy the key, copy the ready Sinhala reply message, or send it via WhatsApp (`wa.me` share link).
5. Recent keys are kept in that browser's local history (last 25) for quick re-copy.

The portal is `noindex`, protected by a password and an HttpOnly session cookie (12 hours), with rate limiting on login and API routes. Sign out with **Logout** when done.

### Key rules (how licensing works)

- **Request key**: `RQ-` + 32 characters (Crockford-style base32, ambiguity-free) + checksum, signed. The customer's unique identity for licensing. `issuedAt` is embedded and protected by the signature.
- **Trial**: `trialEndsAt = issuedAt + 3 days`. Trial is valid even offline once the signed request key has been verified.
- **Approval key**: `AP-` + payload (request ID, duration, generated-at, expiry) + signature bound to the **full request key**.
  - Valid for **7 days** from generation — the customer must enter it before it expires.
  - When redeemed, the entitlement starts from `max(now, trial end, existing paid expiry)` so nothing is lost if the customer activates early or extends an existing plan.
  - Duration `65535` days = **Lifetime** (never expires, shown as `Lifetime ප්‍රවේශය`).
  - Validation errors are specific: invalid key, expired key, not-yet-valid key, wrong request key, etc.
- **Entitlement token**: returned by the server on successful redemption and stored on the device. Because it is signed and carries its own expiry, paid access keeps working offline after a successful activation; the app also refreshes status from the server when online.
- **Re-extending**: activating another approval key while a paid plan is active adds the new days on top of `max(existing expiry, now)`.
- **No database**: keys are stateless and verified with `LICENSE_SECRET`. There is no server-side list of issued keys, so the admin portal's history lives in the admin's browser only.
- **Changing `LICENSE_SECRET`** invalidates every outstanding request key, approval key and paid entitlement. Rotate deliberately.

> A request key is device-local: if the customer clears browser data or switches devices, they need a new request key (their tasks are local too, so Settings → Export first). The admin can generate a fresh approval key for the new request key after verification.

---

## How DailyWin works

### Data & privacy

- All tasks, schedule blocks, goals and settings live in `localStorage` under `dailywin-app-v1` on the user's device. Nothing is sent anywhere except license verification calls to the app's own `/api/license/*` routes.
- **Settings → දත්ත (Data)** lets users export a JSON backup, import it, or reset everything.
- Browser permission is needed for notification reminders.

### Reminders

- Task reminders (at due time or 5/10/30/60 minutes… options: on time, 10 min, 30 min, 1 hour, 1 day before, or none) and schedule-block reminders fire while DailyWin is open in a tab (including in the background tab, subject to browser throttling). Due reminders are checked every ~15 seconds and on tab focus.
- Browser notifications are shown if permission was granted (`Settings → Notifications`); otherwise an in-app toast appears with a button to jump to the right view.
- When **Settings → ඉතිරි වැඩ ඊළඟ දවසෙත් පෙන්වන්න** is off, the evening **හෙට වැඩ එකතු කරන්න** reminder fires once per day at `tomorrowReminderTime` (default `20:30`) and opens the quick tomorrow-planning modal.
- True push notifications while the app is fully closed are not provided (that would require a push server); installing the PWA and keeping it open in the background gives the best results.

### Day-end summary

- Open manually from the header (**දවසේ සාරාංශය**) or at the time set in Settings (`daySummaryTime`, default `21:00`) when **Auto summary** is on. It shows completed tasks and blocks, pending items, streak, a copyable text summary, confetti when the daily target is hit, and a shortcut to view all tasks.

### PWA / install

- `app/manifest.ts` defines name, icons (192/512/maskable), standalone display, theme colors and shortcuts to Today / Schedule / Insights.
- `public/sw.js` caches the app shell for offline loading (network-first for navigations, cache-first for static assets, never caches `/api/*`).
- The Install button uses the captured `beforeinstallprompt` event on Chromium; on iOS Safari it opens a step-by-step "Add to Home Screen" guide.

---

## Project structure

```
app/
  layout.tsx            fonts, metadata, theme/install bootstrap, SW registration
  page.tsx              renders <DailyWinApp />
  globals.css           design tokens, components, animations
  manifest.ts           PWA manifest
  adxix/                admin portal (/adxix) — server page + AdminClient
  api/
    license/            request | status | redeem
    admin/              session | login | logout | lookup | generate
components/
  DailyWinApp.tsx          app shell: providers, routing, reminders, auto-summary
  InstallProvider.tsx   install prompt + guide modal
  onboarding/           first-run wizard
  views/                Today, Schedule, Goals, Insights, Settings
  tasks/ schedule/ goals/ license/ onboarding/ ui/
  DaySummaryModal.tsx
lib/
  store.tsx             localStorage store + state actions
  types.ts dates.ts stats.ts quotes.ts templates.ts categories.ts
  license-server.ts     key creation/verification (HMAC) + entitlements
  license-format.ts     key formatting helpers
  useLicense.ts         client license hook
  reminders.ts notify.ts celebrate.ts clipboard.ts admin-auth.ts api-utils.ts
scripts/generate-icons.mjs
public/sw.js, public/icons/*
```

---

## Security notes

- Never commit `.env.local`; set secrets through Vercel environment variables.
- Use a long random `LICENSE_SECRET` (≥ 32 chars, e.g. 64 hex chars) and a strong `ADMIN_PASSWORD`.
- Login, lookup and generate routes are rate-limited; the admin session uses an HMAC-signed, HttpOnly, SameSite=Strict cookie.
- Security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, CSP-friendly basics) and no-store caching for API responses are configured in `next.config.ts` / route handlers.
- Licensing is stateless by design: the admin portal is the only place approval keys are created, and each key is bound to one request key. There is no online revocation list — if a secret leaks, rotate `LICENSE_SECRET` and redeploy.

---

## License

Private project — all rights reserved by the DailyWin owner.
