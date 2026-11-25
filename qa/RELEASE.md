# Last Exit FM local release verification

The browser journey uses Chrome input for movement, camera control, equipment and menus. The game starts at the radio booth with an empty browser profile. The restore check reloads that same profile between sending a request and resending it.

## Production preview checks

All three Playwright checks passed in one run on November 26, 2026, against an immutable local production preview. Source revision `b77dae3` produced `index-DsV6CXKp.js` and `index-D-q1wyQp.css`. Both gameplay tests ran in Chrome 157.0.8103.80.

Vitest passed all 31 unit tests.

| Check | Observed |
| --- | --- |
| Desktop traversal | Right-drag reoriented the camera. WASD reached both machines from the booth. E at spawn opened no equipment. E near each machine opened its panel. |
| Taxi dispatch | 5/7 left four people waiting at A. Rewind and 4/8 cleared both queues. The receipt retained the first 5/7 split and the clearing 4/8 split. |
| Scanner duplication | Fresh transmission numbers created two filed receipts for one wristband. A stable boarding number with receipt filing off still opened the gate twice. Reset cleared the test ledger. |
| Scanner restore | The first admission and PIER-001 survived a reload with the acknowledgment still missing. Resending returned PIER-001 without opening the gate. The second band's first request left no ledger entry. Its resend filed PIER-002 and confirmed the second passenger. |
| Departure and replay | The passenger carrying the instruments walked aboard and the ferry moved from the dock after two admissions and confirmations. The sign-off stayed above the collapsed receipt tray. Reload retained the final receipts. Dispatch replay and a 3/9 solution preserved scanner results. Scanner replay reopened with zero test admissions. |
| Settings | Escape closed equipment and restored canvas focus. Escape again paused the game. Sound and reduced-motion settings survived a reload. |
| Keyboard focus | The test bench focused its heading on entry. Tab reached Watch, Back, both numbering choices, the receipt checkbox and Run crossing in order. |
| Touch emulation | A finger swipe revealed the full title guide at 844×390. At 390×844, simultaneous thumbstick movement and right-side look, pointer cancellation, Jump, both Use prompts and a 4/8 dispatch via touch slider passed. The scanner completed after returning to 844×390, including scrolling the sheet to reach Resend. |
| Browser and asset handling | The full desktop run loaded all three requested GLBs without HTTP or JavaScript errors. With WebGL disabled, the game explained the requirement and offered no Start action. |

Retests confirmed the browser icon loaded, the new avenue walls rendered without flicker, receipt text began inside the scrolling tray and the complete short-screen guide could be reached with touch.

Selected captures include the district, both missions and the two mobile layouts. [Title](screenshots/01-desktop-title.png) · [Avenue and cab](screenshots/14-avenue-and-cab.png) · [Taxi backlog](screenshots/03-taxi-stalled.png) · [Duplicate admission](screenshots/05-scanner-duplicate.png) · [Restored receipt](screenshots/06-scanner-restored.png) · [Departure](screenshots/09-ferry-departure.png) · [Portrait taxi sheet](screenshots/11-phone-taxi-sheet.png) · [Landscape guide](screenshots/13-phone-landscape-controls.png)

## Performance

The profiles ran on a Lenovo 83EQ with a Core i5-12450H and Intel UHD Graphics, using Chrome 157.0.8103.80 and ANGLE Direct3D 11. Each row covers 30 seconds of traversal. A stall is a frame interval over 50 ms. Draw calls include all WebGL passes.

| Bundle | Viewport | Median FPS | p95 frame time | Stalls | Median / peak draw calls | First-playable encoded bytes |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `index-DsV6CXKp.js` | 1366×768 desktop | 59.9 | 33.5 ms | 45 | 221 / 229 | 1,198,489 |
| Earlier `index-CSvCgcO-.js` | 390×844 touch emulation | 59.9 | 16.9 ms | 1 | 144 / 175 | 1,071,728 |
| Earlier `index-CSvCgcO-.js` | 844×390 touch emulation | 59.9 | 16.8 ms | 0 | 369 / 405 | 1,071,728 |

The frozen build met the first-playable transfer and median laptop FPS targets. The earlier bundle exceeded the 120-draw-call mobile target in both emulated orientations. The current mobile draw-call budget, physical phone performance and hardware touch behavior remain unverified. Public hosting and experiment verification are outside this local milestone.

## Reproduce

Run from the repository root with Node and Google Chrome installed.

```powershell
npm test
npm run build
$env:QA_CAPTURE_DIR='qa/screenshots'
npm run test:e2e
```

Run `npm run preview -- --host 127.0.0.1` in another terminal and use `node qa/profile.mjs http://127.0.0.1:4173/` to repeat the profile. Add `1366x768`, `390x844` or `844x390` as the next argument to measure one viewport. Set `QA_BASE_URL` before the browser suite to use an existing preview. Set `QA_SOFTWARE_WEBGL=1` to launch Chrome with SwiftShader on hosts where hardware WebGL is unavailable.
