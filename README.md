# Road Rage: India

A browser driving game set on the Vice City waterfront. Play as Jason and Lucia over a weekend at **18 Palmetto Lane, Ocean Beach**. Walk through their shared flat, go outside and open the dark-blue fastback’s right-hand door. The weekend takes you past autos, tea stalls and a monsoon diversion.

## Play locally

Use Node.js 22.12 or later. Run these commands in the project directory.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5174 --strictPort
```

Open [the local preview](http://127.0.0.1:5174/). The 3D scene uses WebGL 2. Completed missions, cash, XP and reputation are saved in this browser.

Each of the four missions saves checkpoints along the drive. Choose **Retry from checkpoint** after a failed attempt, or **Resume checkpoint** from the title screen after leaving or reloading. Completed roadside questions stay answered.

To start over, choose **Reset game** on the title screen or in the pause menu. Confirm to clear your saved career and return to Mission 1.

All four story missions use the same driving pace. The game clock gradually speeds up to 1.6× at cruising speed and returns to real time for parking. You can accelerate past 40 km/h. Staying over a posted limit earns a ₹500 in-game fine per speeding incident, and the drive continues. On Jason’s first drive, the stop sign and signal are 179 metres apart.

| Mission | Driver | On the road |
| --- | --- | --- |
| License to Survive | Jason | Take your first car to Motor Works. Identify signs as you encounter them and put each answer into practice. |
| Bumper to Bumper | Lucia | Take the keys at Motor Works and deliver the shopkeeper’s parcel through market traffic. |
| The Road Is Lying | Jason | Get Niko to the hospital in monsoon rain. Lucia helps you spot the diversion. |
| Police, Papers & Pressure | Lucia | Leave the hospital for the party. Jason has the documents when an officer calls you over. |

Continue from the mission report to hand the story to the next character. Finishing the fourth mission opens free roam, where you can swap drivers while parked. Money, ranks, fines and licences are in-game rewards and consequences.

## Controls

Use **WASD** or the **arrow keys** to walk. Press **E** at the front door to leave home. Walk to the driver's side, press **E** to open the door, then press **E** again to sit down. You can also click or tap the interaction prompt.

Once seated, use **WASD** or the **arrow keys** to drive. Brake with **S**, **↓** or **Space**. At rest, release and press the brake again to reverse. **Q** operates the left indicator, **L** the headlights and **H** the horn. At the police checkpoint, stop in the gold bay to show the papers. **Esc** pauses the drive and **M** toggles sound. Touch devices have on-screen controls.

## Development

Mission 1 tests whether players stop on their first approach after answering the road-sign quiz upfront or at the roadside. Open **Live results** on the title screen to follow the two groups. The game works with the settings blank. See the [Flagsmith Cloud and Neon setup guide](docs/quiz-timing-experiment.md) to enable assignment and live counts.

- `npm test` runs simulation and regression tests.
- `npm run build` type-checks the project and builds the production game.
- `npm run test:e2e` runs Chrome checks against the production preview after a build. To test a running server, set `QA_BASE_URL` to its URL.

The road lessons draw on [Delhi Traffic Police’s signage guide](https://traffic.delhipolice.gov.in/en/learn-road-signages-and-markings-0) and the [Ministry of Road Transport and Highways advisory on digital documents](https://mparivahan.parivahan.gov.in/docs/Advisory1-23-09-19.pdf).
