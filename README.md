# Gym RL

A habit tracker for showing up to the gym, built on reinforcement-learning
principles: shaping (points for just showing up), a variable-ratio reward
schedule (a weighted mystery-reward spin after each visit), streaks, and
ADHD-friendly novelty missions + an interval timer to cut boredom mid-session.

Data is stored locally in your browser (`localStorage`) — nothing leaves
your device.

## Run it locally

```bash
npm install
npm run dev
```

## Deploy to GitHub Pages

This repo ships with a GitHub Actions workflow
(`.github/workflows/deploy.yml`) that builds and deploys automatically
on every push to `main`.

1. Create a new repo on GitHub (see the two options below).
2. Push this folder to it.
3. In the repo, go to **Settings → Pages → Build and deployment → Source**
   and select **GitHub Actions** (only needs doing once).
4. Push to `main` — the workflow builds the app and publishes it to
   `https://<your-username>.github.io/<repo-name>/`.

### If you name the repo anything other than `gym-rl`

Update the `base` value in `vite.config.js` to match your repo name exactly,
or the deployed page will load with broken asset paths.

### Option A — with the GitHub CLI (`gh`)

```bash
cd gym-rl-app
git init
git add .
git commit -m "Initial commit: Gym RL habit tracker"
gh repo create gym-rl --public --source=. --remote=origin --push
```

### Option B — without `gh`

1. Create a new empty repo at https://github.com/new (name it `gym-rl`,
   don't initialize it with a README/.gitignore).
2. Then:

```bash
cd gym-rl-app
git init
git branch -M main
git remote add origin https://github.com/<your-username>/gym-rl.git
git add .
git commit -m "Initial commit: Gym RL habit tracker"
git push -u origin main
```

Either way, finish with step 3 above (select "GitHub Actions" as the Pages
source) — that's the one thing that can't be done from the command line
and has to be clicked once in the repo settings.
