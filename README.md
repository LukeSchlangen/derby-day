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
The repo includes [`.github/workflows/firebase-hosting.yml`](./.github/workflows/firebase-hosting.yml). To enable automatic deploys to Firebase Hosting on every push to `master`:
1. Generate a Firebase service account JSON (or run `firebase init hosting:github`).
2. Add it as a GitHub Actions secret named `FIREBASE_SERVICE_ACCOUNT_DERBY_DAY`.
Until that secret is added, the workflow completes cleanly with a notice skipping deployment.