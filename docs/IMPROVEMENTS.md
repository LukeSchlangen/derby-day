# Derby Day 2.0 — Complete Upgrade & Improvements Log

Every item below was identified during the full migration from Create React App / React 17 / Redux / Firebase v8 to **Effect UI 4.2.1**, **Vite 8**, **TypeScript 7**, **Vitest 5**, and **Firebase v13**, and implemented in this upgrade.

---

## 1. Toolchain, Framework & Effect UI 4.2.1 Migration
1. Replaced legacy **Create React App (`react-scripts@4`)** with **Vite 8** (`vite@^8.4.5`) for fast HMR, clean ES module bundling, and deterministic `build/` output.
2. Removed React 17, ReactDOM 17, React Router 5, Redux 4, Redux Thunk, Redux Logger, and Testing Library packages entirely.
3. Adopted **Effect UI (`effect@^4.2.1`)** as the frontend architecture: `effect/ui`, `effect/ui/html`, `effect/ui/kit`, `effect/ui/testing`, and `effect/ui/html/testing`.
4. Added strict TypeScript 7 (`typescript@^7.1.2`) with `"strict": true`, `"exactOptionalPropertyTypes": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`, `"verbatimModuleSyntax": true`, and `"noFallthroughCasesInSwitch": true`.
5. Configured subpath imports (`"#*": "./src/*.ts"`) in `package.json` following Effect UI's official slice-based project structure (`domain/`, `auth/`, `derby/services/`, `derby/queries/`, `derby/components/`, `sound/`, `components/`, `pages/`).
6. Enabled dev-only **Effect UI DevTools** via `@effect/ui-devtools/node` (`DevToolsVite.plugin()`) exclusively when `command === "serve"` so production bundles stay lean.
7. Replaced `public/index.html` with root Vite `index.html` (avoiding build collisions in `build/`) and removed obsolete CRA boilerplate (`src/logo.svg`, `src/reportWebVitals.js`, `src/setupTests.js`).
8. Removed committed cache artifacts (`.eslintcache`, `.firebase/hosting.YnVpbGQ.cache`) and hardened `.gitignore`.
9. Renamed package from legacy `"mob-rule"` to `"derby-day"` v2.0.0 with `"type": "module"` and clear npm scripts (`dev`, `build`, `preview`, `typecheck`, `test`, `deploy`, `deploy:hosting`, `deploy:rules`, `emulators`).

## 2. Critical Bugs Fixed from Original Codebase
10. **Fixed catastrophic infinite wipe on race reset (`Game.js`)**: Previously `resetGame()` attached a permanent `.on('child_added')` listener that wiped `player` and `whips` forever whenever data changed. Replaced with a single atomic multi-path `update(ref(db, "horses"), updates)`.
11. **Fixed `Object.keys(null)` crash (`firebaseObjectToArray.js`)**: Empty Firebase snapshots threw a runtime `TypeError`. `decodeHorsesSnapshot` and `decodeRaceHistorySnapshot` safely handle `null`, `undefined`, and malformed entries.
12. **Fixed `[].every(...) === true` bug (`horsesReducer.js`)**: When zero horses existed in Firebase, `allHorsesSelected` evaluated to `true`, prematurely locking players out of the lobby. `areAllHorsesSelected` now requires `horses.length > 0`.
13. **Fixed in-place array mutation bugs (`Lobby.js`, `Game.js`)**: Replaced mutating `.sort(...)` calls on props/state during render with pure non-mutating `sortByNumber` and `sortRunnersByPosition`.
14. **Fixed `LOGIN_FLOW` missing horses dispatch (`userActions.js`)**: Removed the broken `SET_HORSES` dispatch with `undefined` payload; horses now stream cleanly via `LiveHorses` (`Query.StreamService`).
15. **Fixed `componentWillMount` & memory leaks (`Game.js`, `Whip.js`)**: Eliminated deprecated `componentWillMount`, leaked `setInterval`, leaked `setTimeout`, and un-unsubscribed Firebase listeners. Every stream and timer now uses Effect UI `Subscription` and `Stream.callback` finalizers.
16. **Fixed non-unique / missing tie-break finish places (`Game.js`)**: Multiple horses crossing 100% on the same tick could tie or overwrite places. `stepRaceFrame` breaks ties deterministically by overshoot distance and assigns unique sequential `1..N` places.
17. **Fixed frame-rate-dependent race movement (`Game.js`)**: Replaced fixed `setTimeout(..., 30)` with `HtmlSubscription.onAnimationFrame` and delta capping (`<= 50ms`) so backgrounded tabs never teleport horses across the finish line.
18. **Fixed broken relative asset paths (`Background.js`, `Lobby.js`, `Game.js`)**: Switched from `assets/...` (which breaks on nested routes like `/racetrack`) to root-relative `/assets/...` paths with safe `clampHorseNumber` bounds checking.
19. **Fixed unauthenticated / popup crash paths & missing error feedback**: Added tagged `AuthError` and `DerbyError`, friendly Firebase error messages (`popup-blocked`, `popup-closed-by-user`, `network-request-failed`, `unauthorized-domain`), and accessible alert banners/toasts.
20. **Fixed duplicate `race_history` writes**: `RaceBroadcast` tracks `resultSaved` in its `Model` and dispatches `SaveRaceResultCmd` exactly once when the race finishes.
21. **Fixed stale Firebase whip replay on race mount**: `whipStream` ignores pre-existing historical whips when attaching so horses don't start boosted from prior races.
22. **Fixed duplicate/racy horse claiming**: `claimHorse` and `releaseHorse` use Firebase RTDB `runTransaction` so two players cannot silently overwrite each other's mount, and claiming a new gate atomically releases your previous one.
23. **Fixed player matching fragility**: `isSamePlayer` matches by Firebase `uid` first and falls back to case-insensitive email for legacy records, while explicitly excluding CPU jockeys.

## 3. Firebase v13, Hosting, RTDB Rules & CI Readiness
24. Upgraded Firebase SDK from v8 namespaced compat API to modular **Firebase v13 (`firebase@^13.5.1`)** with tree-shakable imports (`firebase/app`, `firebase/auth`, `firebase/database`).
25. Created lazy singleton client (`src/firebase/client.ts`) supporting `VITE_FIREBASE_*` env overrides with fallback to the existing `derby-day` project config so deployments work immediately.
26. Wired optional local **Firebase Emulator Suite** support (`VITE_USE_FIREBASE_EMULATORS=true`) for Auth (`9099`), Realtime Database (`9000`), and Hosting (`5000`).
27. Upgraded `firebase.json` with SPA rewrite (`** -> /index.html`), `cleanUrls: true`, `trailingSlash: false`, long-lived immutable cache headers for `/static/**`, stale-while-revalidate caching for `/assets/**`, and `no-cache` for `/index.html` and `/manifest.json`.
28. Added security headers including **`Cross-Origin-Opener-Policy: same-origin-allow-popups`** so Google Sign-In popups keep working under Firebase Hosting.
29. Hardened `database.rules.json` with scoped write permissions (`horses`, `race_history`, `settings` writable only when authenticated, root `.write: false`), field validation rules (`name`, `number` 1..10, `player.name`, `whips` 0..100, `trackId`), and `.indexOn: ["completedAt"]` on `race_history`.
30. Added `.env.example` documenting all optional Firebase environment variables.
31. Added GitHub Actions CI workflow (`.github/workflows/ci.yml`) checking `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, required assets in `build/`, and valid JSON in all Firebase configs.
32. Updated `public/manifest.json` from "Create React App Sample" to real Derby Day metadata and theme colors (`#0f3d2e` / `#faf6ee`).

## 4. Effect UI Architecture & Headless Kit Adoption
33. Implemented typed Schema-backed routes (`src/routes.ts`) with `Route.union`, `BrowserRouter.layer`, and `AppRoute.NotFound` catch-all.
34. Replaced Redux store with hosted Effect UI Providers: `AuthProvider` and `SoundProvider` mounted via `Component.provide` on the root shell.
35. Implemented shared reactive data streams with `Query.StreamService` (`LiveHorses`, `LiveRaceHistory`, `LiveTrack`) including `Query.reconnecting` and exponential backoff retries.
36. Implemented all side effects as typed `Command.Service` definitions (`SignInWithGoogleCmd`, `SignInDemoCmd`, `SignOutCmd`, `ClaimHorseCmd`, `ReleaseHorseCmd`, `FillWithCpuCmd`, `SeedHorsesCmd`, `SetTrackCmd`, `SendWhipCmd`, `LeaveHorseCmd`, `SaveRaceResultCmd`, `ResetRaceCmd`, `PlaySoundCmd`, `SendDockWhipCmd`).
37. Integrated 12 accessible headless components from `effect/ui/kit`: `Button`, `Dialog`, `AlertDialog`, `Tabs` (`makeTabs`), `Select` (`makeSelect`), `Progress`, `Meter`, `Switch`, `Avatar`, `Field`, `Input`, `Separator`, plus app-wide `ToastProvider` + `Toaster` + `ToasterRelay`.
38. Scoped per-route `<title>` and meta description via `Head.title`, `Head.titleTemplate`, `HtmlHead.lang`, and `HtmlHead.meta`.

## 5. Visual Design, Gameplay & Accessibility Polish
39. Built a bespoke **Turf Club & Racecourse Broadcast** Vanilla CSS design system (`src/styles/tokens.css`, `base.css`, `kit.css`, `app.css`) with deep racing green, warm parchment, burnished leather, brass gold, and editorial typography (`Fraunces`, `Plus Jakarta Sans`, `JetBrains Mono`).
40. Assigned authentic **Jockey Silk Themes** (saddlecloth colors, accents, contrast-checked text) for all 10 horses (#1–#10).
41. Activated all **8 racecourse venues** already bundled in `public/assets/background/` (`background-1-1.png` through `background-14-1.png`) with a live `TrackSelector` synced across players.
42. Activated unused **fast galloping GIFs** (`horse-1-fast.gif`..`horse-10-fast.gif`) whenever a horse is boosted past the whip threshold.
43. Replaced jumping `left` background math with a seamless CSS dual-tile scrolling `TrackBackground` animation.
44. Added **Instant Demo Mode** (via button with optional Jockey Name or `?demo=1` URL parameter) with pre-seeded horses, live local whips, and sample Race History so anyone can play without Firebase Auth setup.
45. Upgraded the race experience with a **3-2-1 Gate Countdown**, checkered finish line, live top-3 ticker, elapsed race timer, **smart CPU jockey AI pacing**, **Broadcast Kiosk Mode** (`f`), **procedural Web Audio SFX** (`m` to mute), **single-device Whip Dock** (`Space`), and a **Photo-Finish Podium** with **10-second Auto-Reset Countdown** & **Hold Results** pause toggle.
46. Added **empty-field seeding** buttons (8-horse or 10-horse classic thoroughbred fields) and a full **Race History & Standings** page (`/history`) supporting both new structured records and legacy `horses[]` arrays, with Races, Horses, and Jockeys tabs.
47. Polished accessibility & mobile ergonomics: single `<h1>` per page, semantic landmarks, ARIA roles/labels on buttons/meters/dialogs/toasts, `:focus-visible` outlines, `@media (prefers-reduced-motion: reduce)`, `touch-action: manipulation` on whip controls, and responsive mobile header/grid layouts.

## 6. Automated Testing & Documentation
48. Added comprehensive `@effect/vitest` test suite covering pure domain logic (`Horse.test.ts`, `Race.test.ts`, `RaceHistory.test.ts`), Effect UI `Story` tests (`WhipController.story.test.ts`, `RaceBroadcast.story.test.ts`), `HtmlScene` tests (`WhipController.scene.test.ts`, `LoginPage.scene.test.ts`), and a full end-to-end `HtmlPlay` integration test (`App.play.test.ts`) using `TestClock`, `Router.memory`, and in-memory service layers.
49. Added `AGENTS.md` (linking `node_modules/effect/AGENTS.md` and describing Derby Day's architecture), updated `README.md`, and documented every change here in `docs/IMPROVEMENTS.md`.

## 7. Wave 2 — Reliability, Host Controls, Broadcast Polish & Auto-Deploy
50. **Independent Firebase emulator guards (`src/firebase/client.ts`)**: Split `emulatorsConnected` into `authEmulatorConnected` and `dbEmulatorConnected` so initializing Database before Auth can never invoke `connectDatabaseEmulator()` twice.
51. **Deterministic whip stream priming (`src/derby/services/DerbyService.ts`)**: Removed the 350ms wall-clock fallback in `whipStream` and relied strictly on Firebase RTDB's `onValue(..., { onlyOnce: true })` priming guarantee.
52. **Fixed Firebase double-whip (`src/derby/components/RaceBroadcast.ts`)**: In Firebase mode, `ClickedDockWhip` no longer mutates `runners` locally alongside `SendDockWhipCmd`; the authoritative `whipStream` event applies the boost exactly once.
53. **Fixed duplicate auto-reset trigger (`src/derby/components/RaceBroadcast.ts`)**: Guarded `AutoResetTick` and its `Subscription` on `autoResetRemaining > 0`, transitioning `autoResetRemaining` to `0` before firing `ResetRaceCmd`.
54. **Added sprint GIF preloading during countdown (`src/derby/components/RaceBroadcast.ts`)**: Preloads `horse-N-fast.gif` assets during the 3-2-1 gate countdown so the first whip burst renders without frame flicker.
55. **Added broadcast gate burst, live lead progress bar & finish split margins (`src/domain/Race.ts`, `src/derby/components/RaceBroadcast.ts`)**: Added `"AND THEY'RE OFF!"` animation on start, live lead `Progress` meter in the HUD, and pure `formatSplitMargin` (`"Winner"` / `"+0.42s"`) column in the Photo-Finish Podium table.
56. **Fixed human jockey avatars (`src/components/JockeyAvatar.ts`)**: Created a reusable `JockeyAvatar` using `effect/ui/kit` `Avatar` so human players without a photo show crisp initials badges instead of the CPU robot avatar across `HorseCard`, `RaceBroadcast`, and `HistoryPage`.
57. **Added inline Google `"G"` SVG mark (`src/pages/LoginPage.ts`)**: Rendered using Effect UI's typed `h.svg` and `h.path` builders inside `"Sign in with Google"`.
58. **Added live offline connectivity indicator (`src/App.ts`)**: Wired `HtmlSubscription.onConnectivity` to show a non-intrusive status banner if a live Firebase session drops offline.
59. **Persisted sound mute preference (`src/sound/SoundProvider.ts`)**: Reads initial mute state from `localStorage` (`derby-day:muted`) and saves updates through `SaveMutePrefCmd`.
60. **Added in-lobby host controls (`src/derby/components/LobbyView.ts`)**: Added **Copy Join Link** (`CopyJoinLinkCmd`), **Switch to 10/8 Horses** (`ConfirmActionDialog` + `SeedHorsesCmd`), and **Reset Gates** (`ConfirmActionDialog` + `ResetGatesCmd`) right in the Lobby toolbar.
61. **Added guarded Firebase Hosting deploy workflow (`.github/workflows/firebase-hosting.yml`) & expanded tests**: Automatically deploys to Firebase Hosting `live` channel once `FIREBASE_SERVICE_ACCOUNT_DERBY_DAY` is configured in GitHub Secrets, and added unit/story tests (`client.test.ts`, `LobbyView.story.test.ts`, plus expanded `Race.test.ts`, `RaceBroadcast.story.test.ts`, and `App.play.test.ts`).
