export const planets = {
  earth: {
    id: "earth",
    name: "Simulation and Coding",
    surface: "/space/04-earth-surface.webp",
    title: "Fields, code, and motion.",
    caption: "Fields, code, and motion.",
    easy: "coding-kinematics",
    hard: "coding-drone-farm",
    easyName: "Forward kinematics",
    hardName: "Drone farm",
    colors: ["#2f6b3a", "#3d8f4e", "#1d4e8f", "#d7e7c8", "#245c30"],
  },
  mars: {
    id: "mars",
    name: "Mechanical and Design",
    surface: "/space/05-mars-surface.webp",
    title: "Launchers and mechanisms.",
    caption: "Launchers and mechanisms.",
    easy: "mech-basketball",
    hard: "mech-cad",
    easyName: "Disc launcher",
    hardName: "CAD mechanism",
    colors: ["#a84a2a", "#d46a3a", "#6b2e1c", "#e7c2a2", "#8a3a22"],
  },
  neptune: {
    id: "neptune",
    name: "Electrical and Electronics",
    surface: "/space/06-neptune-surface.webp",
    title: "Power and filters.",
    caption: "Power and filters.",
    easy: "elec-power-board",
    hard: "elec-filter",
    easyName: "Power distribution",
    hardName: "Filter blocks",
    colors: ["#1d4e8f", "#3aa0d8", "#0e2a55", "#d5e7f2", "#24608a"],
  },
} as const;

export type PlanetId = keyof typeof planets;

export function planetById(id: string): PlanetId | null {
  return id in planets ? (id as PlanetId) : null;
}
