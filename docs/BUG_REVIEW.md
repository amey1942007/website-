# Bug review

Checked on 2 Dec 2026 against the local preview of this branch and the live site `https://robotics-recruitment-2026.vercel.app`. Signed in with Amey's demo account using the mixed-case entry `2025Mt11690`. His password was not changed, and the farm was not run on his account, so his saved progress was left as it was. Admin was opened separately as `admin`.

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

## Checked and not a bug

Login is already case-insensitive. `recruit_login` compares `lower(entry_number)`, and the mixed-case entry signed in as `2025MT11690` both locally and on the live site. The form now trims the entry number before it is sent. Whitespace-only differences were already trimmed in SQL.

Admin (`admin` / `imgrot`) lists Amey, entry `2025MT11690`, hostel Udaigiri, with his progress cells unchanged.

These routes rendered: forward kinematics, the drone farm, basketball launcher, mechanism CAD, the power board, and filter blocks. The farm menu, the hay field, and the unlocks board (Pumpkins is on the tree) rendered in the new voxel style. The hay script was not executed on Amey's account.

## Flights after the fix

Enter grows that planet's own sprite from its slot until it covers the view, then fades onto that planet's surface. Back, and the browser Back button, hold the same sprite and shrink it into the slot. A second click during a flight is ignored. A direct planet URL does not invent a flight.

Clips, before on the left of the pair:

- `docs/previews/flight/before-mars-enter.mp4` and `after-mars-enter.mp4`
- `docs/previews/flight/before-mars-exit.mp4` and `after-mars-exit.mp4`
- `docs/previews/flight/after-mobile-enter.mp4` and `after-mobile-exit.mp4` (390px, Neptune)

Earth and Neptune were exercised the same way: each sprite source was `/space/planet-<id>.webp`, and each surface title matched the planet.
