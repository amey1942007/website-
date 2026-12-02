# Farmer parity

Mechanics checked against the 1.0 builtin list and the published unlock-cost ladders (wiki Unlocks Data, as summarised in the October 2025 progression notes). This is an original simulation for the recruitment sheet, not the game’s code or art.

| Mechanic | Status | Note |
| --- | --- | --- |
| 400 ticks/second, 200 ticks for a successful action, 1 tick on failure | Cloned | Getters cost no extra simulation time beyond the call. |
| `move` wraps the field | Cloned | Maze walls do not wrap. |
| `harvest`, `can_harvest`, `plant`, `till` toggles soil | Cloned | Till requires the carrot unlock, as in the tree. |
| Grass regrows on grassland and pays Hay | Cloned | Yield rises with the Grass unlock level. |
| Bush and Tree, tree time doubles per orthogonal neighbour, tree pays more wood | Cloned | Base times 4s and 7s. |
| Carrot on soil, costs 1 wood and 1 hay | Adapted | The docs say wood and hay. The exact seed price per upgrade level is not a single published table, so the plant cost stays 1 and 1. |
| Pumpkin merge, 1 in 5 dies, `n³` payout, `6n²` for a full square of side 6 or more | Cloned | Dead pumpkins can be replaced by planting again. |
| Sunflower petals 7–15, `measure`, 8× power if it is the largest and at least 10 are planted | Cloned | 8× is the progression-guide figure. |
| Cactus sizes 0–9, `swap`, sorted neighbours, payout `n²` | Cloned | |
| Maze from weird substance on a bush, `can_move`, `measure` returns the treasure, harvest pays `side²` gold | Cloned | Reused mazes and the 300-move cap are omitted. |
| Water 0–1, +0.25 per use, up to 5× growth | Cloned | Decay is a steady leak, not the game’s exact curve. |
| Fertilizer skips 2 seconds and yields weird substance | Adapted | One substance per use. The timed fertilizer stock is not simulated. |
| `do_a_flip` and `print` cost 1 second; `quick_print` is free | Cloned | |
| `get_time`, `get_tick_count`, `get_water`, `num_items`, `get_cost`, `unlock`, `num_unlocked` | Cloned | Costs use the published ladders. |
| `clear`, `change_hat`, dinosaur hat tail and apple | Adapted | The hat drags a tail and eats an apple. The full snake scoring run is shorter than the game’s. |
| Unlock names and first-to-last costs for Expand, Plant, Loops, Senses, Operators, Speed, Grass, Carrots, Trees, Watering, Fertilizer, Variables, Functions, Sunflowers, Lists, Pumpkins, Cactus, Mazes, Dinosaurs, Megafarm, Polyculture | Cloned | |
| Code locks: `while`, `for`, `if`, `def`, lists | Cloned | Granted per graded sheet so the five targets can be written. |
| `spawn_drone`, `wait_for`, `leaderboard_run`, `simulate` | Omitted | They need the game’s multi-drone scheduler and leaderboard server. The browser runs one program. |
| Polyculture companions | Omitted | The yield rule is documented; companion planting is not in the five graded sheets. |
| `trade` / `buy` | Omitted | Not in the 1.0 builtin list that was checked. |

Graded sheets: 1 hay on 3×3, 2 carrots and trees, 3 a merged pumpkin worth at least 27, 4 a sorted cactus harvest worth at least 9, 5 a maze treasure worth 25 gold. Progress still saves through `recruit_save_progress`.

## 3D view

`src/components/ps/FarmWorld.tsx` draws the live frame with react-three-fiber. Tiles are instanced boxes. Crops, hedges, treasure, the dinosaur tail, and the apple are procedural meshes. The drone bobs, spins its rotors, and rolls on `do_a_flip`. Orbit controls zoom and pan. Narrow screens cap pixel ratio and turn antialiasing off. Inventory icons stay the original 2D marks. Credits: `docs/CREDITS.md`.

## Original asset list

Drawn for this site. Not taken from the game. Sheet: `docs/previews/asset-sheet-farm.png`. The farm view itself is the 3D scene, not that sheet.

| Asset | States |
| --- | --- |
| Drone | idle, moving, flip |
| Ground | grassland, soil |
| Grass | three growth stages |
| Bush | three growth stages |
| Tree | three growth stages |
| Carrot | sprout, young, mature |
| Pumpkin | sprout, young, mature, giant, dead |
| Sunflower | 7 petals, 15 petals |
| Cactus | small, medium, large |
| Maze | hedge block, treasure |
| Dinosaur | tail segment, apple |
| Items | hay, wood, carrot, pumpkin, cactus, gold, bone, water, fertilizer, weird substance, power |

Screens to match: farm with code, grid, inventory, and speed (`docs/previews/farm-game-screen.png`); research tree (`docs/previews/research-tree-screen.png`).
