# Derby Day — Agent Guide

Derby Day is built with **Effect UI (`effect@^4.2.1`)**, **Vite 8**, **TypeScript 7**, **Vitest 5**, and **Firebase v13**.

Before editing Effect or Effect UI code, consult `node_modules/effect/AGENTS.md` and the type declarations under `node_modules/effect/dist/ui/`.

## Project Structure
Imports across top-level folders use `#*` -> `./src/*.ts`:
- `src/domain/` — Pure Schemas, errors, jockey silks, track venues, race physics, stamina math, and leaderboard aggregation (no DOM/Firebase imports).
- `src/firebase/client.ts` — Lazy modular Firebase v13 singleton with `VITE_FIREBASE_*` overrides and emulator wiring.
- `src/auth/` — `AuthService` (Google Sign-In + Demo Mode + memory test layer) and hosted `AuthProvider`.
- `src/derby/services/DerbyService.ts` — Realtime Database streams, transactions, atomic multi-path updates, Demo Mode store, and memory test layer.
- `src/derby/queries/` — `Query.StreamService` definitions (`LiveHorses`, `LiveRaceHistory`, `LiveTrack`).
- `src/derby/components/` — Core gameplay components (`LobbyView`, `WhipController`, `RaceBroadcast`) and their `Command.Service` definitions.
- `src/sound/` — Procedural Web Audio `SoundService` and hosted `SoundProvider`.
- `src/components/` — Reusable UI elements (`AppHeader`, `HorseCard`, `TrackSelector`, `TrackBackground`, `HowToPlayDialog`, `ConfirmActionDialog`).
- `src/pages/` — Route pages (`LoginPage`, `PlayerPage`, `RaceTrackPage`, `HistoryPage`, `NotFoundPage`).
- `src/styles/` — Vanilla CSS design system (`tokens.css`, `base.css`, `kit.css`, `app.css`).
- `src/routes.ts`, `src/App.ts`, `src/main.ts` — Typed routes, root shell with providers/toasts, and browser entry.

## Commands
- `npm run dev` — Start Vite dev server with Effect UI DevTools.
- `npm run typecheck` — Run strict TypeScript check (`tsc --noEmit`).
- `npm test` — Run Vitest (`Story`, `HtmlScene`, `HtmlPlay`, and domain unit tests).
- `npm run build` — Type-check and build production bundle into `build/`.
- `npm run preview` — Serve `build/` locally on `http://127.0.0.1:4173`.
- `npm run emulators` — Start local Firebase Auth, RTDB, and Hosting emulators.
- `npm run deploy:hosting` — Build and deploy to Firebase Hosting.
- `npm run deploy` — Build and deploy Hosting + RTDB rules.

## Firebase Realtime Database Schema
- `/horses/{horseId}`: `{ name: string, number: 1..10, player: Player | null, whips: Record<string, number> | null }`
- `/race_history/{raceId}`: `{ completedAt: number, trackId: TrackId, durationMs: number, standings: RaceStanding[] }` (legacy raw horse arrays are also decoded gracefully)
- `/settings/trackId`: `TrackId`
