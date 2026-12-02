# Credits

The drone farm is an original 3D scene in `src/components/ps/farm/FarmScene.tsx`. Crops are camera-facing quads with crisp pixel-art textures painted by `scripts/paint-farm.py` (64–176px, `NearestFilter`, no mipmaps, no outline pass, no low-resolution screen pass). The drone, grass slab, soil, and pebbles are geometry in that file. Nothing is taken from The Farmer Was Replaced.

The CC0 packs below remain in the repository from the earlier smooth farm. The current scene does not load them.

| File | Source | Licence |
| --- | --- | --- |
| `public/models/q/Wheat_*.glb`, `Grass_*.glb`, `Carrot_*.glb`, `Pumpkin_*.glb`, `Cactus_*.glb`, `Bush*.glb`, `Flower_*.glb` | Quaternius, Ultimate Crops Pack. Mirror of the CC0 pack: https://github.com/trebeljahr/quaternius-showcase/tree/main/public/glb/crops_pack — upstream https://quaternius.com/packs/ultimatecrops.html | CC0 1.0 |
| `public/models/q/CommonTree_*.glb`, `Bush_*.glb`, `Rock_1.glb`, `Flowers.glb`, `Grass_Short.glb` | Quaternius, Ultimate Nature Pack. https://github.com/trebeljahr/quaternius-showcase/tree/main/public/glb/nature_pack — https://quaternius.com/packs/ultimatenature.html | CC0 1.0 |
| `public/models/q/Chest_Closed.glb` | Quaternius, Ultimate RPG Pack. https://github.com/trebeljahr/quaternius-showcase/tree/main/public/glb/rpg_items_pack — https://quaternius.com/packs/ultimaterpg.html | CC0 1.0 |
| `public/models/q/Velociraptor.glb` | Quaternius, Animated Dinosaur Pack. https://github.com/trebeljahr/quaternius-showcase/tree/main/public/glb/dinosaurs_pack — https://quaternius.com/packs/animateddinosaurs.html | CC0 1.0 |
| `public/models/kenney/*.glb` except the food names below | Kenney, Nature Kit 2.1. https://kenney.nl/assets/nature-kit | CC0 1.0 |
| `public/models/kenney/apple.glb`, `carrot.glb`, `pumpkin.glb`, `pumpkin-basic.glb` | Kenney, Food Kit 2.0. https://kenney.nl/assets/food-kit | CC0 1.0 |
| `public/models/drone/quadcopter.glb` | Camera quadcopter, original design, recolored brass in the scene. https://cdn.3dassets.dev/assets/20029/v1/model.glb — https://3dassets.dev/assets/air-land-sea-vehicles-camera-quadcopter-3e730973 | CC0 1.0 |
| `public/textures/dirt.jpg` | Poly Haven, `brown_mud_leaves_01` diffuse 1K. https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/brown_mud_leaves_01/brown_mud_leaves_01_diff_1k.jpg | CC0 1.0 |
| `public/textures/grass.jpg` | Poly Haven, `aerial_grass_rock` diffuse 1K. https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/aerial_grass_rock/aerial_grass_rock_diff_1k.jpg | CC0 1.0 |

The straw-hat accent on the drone is a small cylinder pair tinted to the same brass, so the airframe still reads as the downloaded quadcopter. Models are the original glTF binaries. They are already small; meshopt/Draco was not re-encoded because the Quaternius and Kenney files load directly in three.js.
