# Last Exit FM — Game design and production plan

## Current mission revision · Learn by doing

This revision supersedes the timed D06 and D07 tutorials and the fixed player assignment in D01. Keep the two distinct problems, the district, recoverable failures, and the four-wave dispatch simulation.

| Stop | What the player physically does | What the game makes visible | Transfer to a real system |
|---|---|---|---|
| Radio booth | Choose Lucia or Jason. Walk to the marked switchbox using its direction and distance. | The selected character moves; the partner accompanies the instruments to the ferry. | Establish the trip before introducing technical vocabulary. |
| Cab stands · guided practice | Dispatch six riders toward five seats at A. See the single stranded rider. Move one rider to B and run the example again. | Show arrivals, seats and the count left behind together. Each step waits for input. | Each stand is a server with a finite processing rate. A waiting rider is a queued request. |
| Cab stands · fresh rush | Route twelve new riders per wave across A and B. A already has four waiting. Try a split, watch the queues, and recover from a poor split. | Show why matching five arrivals to five seats leaves four still waiting; a spare seat lets the old queue drain. | The player can explain how a load balancer uses spare capacity on another server. |
| Pier · missing reply | Follow one boarding request to the gate. Check the book when the reply disappears. Compare two opens for one passenger, then choose a stable wristband number and file its receipt. | Distinguish sends, admissions and the reply. A retry returns the same receipt. | The wristband is an idempotency key. The stored result prevents repeated work. |
| Pier · missing request | Check the book for a second band. This time it is empty. Resend and watch the first admission occur. | Two different losses produce the same dark scanner light. The book establishes which work already happened. | A client can retry the same operation safely after an uncertain outcome. |

Acceptance requires input-driven lessons, a clear next action, a causal explanation after mistakes, a successful transfer case, both playable characters, and continuation of saved shifts. Verify keyboard and touch journeys. Continue deferring Flagsmith.

**Build target:** A single-player, third-person **3D browser game** about keeping a coastal city's last ferry running. Walk, run, jump, orbit the camera and operate equipment in a continuous district. Ship **two distinct story missions**. The first teaches load balancing. The second teaches safe retries. Flagsmith tests whether watching a dispatch replay helps players handle a new rush. Target a complete playable build Thursday night, November 26, with Friday morning, November 27 (IST) as the public-release fallback.

**This file is the source of truth.** The project lead owns it. Before changing a route, control, story beat, visual treatment, simulation rule or event, find its decision ID below. Update that section, its acceptance test and the decision log together. If an implementation detail is unspecified, the owning agent proposes a default to the lead. A demo build, screenshot or analytics screenshot is evidence of execution. This document is the specification.

| If the question is… | Look here | Decision owner |
|---|---|---|
| What is the player fantasy, and how does the night end? | D01, D06, D07 | Lead + mission director |
| Where does an object go and how should it look? | D02–D04, including shot cards | World artist |
| How should the avatar and camera feel? | D05 | Controller engineer |
| Which controls, panels and sounds appear? | D05, D08 | UI engineer |
| Which numbers decide success, failure or a recovery? | D06–D07 | Simulation engineer |
| What runs in the browser and what gets saved? | D09 | Lead |
| What exactly differs in the experiment? | D10 | Experiment engineer |
| How many agents, which model, which files, when? | D11 | Lead |
| What can be cut, and what counts as shipped? | D12 | Lead + QA |

## D01. The game and its story

**Working title:** *Last Exit FM: The Last Boat*. **Setting:** a waterfront neighborhood of Vice City, Leonida on the closing night of a waterfront festival. **Player:** Jason Duval, the local station's night runner, wearing a backward cap, ivory tank, cargo trousers and sneakers. Jason has a concrete reason to finish the shift: Lucia Caminos is bringing the festival band's instruments home on the last ferry. **Voice:** Cal Hampton, the night host, sends short scripted radio transmissions. No player chat, dialogue entry, messaging UI, multiplayer, account or lobby.

On the first frame, Jason stands outside a radio booth. Behind them the station turntable is still spinning. Ahead, one taxi line snakes past a shuttered cinema while the other curb sits empty. Farther down the same street is the ferry, already lit for departure. The player can turn around, look up at the station sign, walk around a cab, or go straight to the job. The world exists at street level throughout both missions.

| Act | Play time target | Player intention | Payoff |
|---|---:|---|---|
| Opening — *Dead Air* | 10–25 s | Follow Cal's call from the booth to the curb switchbox. | The first goal is a physical object the player can reach by walking. |
| Mission 1 — *Split the Fare* | 2–3 min | Get festival passengers to the pier by using both taxi stands. | Riders board cabs and arrive at the ferry gates. The line the player fixed becomes the crowd in Mission 2. |
| Mission 2 — *One Ticket Too Many* | 2–3 min | Bring the pier's ticket scanner back into service after its acknowledgment light goes dark. | One wristband opens the gate once even when the player resends it. Lucia and the instruments board. |
| Ending — *Back on Air* | 15–25 s | Walk to the rail or watch from the kiosk. | The boat actually pulls away. Cal signs off. Two short receipts describe what this player did. District remains walkable; either mission can be replayed. |

**Playing contract.** Traversal is on foot. Cabs and the ferry are animated world actors. Each mission includes walking, inspection, a consequential intervention, visible feedback and a recovery route. Players can take a scenic detour and return to the active objective. Ambient story time advances on mission beats, so looking around cannot cause an off-screen failure.

## D02. Reference board and how to trace design decisions

The team takes **lighting and city composition** from coastal crime-game imagery, **movement conventions** from Roblox, and builds an **original stylized 3D district**. Use the references below as distinct inputs. A beautiful screenshot says little about movement feel; a movement reference says little about our palette.

| Ref | Source | Study this specific thing | Transfer into our game | Verify in our build |
|---|---|---|---|---|
| R1 | [Rockstar's official GTA VI screenshot gallery](https://www.rockstargames.com/VI/media/screenshots) | Pick one waterfront street image with palms against the sky and one dusk architecture image. Inspect the horizon, foreground occlusion, bright sign and cool shadow. | A palm or awning frames the street corner, an amber booth reads against cool asphalt, and a ferry mast is visible beyond the roofs. Design an original street grid, signs and façades. | Compare composition at the spawn camera and at the end of the promenade. Identify the first object a viewer notices in each. |
| R2 | [Roblox Creator Hub camera guide](https://create.roblox.com/docs/workspace/camera) | The relationship between a third-person avatar, camera orbit and zoom. | Camera-relative movement, avatar facing travel, right-drag orbit, wheel zoom and wall avoidance. | Record an orbit while standing, a 90° camera turn while moving, and backing against a wall. The avatar stays controllable in all three. |
| R3 | [Roblox Creator Hub mobile input guide](https://create.roblox.com/docs/input/mobile) | Separation of movement, look space and action buttons in a two-thumb layout. | Left thumb moves, right thumb drags to look, jump and contextual use sit in reach. | Walk, orbit and use a kiosk on a physical phone. Test simultaneous touches and releasing one thumb first. |
| R4 | [Kenney commercial city kit](https://kenney.nl/assets/city-kit-commercial) and [car kit](https://kenney.nl/assets/car-kit) | Inspect module scale, repeatable façade widths, car silhouettes and batch-friendly materials. These are candidate CC0 production assets. | Use compatible base meshes for background blocks and taxis. Recolor to our palette. Model the FM booth, split switch, scanner and ferry bow as recognizable hero assets. | Review a grayscale street render. Each mission location has a unique silhouette even with signs hidden. Record the source and license for each imported pack. |
| R5 | [Three.js animation blending example](https://threejs.org/examples/webgl_animation_skinning_blending.html) | Watch the handoff between idle, walk and run. | Blend Jason's poses and keep foot cadence aligned to speed. For a rigid segmented character, animate the same named states procedurally. | Film start, stop, reverse and jump in profile. Feet stay near the ground and the avatar faces movement independently of camera orbit. |

**Reference-tracing workflow, owned by the world artist.**

1. Select two R1 source frames. Record the gallery image title or stable URL in the reference register below. Choose frames for a named shot card before modeling.
2. In a design tool, use three temporary overlays: horizon and vanishing lines; large light/dark masses; sightline from player to landmark. Trace only this abstract structure. Sample a small color relationship such as “bright warm subject against desaturated cool road.” The shipped meshes, characters, logos, textures, dialogue and audio are original or licensed assets.
3. Build the corresponding shot from grey boxes in Three.js. Put a 1.75 m stand-in at Jason's feet and use the gameplay FOV. Export the fixed pose with the shot ID. If a landmark disappears at player height, move the landmarks before adding textures.
4. Replace grey boxes with the art kit. Review reference, greybox and final frame side by side at the same aspect ratio. Document one intentional difference and one correction, e.g. “lowered the awning so the crane silhouette survives in portrait.”
5. In this file, record the approved build revision and capture path. Store actual images with implementation QA artifacts. A shot is approved only after a human or visual reviewer sees the rendered frame. The rows below start pending because implementation has not begun.

| Shot | Reference | Greybox capture | Art capture | Reviewer / revision |
|---|---|---|---|---|
| S01 booth to curb | R1 street + R2 | Pending | qa/screenshots/02-desktop-spawn.png | Browser QA; creative sign-off pending |
| S02 two taxi stands | R1 sign/shadow + R4 | Pending | qa/screenshots/03-taxi-stalled.png | Browser QA; creative sign-off pending |
| S03 pier scanner | R3 touch reach + R4 | Pending | qa/screenshots/06-scanner-restored.png | Browser QA; creative sign-off pending |
| S04 departing ferry | R1 waterfront | Pending | qa/screenshots/09-ferry-departure.png | Browser QA; creative sign-off pending |

## D03. District layout and locked shots

Build a single **90 × 80 m** waterfront block, including the berth. A distant skyline and moving traffic beyond the walkable boundary suggest a larger city. Three.js convention: Y up, north is negative Z, east is positive X. Coordinates below are (X, Z) in meters relative to the district center. These are gameplay anchors that the art, camera, triggers and QA must share.

~~~text
                       NORTH · WATER
    ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
     West quay       Ferry berth (+42,-36)  ══► departure
                      Pier scanner (+36,-22)  [S03, S04]
                                │
   Stand A (−19,−6)       Stand B (+12,−6)   Promenade
           ╲                  ╱                    │
            ═════ Festival Avenue ═════════════════╝
                      Split box (−5,+8) [S02]
                           │
            Radio booth (−12,+26) [S01]    Cinema façade
                       SOUTH · CITY
~~~

| Location | Shape, orientation and purpose | Construction / player route |
|---|---|---|
| Booth and spawn | Low cream booth, tall red antenna. Spawn just outside the door facing the switchbox. | First objective is about 20 m away. Keep a clear 3 m pedestrian route. The booth's side wall provides an immediate camera-collision test. |
| Split box and taxi stands | Yellow split switch at the fork. Stand A uses a square canopy; B uses an arch. | From the switch, both queues and their signs fit in one 58° camera view when inspecting. Route the two cab loops behind the foreground sidewalk. |
| Promenade | A bend toward the terminal with water on one side and cinema posters on the other. | The first departing cab turns toward the pier. Gate lights turn on in sequence so the mission handoff is readable with sound off. |
| Pier and ferry | Teal scanning kiosk beneath a tall blank arch and a coral ferry with two roof lights. | A ramp connects street and pier. End shot sees bow, gangway and sky. Low rails and invisible perimeter colliders keep the player on the walkable quay. |

**GTA VI waterfront direction.** Match the supplied miniature-character and sunset-city references with sculpted faces, fitted clothing, pastel Art Deco street fronts, layered neon towers and a curving causeway. At the switch, six distinct buildings and a four-door cab with glass, alloy wheels and roof sign must be recognizable at gameplay distance. Review this view after district art changes. At shoulder height outside the radio booth, Jason hears the FM host and a ferry horn. Around the cinema awning, a cab turns through the intersection as the sunset catches its roof. Idle riders face the cab after dispatch. Keep the station, cinema and terminal visually distinct and invest in that one walk, passing traffic and original local radio. Use a common navigation cue for every player.

**Shot cards.** S01: Jason occupies the lower center, booth mast frames left, the yellow switch reads past Jason's right shoulder, ferry mast above the roofs. S02: switch in the near third, square and arch canopies clearly separated, wide view holds after dispatch so moving riders prove the effect. S03: over Jason's shoulder, hand scanner and physical tally lamps visible together, passengers waiting behind the gate. S04: Jason/Lucia foreground, ferry goes left-to-right, the empty berth remains in view. All four are actual perspective views of live 3D meshes. A brief optional inspection camera eases back to the player's previous yaw and zoom when closed.

## D04. Visual and asset specification

**Look.** Build the cast as articulated collectible figurines with modeled eyes, brows, ears, hair, clothing and sneakers. Lucia has a tapered chin, raised cheekbones, large dark almond eyes, a small smile, hoop earrings and a side-parted high ponytail. Dress her in a fitted pink long-sleeved crop top and high-waisted blue jeans. Verify the fringe, ponytail silhouette and expression from the title camera and at the pier. Frame the cast against an illuminated Vice City harbor. Give each street façade a distinct profile, balconies and window depths. Pick one frozen late-sunset direction for the district. Use a peach horizon (#FFAA83), violet sky top (#504875), dark blue pavement (#273746), warm ivory paint (#F3E4C6), coral station branding (#F26658) and sea green (#38A99E). Reserve bright amber (#FFD264) for interactive hardware. Give every objective a recognizable shape as well as a color. Distinguish the two stands with square/arch symbols everywhere.

| Asset group | Launch inventory | Build method |
|---|---|---|
| Player and cast | Jason, Lucia, one cab driver and six reusable passenger looks | Original segmented low-poly rig, feet firmly planted, Jason’s cap and Lucia’s tied hair readable at 6 m. Share geometry, vary silhouette with hats, instrument case and jacket colors. Cal can be radio-only. |
| Architecture | 1 booth, 1 cinema shell, 2 distinct cab canopies, 1 pier arch and scanner hut, 4 repeatable shop fronts, distant skyline | Build hero landmarks at real scale. Use modular background façades and a shared material atlas. Distant buildings can be simple 3D masses. |
| Vehicles and props | 2 cab looks, 1 ferry, split box, scanner, wristband, tally lamps, 1 instrument case, streetlights, bollards, benches, palms | Prefer licensed low-poly modules for generic objects. Custom geometry for interactive hardware. Bold bevels catch rim light. |
| Lighting and motion | One sun, sky fill, player contact shadow, localized pools under lamps, scrolling water normals or simple animated ripples | Bake static shading where useful, use cheap transparent light pools, instance repeated props. Animate cabs along curves, wheel spin by distance, canopy lights by queue state. |

Use small, self-hosted **GLB models** for Jason, taxis, reusable street modules and the ferry. Start from licensed low-poly assets that load directly in Three.js. Add the station's stripe, cab roof sign, switchbox lamps and ferry markings using shared materials and small Three.js meshes. Keep the load pipeline usable without Blender. Use meters and Y-up, feet and axle pivots for animation, and independent collision proxies so scenery streaming never changes the walkable route.

| Load stage | Unique GLBs and maximum file sizes, including embedded textures and animations | Total GLB budget |
|---|---|---|
| Before player control | Shared avatar **350 KB** including locomotion clips, one taxi **150 KB**, street/booth module kit **300 KB**, repeated street props **100 KB** | **900 KB** across at most four model requests |
| During the first mission | Ferry **250 KB**, pier/scanner kit **200 KB**, passenger accessories and instrument case **100 KB** | **550 KB** deferred; show a simple ferry silhouette from spawn |

Download each unique GLB once per visit and reuse its geometry and materials. Use instancing for fixed repeated props, and give each moving cab its own transform. Use material colors or vertex colors for large surfaces and small atlas textures for lettering. Merge unused material slots, strip unused clips and inspect model silhouettes at gameplay distance before increasing detail. Record source, license and actual bytes for every model in the asset manifest. Ship the selected files individually with the game.

**Cold-load acceptance test.** On the deployed preview with the browser cache disabled, use a 10 Mbps connection profile and 100 ms latency. Measure from navigation until Jason responds to movement. Target **≤4 seconds** over the median of three runs; record the device and the slowest run too. Check the network waterfall for repeated cab downloads, texture dependencies and pier assets competing with the opening. Keep the pier visible via its silhouette while detail loads, and allow both missions to work if a decorative model fails. Both experiment arms share the same model bundle and loading order.

## D05. Controls, character and camera

| Action | Desktop | Touch | Acceptance |
|---|---|---|---|
| Move | WASD or arrow keys, relative to camera yaw | Floating left thumbstick, visible on contact | W always travels toward the top of the view. Normalize diagonals. The avatar turns toward movement, and stopping freezes position. |
| Orbit | Hold right mouse and drag | Drag empty space on the right with a separate finger | Full yaw, pitch limited to −15° to +65° under the controller's documented convention. Orbit while standing leaves Jason planted. The next movement uses the new camera heading. |
| Zoom | Mouse wheel | Two-finger pinch outside control buttons | Clamp follow distance to 3–8 m. Suppress page scroll only inside the active game surface. |
| Jump / run | Space jumps, Shift runs | Jump button; full stick deflection runs | Stop has little drift. A held jump produces one takeoff until released. Controls clear on blur, menu open or touch cancellation. |
| Use / leave | E near equipment, click/tap prompt also works; Esc closes | Contextual Use, then visible Back | Within 2.2 m with line of sight, one prompt names the object. Using freezes locomotion and gives focus to the panel. Closing restores camera and focus. |
| Pause | Escape outside a panel | Pause icon | Resume, sound, reduced motion, restart from checkpoint. Browser UI stays usable. |

**Starting values to tune on hardware:** height 1.75 m, collision radius 0.32 m, walk 3.5 m/s, run 6 m/s, jump height 1.15 m, step-up 0.25 m, follow distance 5 m, eye target 1.35 m, vertical FOV 58°. Cast a small sphere from camera pivot toward desired camera position and shorten the arm before it clips a wall. Ease back out after clearing the wall. Separate camera yaw from avatar facing. Preserve a ground reference in portrait. A fall outside the district returns Jason to the last safe anchor, retaining mission progress.

**Animation graph:** idle → walk → run by horizontal speed; jump takeoff → airborne → land from physics; interact pose on valid Use; carry-case idle for Lucia. Crossfade locomotion in roughly 120–180 ms. The avatar, controls, collision and mission interaction must work before an artist spends time on post-processing. Reference the [Rapier kinematic controller guide](https://rapier.rs/docs/user_guides/javascript/character_controller/).

## D06. Mission 1 — Split the Fare

**Story beat:** “Six cabs at the arch and nobody getting in. Jason, check the switch by the cinema.” Cal identifies a symptom. The equipment gives the evidence. The player supplies the fix.

1. Walk from spawn to the amber split box. On Use, a panel slides up while both stands remain visible. Two illuminated strips show arrivals/min and service/min. Rider queues in the street match the counters.
2. **Practice.** The station plays back a sample shift: 12 arrivals per minute, capacity 8 per stand, eight riders already waiting at A, split 6/6. Both arms see the same before/after totals and have six seconds to inspect them. A shows the tally; B also animates arrivals and boardings over the four ticks. Both queues finish empty.
3. **Fresh rush.** A crew moves to B. Start from four waiting at A and zero at B, demand 12, capacity 5 at A and 9 at B. The slider starts at the old 6/6 split. Show all capacities and queues. Players set their own split and press **Send next wave**. First accepted choice is measured. Hints unlock after that choice.
4. Run four ticks of arrivals and service. **4/8** drains A by one per tick. **3/9** also clears both queues. **6/6** grows A's backlog to eight, **5/7** holds it at four, and **2/10** overloads B. Drive both gameplay and scoring from this same reducer.
5. Failure allows **Rewind dispatch**. Describe the outcome the player just saw. A successful retry advances the story; the first-attempt record stays fixed. When the last rider boards, name the lesson *load balancing*.

6. A cab drops off Lucia at the pier. The scanner flashes twice for one wristband. Cal says, **“Jason, Lucia scanned once. Why did the gate count two?”** Activate the promenade route.

**Proof of completion:** player can walk around the empty stand before the task, make an ineffective decision, observe the exact failure, rewind, succeed and watch the crowd appear at the ferry. The mission does not award a pass for simply touching the switch.

## D07. Mission 2 — One Ticket Too Many

**Story beat:** At the pier, Lucia holds up one wristband. The admissions drum reads two. A narrow paper strip shows two attempts to board. Cal says, “The lamp went out after I sent it. Can you tell whether the gate heard me?” The player walks the promenade and investigates a different machine with a different failure mode.

1. **Inspect the contradiction.** On the gate side, inspect the tally drum and replay a six-second trace. The first scan reached the ledger and opened the gate, its acknowledgment was lost, and an automatic resend with a fresh attempt ID admitted the same wristband again. Each trace step lights a corresponding physical part. Record this faulty cycle as evidence. Rewind the demonstration ledger before the repair test.
2. **Set the mechanism.** At the scanner, choose which value the machine stamps on a request: a new transmission number each time, or the wristband's printed boarding number. Toggle **File receipt on admission** at the ledger. Labels describe hardware. A cutaway shows which number persists on the ticket and which changes as it travels. The player presses **Run crossing** to test the combination.
3. **Surprise A — request arrived, acknowledgment lost.** The player can wait, resend, or inspect. Resending with a fresh number opens the gate twice. Reusing a stable number alone also admits twice if the ledger never checks it. With both settings correct, the ledger recognizes the existing receipt, returns it, and the turnstile stays still.
4. **Surprise B — first request never arrived.** A second band has a different boarding number. Its first send drops before the ledger. Waiting indefinitely leaves this passenger behind. Resending with the same boarding number creates the first real admission. This case makes retrying a useful action even after the player has seen duplicate work.
5. **Completion rule:** for two distinct wristbands, the ledger shows two unique admissions, each gate opens exactly once and both scanners receive confirmation. Commit receipt creation and gate authorization as one simulation transition. A repeated boarding ID returns the prior receipt. Retrying the same ID for a different band is invalid in the model. Preserve the trace for the debrief. **Reset test** resets only the test ledger.
6. **Final scene:** Lucia boards carrying the case. The turnstile clicks once, the horn sounds, the ferry moves past the pier lights. Cal says, “Two tickets. Two passengers. We're clear.” Debrief text names *idempotency*: “Keeping the boarding number lets the gate recognize a retry. Storing its receipt lets the gate answer again without admitting someone twice.”

| QA fixture | Expected evidence |
|---|---|
| Fresh number + receipt enabled, acknowledgment lost | Two different receipt keys; duplicate admission. |
| Stable boarding number + receipt disabled | Same key visible twice; duplicate admission. |
| Stable number + receipt enabled, acknowledgment lost | Two attempts, one admission, same receipt returned. |
| Stable number + receipt enabled, first request lost | First attempt absent from ledger, retry admits once. |
| Restore between a lost acknowledgment and retry | Restore both the saved ledger and pending boarding ID. No extra gate opening. |

## D08. Screen, sound and interaction design

**The game opens into the world.** A lean load screen shows the station mark and real progress for essential assets. **Start shift** gives the browser an audio gesture. It starts the game muted if the player selected mute. At spawn, show the objective at the top left and a single movement hint for the detected input. Follow the avatar with the camera immediately. Loading or consent dialogs must finish before the experiment clock starts.

| State | Composition and behavior |
|---|---|
| Roaming | World occupies the viewport. One small objective at top left, pause at top right, radio caption above bottom controls when speaking. Show a single Use prompt by the nearest eligible object. No permanent inventory or minimap. |
| Equipment open | On desktop, bottom equipment tray ≤35% of screen height, world consequences above. On short or portrait screens, switch to a compact sheet with the player able to collapse it to watch the result. Controls have visible names, values and a clear commit button. The street remains 3D behind it. |
| Feedback | The cab pulls away or the turnstile clicks first. Then one sentence explains the observed change. Failure offers Inspect or Retry. No red fullscreen overlay. |
| Debrief | Ivory ferry receipt with mono columns, before/after numbers and one term the player just experienced. Offer Continue or Replay. Keep narrative and mission progress separately from experiment eligibility. |

Use **Barlow Condensed** for signage/headings, **Atkinson Hyperlegible Next** for controls and **IBM Plex Mono** for counters. Subset and self-host only the weights used, with system fallbacks. Keep critical controls at least 44 CSS px and provide keyboard focus, text labels and symbols. Cal's one-way radio uses warm filtered audio, ducked ambience and identical captions. Original sound list: radio click, two-tone dispatch ping, engine pull-away, scanner chirp, distinct duplicate double-click, ferry horn. Reduced motion disables automatic camera pans, screen shake and decorative sway. Cal and the NPCs deliver scripted lines; the game has no chat surface or message transport.

## D09. Exact stack, scene architecture and free deployment

| Layer | Selected stack | Why / boundary |
|---|---|---|
| Runtime | **TypeScript + Vite + Three.js WebGLRenderer (WebGL 2)** | One perspective 3D scene, real depth, orbit camera, instanced environment, GLB loading and character animation. Use a small DOM overlay and CSS for equipment and menus. [Three.js documentation](https://threejs.org/docs/) |
| Collision / input | **Rapier 3D, @dimforge/rapier3d-compat**, initialized asynchronously; browser Keyboard, Pointer and Wheel events | Kinematic capsule, fixed collision proxies, ground detection, camera sweeps, deterministic inputs. Movement and camera are custom to D05. [Rapier controller guide](https://rapier.rs/docs/user_guides/javascript/character_controller/) |
| Art and sound | **Lightweight GLBs + Three.js GLTFLoader**, shared materials and small custom meshes, **Web Audio API** | Load the opening kit within D04's 900 KB model budget and stream the pier afterward. After Start shift, synthesize the scanner chirp and radio click, and play licensed or original ambience. |
| Missions and persistence | Pure TypeScript state machines, versioned localStorage save, Web Locks where available for attempt ownership | Mission data is independent of render FPS. Persist phase, settings, checkpoint, pending ticket and ledger together. Distinct experiment record survives mission replay. Detect storage failures and permit unmeasured play. |
| Experiment | **Flagsmith Cloud Free**, managed warehouse, **@flagsmith/flagsmith** browser SDK with Experimentation support (documented minimum 12.4.0) | Assignment, exposure, events and native results. Only the public client environment key ships to browsers. [SDK integration](https://docs.flagsmith.com/experimentation/run-an-experiment) |
| Test, build and host | **Vitest**, **Playwright**, **npm** lockfile, **GitHub + Cloudflare Pages Free** | Test mission logic and browser journeys, build static dist output, publish a free HTTPS pages.dev address. [Vite deployment guide](https://vite.dev/guide/static-deploy.html) |

**Application contract.** The lead owns the composition root, lockfile, event types and anchors. World exports visual nodes + simple collision descriptors + named anchors. Controller exports a player transform and interaction candidate. A validated Use action emits an object ID. Mission reducer accepts actions and returns state plus world effects such as cabDeparted, gateOpened and ferryDeparted. Renderer and HUD consume that state. The experiment listens to practice-feedback display and the first accepted fresh-rush dispatch. It never drives cab routing, ticket logic or a fake success. Pause/restore serializes the mission snapshot. If a required WebGL 2 context is unavailable, display a clear device message and record no exposure.

**Performance targets to test, not measured results.** First playable ≤6 MB compressed on the wire including engine, physics WASM, avatar and opening block; stream pier detail during first mission. Target ≤120 draw calls in S01 on mobile; cap pixel ratio at 1.5 and use instancing for repeated buildings, NPC parts and palms. Target median ≥30 fps on a named mid-range phone and ≥55 fps on a named laptop in a 30-second traversal. Record p95 frame time and stalls as well as median. Benchmark at 390×844 portrait, 844×390 landscape and 1366×768 desktop. Keep a playable low setting with fewer shadows/NPCs, same evidence, landmarks and timing. Run the two variants from the same build and asset bundle.

### Free hosting runbook

1. Use a GitHub repository containing package.json, package-lock.json, the app and licensed assets. Define npm scripts dev, test, build and preview; build should type-check then run Vite. In a clean checkout run **npm ci**, **npm test**, **npm run build**, then **npm run preview**. Verify direct loading, models, audio and the Rapier WASM in the production build. Set Vite's base path to the site root.
2. In **Cloudflare → Workers & Pages → Create application → Pages → Connect to Git**, select the game repository. Choose the **Free** plan, production branch **main**, framework **Vite** (or manual), root **repository root** for this layout, build command **npm run build**, output **dist**. Use an available project name such as last-exit-fm. Cloudflare assigns the actual HTTPS URL. No purchased domain, VM, database or game server is required. [Cloudflare Git deployment](https://developers.cloudflare.com/pages/get-started/git-integration/)
3. In Flagsmith Cloud Free, create the project and two environments, **Production** and **QA**. Enable the managed warehouse in each, send the first event and check connection status. Create the matching experiment and metrics in each. Assign **VITE_FLAGSMITH_ENVIRONMENT_ID** in Cloudflare's production environment to the Production *client* key; assign the QA client key in the preview environment. Redeploy after changing a Vite variable. The one human account owner handles dashboard setup and sign-in. [Flagsmith warehouse setup](https://docs.flagsmith.com/experimentation/connect-a-warehouse)
4. Deploy a preview branch, run both missions there and reconcile known QA events. Then deploy the verified revision to main. Use the single stable production pages.dev URL on all public invitations. On phone and desktop, cold-open the URL, orbit behind Jason, walk to both landmarks, finish both missions and refresh mid-mission. Check for missing GLB, WASM, textures, bad MIME types and accidental production events from preview. Record the actual public URL, commit and Flagsmith result timestamp here when available.
5. **Stay within free allowances.** Pages Free lists 500 builds/month, up to 20,000 files and 25 MiB per asset. Split large GLBs by district or compress them before committing. Flagsmith Free lists 50,000 requests/month, up to 100,000 users in experiments and one team member. Read the flag once on eligible entry, keep per-frame and per-tick traffic local, start simulated testing with 100–200 visits and check usage before repeating. Avoid enabling paid upgrades. A custom domain is optional. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/) · [Flagsmith Free pricing](https://www.flagsmith.com/pricing)
6. **Recovery.** Keep the last working production deployment and its compatible environment settings. Roll back a broken build in Pages. For a tracking defect, stop enrollment, preserve the affected experiment's evidence, fix on preview and launch a new experiment revision if eligibility or event meaning changed. If assignment fails, players can still complete the entire local game.

| Release record | Fill during implementation |
|---|---|
| Production URL and build commit | Pending deployment |
| Source repository | [HansujaB/last-exit-fm](https://github.com/HansujaB/last-exit-fm), private, branch main |
| Local preview | http://127.0.0.1:5174/ on the owner's computer. See qa/RELEASE.md for production-bundle browser checks. |
| QA preview URL / verified build | Pending deployment |
| QA and production experiment dashboard links | Pending account setup |
| Free-tier usage check and timestamp | Pending operator verification |

## D10. A/B test — can players apply what they saw on the street?

**Hypothesis.** A replay showing how arrivals and boardings change a queue helps more beginners clear a new rush on their first dispatch. D06 defines the two scenarios and scoring. The comparison measures immediate application to a new case.

| Item | Frozen experiment contract |
|---|---|
| Flag | **taxi_practice_feedback**, default **control**, keyed variation **street_replay**, 50/50 allocation. This is the sole experiment. |
| A and B | Same six-second practice interval, before/after totals, text, camera, navigation, sound and preloaded assets. A shows the tally. B adds the animated practice replay. Both then receive the identical new rush without replay or hints before committing. |
| Exposure | Use one persistent anonymous identity. Enroll when practice feedback first becomes visible and start the 60-second wall clock. Walking from spawn to the box is outside the window. |
| Primary metric | Occurrence of **first_rush_clear_60s**: identities whose first accepted fresh-rush dispatch, committed within 60,000 ms of exposure, clears both queues after four ticks, divided by all exposed identities in that arm. Score the deterministic outcome at commit so render speed cannot affect it. |
| Diagnostic | **first_rush_committed** records a first accepted dispatch even when unsuccessful or late. This distinguishes hesitation from a wrong routing decision. |
| Decision | Close new enrollment Sunday, November 29 at 4 PM IST. Allow the final window and ingestion to finish. Adopt B if the human cohort shows at least +5 percentage points, native win probability ≥95%, credible interval for lift above zero and no allocation warning. Otherwise retain A and report uncertainty. |

**Setup and QA.** Enable the warehouse, create the keyed flag and occurrence metrics, and start the experiment in QA and Production. Evaluate using the SDK experiment call at actual practice display, or manually record exposure at display if prefetched. Use one path only. Send the primary event once on the qualifying first fresh-rush commit. Persist exposure time, experiment revision, identity, first commit and outcome across tabs, reload and replay. Test abandonment, failure then successful retry, multi-tab claims, 59,999/60,000/60,001 ms commits and animations that finish after the deadline. On SDK or storage failure allow unmeasured play. Check expected exposures and conversions in the actual dashboard. [Experiment setup](https://docs.flagsmith.com/experimentation/set-up-with-a-coding-agent) · [SDK events](https://docs.flagsmith.com/experimentation/run-an-experiment)

**Traffic.** Share one neutral invitation and the same public URL. On QA use fresh browser sessions and a fixed-seed mix of timely correct choices, wrong choices, late commits and abandonment, with the same policy in both arms. Let real game actions emit the events. Report scripted and human results separately. Simulated visits verify the pipeline; their outcomes depend on the scripted choices. [Hackathon FAQ](https://www.wemakedevs.org/hackathons/flagsmith)

**Report template.** Complete separately for human and synthetic cohorts. Capture experiment dates, QA seed/build, per-arm exposures and unique conversions, conversion rate, B minus A in percentage points, dashboard lift, win probability, credible interval, excluded identities, any sample-ratio warning and result freshness. If Flagsmith says **Collecting data**, preserve those words. A ratio warning blocks a rollout decision. The official dashboard can show collecting data with fewer than 50 identities or five occurrence conversions per arm. [Interpreting results](https://docs.flagsmith.com/experimentation/analyse-an-experiment)

| Cohort | A enrolled / converted | B enrolled / converted | A rate / B rate | Δ pp / interval / win probability | Decision |
|---|---|---|---|---|---|
| Production humans | Pending | Pending | Pending | Pending | Pending |
| QA synthetic | Pending | Pending | Pending | Pending | Pipeline verification |

## D11. Agent roster and dispatch instructions

**Exactly eight roles: one lead plus seven spawned Codex subagents. At most four active at once: the lead and three workers.** Seven is the total across the build, not the number running simultaneously. The lead integrates, reviews and releases throughout. The human owns the account logins and creative sign-off. These are implementation instructions for the build session.

| ID / task name | Exact model | Reasoning | Owned work / files | Handoff that releases its slot |
|---|---|---|---|---|
| L / lead | gpt-6.2-astra preferred when starting the build; an existing lead keeps its session model | High | This plan, package files, shared types, entry point, integration, Cloudflare and release | Working URL, verified builds and experiment evidence |
| 1 / world_art | gpt-6.1-terra | High | D02–04, src/world/, public/art/, asset license records, shot captures | Walkable greybox first, then finished district and S01–04 captures |
| 2 / player_controls | gpt-6.2-sol | High | D05, src/player/, src/camera/, movement tests | Camera-relative locomotion, keyboard and multi-touch, camera collision in greybox |
| 3 / mission_rules | gpt-6.2-astra | High | D06–07 rule engines, src/sim/, fixtures and unit tests | Both deterministic puzzles, restore behavior and passing arithmetic/ledger cases |
| 4 / mission_direction | gpt-6.2-sol | High | D01, D06–08 story, src/story/, audio cues, checkpoint and world-effect sequencing | Playable two-mission arc using approved rules and shared anchors |
| 5 / game_ui | gpt-6.1-terra | High | D05, D08, D10 visuals, src/ui/, responsive layouts, UI screenshots | Equipment, captions, debrief, settings and both practice-feedback views |
| 6 / experimentation | gpt-6.2-astra | High | D10, src/experiment/, deterministic event tests, dashboard configuration and reconciliation procedure | Assigned variants, correct boundary events, verified QA exposure and conversion when account available |
| 7 / qa_release | gpt-6.2-sol | High | D12, tests/e2e/, synthetic traffic runner, perf evidence and release verification | Reproducible browser results, physical-device checks with human help, bug list and retest status |

Terra owns visual judgment and screen composition. Sol owns interaction engineering and browser test implementation. Astra owns the simulation and experiment semantics where one mistaken transition corrupts either the lesson or the result. Lead authorizes changes to shared contracts. An agent requesting a new dependency sends the package and reason to the lead before any lockfile edit.

### Dispatch order and interfaces

1. **Lead before spawn:** scaffold a Vite/TypeScript app, define anchor IDs (spawn, splitBox, standA, standB, scanner, gangway), input actions, mission state and effect types, save version and an injectable experiment clock. Check in tiny fixtures for an idle player, a backed-up stand and a missing acknowledgment. Begin warehouse connection immediately. Provide file ownership and read-only shared interfaces with each brief.
2. **Wave 1:** spawn agents **1, 2 and 3** in parallel. Controller can use primitive colliders; rules need no graphics. World delivers greybox early so the lead can combine it with the controller. At the end, walk from spawn to pier and run each puzzle from fixtures.
3. **Wave 2:** as slots free, spawn **4, 5 and 6**. Story consumes tested reducers, UI consumes fixture states, experimentation consumes the practice-display and first fresh-rush commit transitions. UI renders the feedback selected by agent 6. Lead owns the code that connects all three. Milestone: an anonymous visitor plays both missions and a qualifying QA dispatch appears in Flagsmith.
4. **Wave 3:** spawn **7** once there is an integrated preview. Use up to two free slots to resume existing owners for defects. Keep the roster at seven distinct workers. QA runs a cold-device journey and compares the four approved shots. Leads and owners can test features while QA works; QA records independent results.
5. **Every handoff:** list changed paths, exact run command, observed result, screenshot or event evidence, and one unresolved decision if any. Shared filesystem means workers edit only owned paths. Lead resolves cross-module issues, then QA repeats the original failing actions.

**How to spawn in Codex.** Use the built-in spawn_agent tool. Set task_name, model, reasoning_effort and fork_turns="none" when selecting a model explicitly. Include the absolute repository and plan paths, relevant D-sections, owned files, fixture IDs, required tests and the handoff format in the message. Give every worker a self-contained brief. If the build environment offers a different model catalog, record the actual replacement in this file before assigning the task.

**Ready-to-send worker briefs.** Prepend: “Read the plan at [absolute plan path]. Work in [absolute repo path]. Other workers share this repository. Own only the paths assigned in D11. Send contract changes to the lead.”

| Worker | Prompt |
|---|---|
| 1 | “Build D02–04 in real 3D. Start with the gameplay-height greybox and named anchors. Deliver the small GLB kit with actual per-file bytes and licenses, the four reference-linked shots, phone captures and draw-call counts. Verify that the player gains control before the pier detail downloads.” |
| 2 | “Implement D05 against primitive collision fixtures first. Test movement after a camera turn, stair/ramp ascent, wall camera avoidance, simultaneous touch movement/look and returning from an equipment panel. Hand off controller/camera APIs and a short recording.” |
| 3 | “Implement the pure D06 and D07 reducers. Test all five taxi splits, duplicate and missing delivery, stable receipts, retry after restore and deterministic replay. Return fixtures with the expected world effects so the story worker can integrate immediately.” |
| 4 | “Build the continuous Jason/Cal/Lucia story. Wire world interactions, two independent checkpoints, passenger/cab/gate/ferry effects and contextual hints to the approved reducers. Deliver one failed-then-successful run of each mission, reload included.” |
| 5 | “Deliver the D08 HUD, equipment panels, radio captions, responsive controls and receipts. Implement D10 practice tally and replay with the same six-second duration. Test portrait, landscape, keyboard and reduced motion. Return matched screenshots from the same player pose.” |
| 6 | “Implement D10 using real Flagsmith evaluation and occurrence events. Test exposure timing, abandoned visits, reload, duplicate commits and the 60-second boundary. Document dashboard settings and provide evidence of QA ingestion or identify the exact account dependency.” |
| 7 | “Test the deployed preview and the free-host setup in D09/D12. Play the story with real inputs, exercise both failure modes and both experiment arms, run separate synthetic traffic, and reconcile counts. Report exact device, URL, revision, expected/observed outcomes and remaining gaps.” |

**Copy-ready lead prompt**

> Build Last Exit FM from this plan. Treat D01–D12 as the source of truth. Use exactly seven Codex subagents across the three waves in D11, at most three workers alongside you. Pass the specified model, file ownership and a self-contained brief to each. Show the walking 3D greybox and both working puzzle reducers first. Integrate two complete missions, verify the experiment on preview, deploy the static game on the free hosting path, and report the playable URL and verified evidence separately from pending account steps.

## D12. Milestones, release evidence and change control

The published hackathon window is **Thu Nov 26, 8 AM IST to Sun Nov 29, 8 PM IST**. Reserve the final hour for submission issues. [Dates and judging criteria](https://www.wemakedevs.org/hackathons/flagsmith)

| Deadline, IST | Build milestone | Evidence / pass condition |
|---|---|---|
| Thu Nov 26, noon | Free preview, walkable district and both puzzle reducers | Orbit the avatar and walk booth to pier. Warehouse setup underway. |
| Thu, 6 PM | Integrated story | Finish both missions in greybox. Exercise both practice variants and verify a known qualifying QA dispatch. |
| Thu, 10 PM | Target complete playable build | Finish on touch and keyboard; check the GTA-inspired street, lighting, radio and moving traffic. Release if production checks pass. |
| Fri Nov 27, 8–10 AM | Morning release fallback | Fix release blockers, verify public URL and production tracking, and begin recruiting players. Freeze the measured opening. |
| Fri after release through Sat | Traffic, observation and demo | Test real beginners, verify event health, run separate synthetic cohort, capture gameplay. |
| Sun, 4–7 PM | Close enrollment and submit | Let outcomes settle, capture native results, report rates and uncertainty, submit before 8 PM. |

**Release gate.** A visitor using only WASD, mouse and E can finish both missions. A touch visitor can move, rotate, jump and use both machines. Both learnable failures can be produced and recovered in the shipped build. Reload preserves receipts and mission progression. Ferry departs on success. There is no chat, multiplayer or account screen. QA has compared both practice-feedback treatments and verified live event attribution. If a physical device or account check is unavailable, identify it by name in the release record; emulation and local logs are different evidence.

**Cut order if time slips:** extra background car colors → decorative pedestrians → voiced radio (retain captions) → water shader → cinematic transitions. Use colored primitive hero meshes when necessary. Preserve real 3D traversal, both distinct mission mechanics, the story ending, mobile controls and the Flagsmith test.

**75-second demo.** 0–10 s: orbit Jason so the booth and harbor are clearly three-dimensional. 10–27 s: walk to the switch, show a queue that stalls at 5/7 and clears at 4/8. 27–45 s: follow Lucia to the pier; lose a confirmation, retry with the same wristband and show the gate admitting one passenger. 45–55 s: ferry departs; compare A and B from the identical practice-camera pose. 55–75 s: open the actual Flagsmith result, name the cohort, exposure counts, conversion rates, uncertainty and rollout decision.

| Decision log | Approved direction | Reopen only if |
|---|---|---|
| Initial revision, Nov 26 | True 3D, on-foot third-person controls, two missions in one district, no player chat or multiplayer | User changes the product direction |
| Initial revision, Nov 26 | Three.js + Rapier, static Pages Free deployment, Flagsmith Cloud Free | Compatibility testing or a documented free-tier dependency invalidates the choice |
| Initial revision, Nov 26 | One early taxi-feedback experiment; human and simulated results reported separately | Prelaunch playtest reveals an inaccessible variant or instrumentation defect |
| Future change entry | Record owner, date, D-section, reason, downstream tests and build revision here | Lead reviews before shared implementation changes |
| Nov 26, project owner · D09–12 | Finish and verify the main game first. Defer Flagsmith, its worker, dashboard checks and experiment release gates to a later work session. Practice runs locally during this milestone. | Project owner resumes experiment work after the main game is done. |
| Nov 26, project owner · D01–05 and D08 | Use Vice City and Leonida, Jason Duval, Lucia Caminos and Cal Hampton. Use both supplied references for the miniature cast, city and vehicle revisions. Replace the six brown blocks and rebuild the taxi body and wheels. | Review front, orbit and curb views in the live build. |
| Nov 26, project owner · D04 | Use the latest chibi reference for Lucia’s individual face, swept hair, hoops, outfit and hand-on-hip pose. Remove the coincident placeholder building planes behind Stand A. | Inspect the title portrait and the six avenue façades from a still and moving camera. |
