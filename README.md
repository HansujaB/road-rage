# Road Rage : GTA 6 x India

> A GTA-inspired traffic simulator built on Indian roads and Indian traffic rules. Learn driving rules by experiencing them behind the wheel — not by memorizing a book.

**Essentially built for kids to learn traffic rules in a fun way.**

## Table of Contents

- [About the Project](#about-the-project)
- [Play Online](#play-online)
- [Gameplay Overview](#gameplay-overview)
- [Key Features](#key-features)
- [Controls](#controls)
- [The Experiment: Quiz Timing](#the-experiment-quiz-timing)
  - [Hypothesis](#hypothesis)
  - [Variant A vs Variant B](#variant-a-vs-variant-b)
  - [Methodology](#methodology)
  - [Results & Findings](#results--findings)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Running Locally](#running-locally)
  - [Running with Flagsmith](#running-with-flagsmith)
- [Project Structure](#project-structure)
- [Testing](#testing)
- [Deployment](#deployment)
- [Acknowledgments & References](#acknowledgments--references)

---

## About the Project

In India, applying for a learner's license usually means watching a video, reading material, and taking a test. It's boring. You read about traffic signs, speed limits, rules, and penalties without ever understanding how they look or work in real life.

**Road Rage : GTA 6 x India** changes that. It is a GTA-inspired traffic simulator set on Indian roads, built to make learning traffic rules fun — especially for kids and first-time drivers preparing for their learner's license.

You drive through story missions where you encounter real-world Indian driving situations: traffic signals, road signs, potholes, traffic police, speed limits, and the documents you must carry while driving. Break a rule — take a wrong U-turn, overspeed, ignore a signal — and the game flags it, tells you what you did wrong, and restarts you from a checkpoint. You earn points, XP, and a driving score so you can actually see how good and safe a driver you are becoming.

The core idea is simple: make learning traffic rules less like reading a general-knowledge book and more like playing a game where you experience the rules instead of just memorizing them.

## Play Online

Play the deployed game here: [road-rage-two.vercel.app](https://road-rage-two.vercel.app)

---


## Gameplay Overview

You play as Jason or Lucia across four story missions set in an Indian street environment inspired by the energy of GTA VI. Each mission teaches traffic rules through active driving:

1. **License to Survive** (Jason) — Take your first car to Motor Works. Identify signs as you encounter them and put each answer into practice.
2. **Bumper to Bumper** (Lucia) — Take the keys at Motor Works and deliver the shopkeeper's parcel through market traffic.
3. **The Road Is Lying** (Jason) — Get to the hospital in monsoon rain. Lucia helps you spot the diversion.
4. **Police, Papers & Pressure** (Lucia) — Leave the hospital for the party. Jason has the documents when an officer calls you over.

Finishing the fourth mission opens free roam, where you can swap drivers while parked. Money, ranks, fines, and licences are in-game rewards and consequences.

---

## Key Features

| Feature | Description |
|---------|-------------|
| **Indian traffic rules** | Traffic signals, road signs, speed limits, U-turns, and documents you must carry while driving. |
| **Consequence-driven learning** | Break a rule and the game tells you what went wrong, then restarts you from a checkpoint. |
| **Driving score** | Earn points, XP, and a driving score that reflects how safe and skilled you are becoming. |
| **Checkpoint system** | Retry from a checkpoint after a failed attempt, or resume from the title screen after reloading. |
| **Free roam** | Swap drivers while parked after completing all four missions. |
| **A/B experiment** | Quiz timing tested with Flagsmith to find when teaching traffic rules works best. |

---

## Controls

**On foot**
- **WASD** or **arrow keys** to walk.
- **E** at the front door to leave home. Walk to the driver's side, press **E** to open the door, then press **E** again to sit down. You can also click or tap the interaction prompt.

**Driving**
- **WASD** or **arrow keys** to drive. Brake with **S**, **↓**, or **Space**. At rest, release and press the brake again to reverse.
- **Q** operates the left indicator, **L** the headlights, and **H** the horn.
- At the police checkpoint, stop in the gold bay to show your papers.
- **Esc** pauses the drive; **M** toggles sound. Touch devices have on-screen controls.

---

## The Experiment: Quiz Timing  (Flagsmith)

### Hypothesis

My hypothesis was that if I taught users traffic rules through the signs they encountered during the mission, they would understand them better and be more likely to follow them correctly — like stopping at a STOP sign on their first approach.

I initially thought that teaching users as they encountered signs during the game would work better. Flagsmith helped me realize that giving users a little context beforehand might actually prepare them to make better decisions once they started driving.

### Variant A vs Variant B

I created a Flagsmith experiment for Mission 1 quiz timing with two variants, splitting traffic 50/50:

| Variant | Name | Approach |
|---------|------|----------|
| **A** | `before_mission` | A short 4-question quiz **before** the mission starts. |
| **B** | `at_the_sign` | A quiz and instructions **during** the mission itself, as the user encounters each traffic sign. |

### Methodology

- **Traffic split:** 50/50 between both variants.
- **Success measure:** How many users stopped correctly at the first STOP sign on their first approach.
- **Experiment scale:** 179 users.
- **Metric type:** Occurrence — whether each identity stopped at the sign at least once.
- **Primary metric:** `mission1_first_stopped`.
- **Diagnostic metric:** `mission1_second_stopped` (an unprompted STOP sign later in the drive with no quiz, penalty, or reward — evidence that the player applied the rule later on the same drive).

### Results & Findings

The results were opposite to what I expected:

| Metric | Result |
|--------|--------|
| **Winning variant** | Variant A (`before_mission`) |
| **Lift over Variant B** | +8.1% |
| **Win probability** | 59% |

The before-mission quiz outperformed the during-mission approach by 8.1%, with a 59% probability of being the winning variant.

**The takeaway:** When you're building an educational game, it's not just about what you teach — it's also about **when** you teach it. Giving users a little context before they start driving prepared them to make better decisions once they were behind the wheel.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Runtime | TypeScript + Vite |
| Rendering | Three.js WebGLRenderer (WebGL 2) |
| Physics / Collision | Rapier 3D (`@dimforge/rapier3d-compat`) |
| Experimentation | Flagsmith Cloud Free + `@flagsmith/flagsmith` v12.6.0 |
| Database | Neon serverless PostgreSQL |
| Testing | Vitest + Playwright |
| Hosting | Vercel |

---

## Getting Started

### Prerequisites

- Node.js 22.12 or later
- A Flagsmith Cloud account (for the experiment)
- A Neon project (for persistent gameplay counts, optional for local play)

### Installation

```sh
npm ci
```

### Running Locally

```sh
npm run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

Open [http://127.0.0.1:5174/](http://127.0.0.1:5174/).

The 3D scene uses WebGL 2. Completed missions, cash, XP, and reputation are saved in your browser. Each mission saves checkpoints along the drive. Choose **Retry from checkpoint** after a failed attempt, or **Resume checkpoint** from the title screen. To start over, choose **Reset game** on the title screen or in the pause menu.

### Running with Flagsmith

1. Copy `.env.example` to `.env.local` and fill in your Flagsmith and Neon values.
2. Run `npm run db:migrate` to create the experiment table.
3. Restart the dev server.
4. Open the game and the **Live results** link in separate tabs to follow the two variant groups.

The game works with the Flagsmith settings blank; assignment and live counts require the variables above.

---

## Project Structure

```
last_exit/
├── api/                  # Vercel serverless functions (experiment event intake, results)
├── docs/                 # Flagsmith experiment documentation
│   └── quiz-timing-experiment.md
├── dist/                 # Production build output
├── public/               # Static assets (SVGs, etc.)
├── qa/                   # QA scripts and preview artifacts
├── results/              # Experiment results
├── scripts/              # Migration and export scripts
├── server/               # Server store, analysis, schema, HTTP helpers
├── src/                  # Game source (main.ts, game-view.ts, fixtures.ts, etc.)
├── test-results/         # Playwright test artifacts
├── index.html            # Entry HTML
├── package.json          # Dependencies and scripts
├── playwright.config.ts  # E2E test configuration
├── tsconfig.json         # TypeScript configuration
├── vite.config.ts        # Vite configuration
├── vercel.json           # Vercel deployment config
├── .env.example          # Environment variable template
└── README.md             # This file
```

---

## Testing

| Command | Purpose |
|---------|---------|
| `npm test` | Runs simulation and regression tests (Vitest). |
| `npm run build` | Type-checks the project and builds the production game. |
| `npm run test:e2e` | Runs Chrome checks against the production preview after a build. Set `QA_BASE_URL` to test a running server. |
| `npm run db:migrate` | Creates the experiment table in Neon. |
| `npm run preview` | Previews the production build locally. |

---

## Deployment

### Local preview

```sh
npm run build
npm run preview
```

---

## Acknowledgments & References

- [Delhi Traffic Police — Road Signages and Markings](https://traffic.delhipolice.gov.in/en/learn-road-signages-and-markings-0)
- [Ministry of Road Transport and Highways — Advisory on Digital Documents](https://mparivahan.parivahan.gov.in/docs/Advisory1-23-09-19.pdf)
- [Flagsmith Documentation](https://docs.flagsmith.com/) — experimentation, metrics, warehouse, and Management API setup
- [Flagsmith Cloud](https://app.flagsmith.com/)
- [Neon](https://neon.tech/) — serverless PostgreSQL
- [Vercel](https://vercel.com/) — free hosting and deployment

---

*Built for the Flagsmith hackathon. Road Rage : GTA 6 x India — where learning traffic rules feels like playing a game.*
