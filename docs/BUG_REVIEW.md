# Bug review

Checked on 2 Dec 2026 against the local preview of this branch and the live site. Signed in with a non-admin demo account, using a mixed-case form of its entry number. That account's password was not changed, and its farm script was not run, so its saved progress was left as it was. Admin was opened separately with the seeded admin account.

| Bug | Repro | Severity | Fixed |
| --- | --- | --- | --- |
| Every planet flight used the Earth painting | On the live site, click Mars. The overlay is `03-fly-in-earth.webp`. Same for Neptune, including the way back, because the home page was restored with the flight still set and the image URL was hardcoded. | High | Yes |
| Back did not play a reverse zoom, and the Earth overlay could stick | From a planet, press Back or the browser Back button. The system map returned with the Earth zoom still on top, then jumped. The planet did not shrink into its slot. | High | Yes |
| A second click during a flight could navigate again | Click Mars, then immediately Neptune. The old timer was not locked. | Medium | Yes |
| Route changes flashed an empty frame | `sheet-enter` animated opacity from 0, so the new page blinked in under the flight. | Medium | Yes |
| Returning home reset scroll and hid the planet you came from | On a phone, Neptune sits below the fold. A normal navigation scrolled home back to the top, so the exit could not land in the slot. | Medium | Yes |
| Deep link must not play a flight with no origin | Open `/planet/earth` directly. | Medium | Yes, verified: the Earth surface shows and no sprite is left up |
| Reloading a page sat on "Checking session…" until the token check returned | Hard-load any signed-in route. The shell waited on `recruit_me` before painting. | Low | Yes. The stored session paints immediately, then the token is checked. A rejected token still signs you out. |
| A dead session signed you out with no explanation | Expire or reject the token and open the site. | Low | Yes. The login screen says the session ended. |
| Code-window buttons also dragged the window | Press Run, Step, minimise, or close. The title bar's pointer handler moved the window. | Low | Yes |
| The farm had no keyboard run/stop | Focus the farm and press Ctrl or Cmd Enter, or Escape while a run is playing. | Low | Yes |
| The pixel farm's first render target crashed the canvas | Open the drone farm. The console reported `Cannot set properties of undefined (setting 'renderTarget')` and the view stayed black. | High | Yes |
| `usePathname` on the flight watcher warned outside Suspense | Open any problem page and read the console. | Low | Yes |
| Hidden kinematics answers shipped in the browser | Submit imported `hiddenCases()`, expected coordinates included. | High | Yes. The client receives inputs only. `/api/grade/kinematics` scores them and returns counts. |
| Any token-check failure signed the user out | A network error from `recruit_me` cleared the stored session and showed "That session ended." | Medium | Yes. Only an explicit not-signed-in response does that. |
| Sign-out could be undone by a token check still in flight | Hard-load a signed-in page and sign out before `recruit_me` returns. The response wrote the old token back into storage. | Medium | Yes. Sign-out bumps a generation the startup request must still match, and it will not write a token that storage no longer holds. |
| The voxel farm was hard to read | Wheat was thick orange slabs, the island base was black with red squares, the sky had diagonal colour bands, and the drone read as a dark blob. | High | Yes. Thin stalks with grain heads, furrowed dirt with grass and stone strata, a flat blue-grey sky, and a brass drone with rotor discs. |

## Checked and not a bug

Login is already case-insensitive. `recruit_login` compares `lower(entry_number)`, and a mixed-case entry signed in as the stored entry both locally and on the live site. The form now trims the entry number before it is sent. Whitespace-only differences were already trimmed in SQL.

The seeded admin account lists that demo user with progress cells unchanged.

These routes rendered: forward kinematics, the drone farm, basketball launcher, mechanism CAD, the power board, and filter blocks. The farm menu, the hay field, and the unlocks board rendered in the new voxel style. The hay script was not executed on the demo account.

## Flights after the fix

Enter grows that planet's own sprite from its slot until it covers the view, then fades onto that planet's surface. Back, and the browser Back button, hold the same sprite and shrink it into the slot. A second click during a flight is ignored. A direct planet URL does not invent a flight.

Clips, before on the left of the pair:

- `docs/previews/flight/before-mars-enter.mp4` and `after-mars-enter.mp4`
- `docs/previews/flight/before-mars-exit.mp4` and `after-mars-exit.mp4`
- `docs/previews/flight/after-mobile-enter.mp4` and `after-mobile-exit.mp4` (390px, Neptune)

Earth, Mars, and Neptune were recorded both ways. Each sprite is `/space/planet-<id>.webp`, and the surface title matches that planet. The clips are `docs/previews/flight/earth-enter.mp4`, `earth-exit.mp4`, `mars-enter.mp4`, `mars-exit.mp4`, `neptune-enter.mp4`, and `neptune-exit.mp4`.

## Grading

Forward kinematics Run shows 4 visible cases (inputs and expected tip). Submit runs 24 hidden cases in Pyodide and posts only the coordinates. The route compares them to expected values that are not imported by any client component. Stored `tests_passed` / `tests_total` are the hidden counts. Tolerance is `1e-6`. Hidden coverage includes a 1-link arm, zero angles, a negative angle, angles past 360°, a zero-length link, and a 1000-length link. A non-numeric return fails that case.

Each farm level keeps its on-screen goal and, on Submit, runs 3 hidden worlds (different seeds, and where it still meets the goal a different size or start tile) with a tick limit. The panel shows `X/3 hidden checks passed`.

| Level | Visible | Hidden |
| --- | --- | --- |
| Forward kinematics | 4 | 24 |
| 1 Hay | 1 goal | 3 |
| 2 Wood and carrots | 1 goal | 3 |
| 3 Giant pumpkin | 1 goal | 3 |
| 4 Sorted cactus | 1 goal | 3 |
| 5 Maze treasure | 1 goal | 3 |

`npm test` runs a reference solution and a known-wrong solution for every farm level and for the hidden kinematics set. Reference solutions pass every hidden check. Moving north once passes none. A constant `(0, 0)` tip fails the hidden arm cases. GitHub Actions runs `npm test`, `npm run lint`, and `npm run build`.
