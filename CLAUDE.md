# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"Gym RL" (repo name `showapp`) — a gym habit tracker built on reinforcement-learning
principles: shaping (points for showing up), a variable-ratio reward schedule (weighted
mystery-reward spin after each visit), streaks, and ADHD-friendly novelty missions plus
an interval timer. All state is stored client-side in `localStorage` (key
`gym-rl-state-v1`); there is no backend.

## Commands

```bash
npm install      # install deps
npm run dev      # start Vite dev server
npm run build    # production build to dist/
npm run preview  # preview the production build locally
```

There is no test suite, linter, or type checker configured in this repo.

## Architecture

This is a minimal Vite + React app with almost the entire application in a single file:

- `src/main.jsx` — mounts `<App />` into `#root`.
- `src/App.jsx` — the whole app: state model, persistence, business logic, and all UI
  components (Header, TabNav, Dashboard, MissionsTab, RewardsTab, TimerTab, etc.), plus
  inline style objects and a `<GlobalStyle>` component for CSS vars/keyframes. There is
  no component-per-file split, no CSS files, and no external state management — just
  `useState`/`useEffect`/`useRef` and plain objects.

Key concepts in `App.jsx`:
- **State shape**: `DEFAULT_STATE` defines `totalPoints`, `totalVisits`, `streak`,
  `lastVisitDate`, `visits[]`, `rewardPool`, `missionPool`, `todayMissions`, and
  `timerSettings`. `loadState()`/`saveState()` sync this to `localStorage`; all mutations
  go through the `updateState()` callback so every change is persisted automatically.
- **Reward tiers**: `TIER_META` (small/medium/large) defines weight, points, and color
  for the weighted-random reward spin. `pickWeighted()` does the weighted draw;
  `runSpin()` animates a slot-machine-style reveal before calling back with the result.
  Only one visit can be logged per calendar day (`alreadyLoggedToday`, keyed off
  `todayStr()` using `en-CA` locale for `YYYY-MM-DD` formatting).
- **Streaks**: computed via `daysBetween()` — a visit exactly 1 day after the last one
  extends the streak, otherwise it resets to 1. `stageFor(streak)` maps streak length to
  a "Showing Up" / "Building Momentum" / "Locked In" stage label.
- **Missions**: two random entries from `missionPool` are selected once per day
  (effect keyed on date change) and stored in `todayMissions`; completing them adds a
  small points bonus on top of the base visit points and the reward-tier points.
- **Timer**: a self-contained work/rest interval timer (`TimerTab`) using the Web Audio
  API for beeps between phases; settings are saved back into the main state.

Editing this file: since everything lives in one large `App.jsx`, prefer scoping changes
tightly to the relevant function/component rather than restructuring, unless a refactor
is explicitly requested.

## Deployment

GitHub Actions (`.github/workflows/deploy.yml`) builds and deploys to GitHub Pages on
every push to `main`. `vite.config.js` sets `base: "/showapp/"` to match the GitHub Pages
project-site path (`https://<username>.github.io/showapp/`) — this must be kept in sync
with the actual repo name.
