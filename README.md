# Derby Day

Real-time multiplayer horse racing built with **Effect UI 4.2.1**, **TypeScript 7**, **Vite 8**, and **Firebase v13**.

Pick your thoroughbred on your phone, time your whips to manage stamina, and watch the live broadcast with photo-finish standings on the big screen. Or jump straight into **Demo Mode** on a single screen with zero setup.

## Features
- **Effect UI Architecture**: Pure Elm-style components, typed `Schema` models & messages, `Query.StreamService` live streams, `Command.Service` side effects, hosted `AuthProvider` & `SoundProvider`, and 12 accessible `effect/ui/kit` headless controls.
- **Party Mode & Instant Demo Mode**: Sign in with Google for live Firebase Realtime Database multiplayer, or click **Enter Demo Paddock** (or visit `/?demo=1`) for instant local racing with CPU jockeys and a docked Whip Bar.
- **8 Racecourse Venues**: Turf, Dirt, and Alpine tracks (day & night) synced across players.
- **Live Broadcast & Podium**: 3-2-1 countdown, seamless scrolling track backdrop, fast galloping sprite transitions, Kiosk mode (`f`), Web Audio effects (`m`), overshoot tie-breaking, and 10-second auto-reset countdown.
- **Race History & Leaderboards**: Recent Races, Horse Standings, and Jockey Leaderboard (compatible with both new structured records and legacy race archives).

See [docs/IMPROVEMENTS.md](./docs/IMPROVEMENTS.md) for the complete list of upgrades made in Derby Day 2.0.

## Quick Start

```bash
npm install
npm run dev
```

Visit the local Vite URL printed in your terminal. In development, the **Effect UI DevTools** overlay is available automatically.

## Verification & Testing

```bash
npm run typecheck   # Strict TypeScript 7 check (exactOptionalPropertyTypes)
npm test            # Vitest 5: domain unit, Story, HtmlScene, and HtmlPlay tests
npm run build       # Production Vite bundle output to build/
npm run preview     # Preview production build on http://127.0.0.1:4173
```

## Firebase Configuration & Deployment

Defaults target the `derby-day` project configured in `.firebaserc`. Optional overrides can be placed in `.env.local` (see `.env.example`).

### Local Emulators
```bash
npm install -g firebase-tools
npm run emulators
```
Set `VITE_USE_FIREBASE_EMULATORS=true` in `.env.local` to connect Auth (`9099`) and Realtime Database (`9000`) locally.

### Deploy to Firebase Hosting
```bash
npm install -g firebase-tools
firebase login
npm run deploy:hosting   # Build and deploy Hosting only
npm run deploy           # Build and deploy Hosting + RTDB rules
```

### Automated GitHub Actions Deploys
The repo includes two Firebase Hosting workflows:
- [`.github/workflows/firebase-hosting.yml`](./.github/workflows/firebase-hosting.yml) — deploys the `live` channel to `https://derby-day.web.app` on every push to `master` (and on manual `workflow_dispatch`, which fails loudly if the secret is missing).
- [`.github/workflows/firebase-hosting-preview.yml`](./.github/workflows/firebase-hosting-preview.yml) — deploys a 7-day preview channel and comments the preview URL on every same-repo pull request.

To activate automated deploys, add the `FIREBASE_SERVICE_ACCOUNT_DERBY_DAY` repository secret using either method:
1. Run `firebase init hosting:github` locally in the repo (select `derby-day` and keep the existing workflows when prompted).
2. Create a GCP service account in project `derby-day` with `roles/firebasehosting.admin`, `roles/firebaseauth.admin`, `roles/serviceusage.serviceUsageConsumer`, and `roles/serviceusage.apiKeysViewer`, save its JSON key as the GitHub repository secret `FIREBASE_SERVICE_ACCOUNT_DERBY_DAY`, then trigger **Actions → Deploy to Firebase Hosting → Run workflow**.

Until that secret is added, pushes skip deployment cleanly with a notice in the workflow summary.