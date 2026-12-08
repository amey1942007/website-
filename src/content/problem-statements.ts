/**
 * All student-facing problem text lives in this file.
 * Swap the placeholder strings when the final problem statements arrive.
 * Theme colours live in src/lib/themes.ts.
 * Drone-farm levels and win conditions live in src/lib/drone/levels.mjs.
 * Filter pass thresholds live in src/lib/filter/levels.mjs.
 */

export type VerticalId = "coding" | "mechanical" | "electronics";
export type Difficulty = "easy" | "hard";

export const club = {
  name: "IIT Delhi Robotics Club",
  batch: "2026",
  portal: "Recruitment",
};

export const videoSlots: Record<VerticalId, string> = {
  coding: "",
  mechanical: "",
  electronics: "",
};

export const verticals: Record<
  VerticalId,
  { id: VerticalId; name: string; motif: string; blurb: string }
> = {
  coding: {
    id: "coding",
    name: "Simulation and Coding",
    motif: "Blueprint sim",
    blurb: "Two programming problems.",
  },
  mechanical: {
    id: "mechanical",
    name: "Mechanical and Design",
    motif: "CAD exploded view",
    blurb: "Two design submissions.",
  },
  electronics: {
    id: "electronics",
    name: "Electrical and Electronics",
    motif: "Living PCB",
    blurb: "Two electronics problems.",
  },
};

const kinematicsStub = `def forward_kinematics(lengths: list[float], angles: list[float]) -> tuple[float, float]:
    """Tip position of a planar arm.

    lengths[i] is the length of link i.
    angles[i] is the angle of link i in DEGREES from the +x axis.
    Angles are absolute, not relative to the previous link.
    The base is at the origin. Return (x, y).
    """
    x = 0.0
    y = 0.0
    return (x, y)
`;

export const droneExample = `while num_items(Items.Grass) < 5:
    if can_harvest():
        harvest()
    elif not move(North):
        move(East)
`;

export const droneTutorial = [
  {
    title: "The field",
    body: "You write Python. The drone starts at the south-west corner. North increases the row, East increases the column.",
  },
  {
    title: "Move",
    body: "Call move(North), move(East), move(South) or move(West). A move that would leave the map returns False and still spends one action.",
  },
  {
    title: "Look and harvest",
    body: "can_harvest() is true when the crop under the drone is ready. harvest() collects it. get_pos_x(), get_pos_y() and get_world_size() tell you where you are.",
  },
  {
    title: "Run an example",
    body: "This loop harvests grass on level 1. Put it in the editor, press Run, and watch the drone.",
  },
];

export const problems = {
  "coding-kinematics": {
    slug: "coding-kinematics",
    vertical: "coding" as const,
    difficulty: "easy" as const,
    title: "Forward kinematics",
    lead: "Write one Python function. Angles are absolute, in degrees.",
    body: "lengths[i] is link i. angles[i] is that link’s angle from the horizontal +x axis, not from the previous link. Base at the origin. Return the tip as (x, y).",
    stub: kinematicsStub,
  },
  "coding-drone-farm": {
    slug: "coding-drone-farm",
    vertical: "coding" as const,
    difficulty: "hard" as const,
    title: "Drone farm",
    lead: "Program the drone in Python. Ten levels.",
    body: "Each level gives the drone a few methods, like Drone.move(right), Drone.harvest() and Drone.flip(), and a goal for the field. Write plain Python with loops, conditions, functions and lists to reach it. Submit runs the same code on hidden fields.",
    levels: [
      { id: 1, title: "First cut", brief: "Harvest 3 hay." },
      { id: 2, title: "Long row", brief: "Harvest 8 hay in at most 4 lines." },
      { id: 3, title: "Ripe only", brief: "Harvest 15 hay without cutting unripe grass." },
      { id: 4, title: "Break ground", brief: "Get a carrot on every tile." },
      { id: 5, title: "Checkerboard", brief: "Trees on even tiles, bushes on odd ones." },
      { id: 6, title: "Tend", brief: "Harvest 3 carrots per tile with a tend() function." },
      { id: 7, title: "Sunflowers", brief: "Harvest the sunflowers, biggest first." },
      { id: 8, title: "Giant pumpkin", brief: "Grow one pumpkin over the whole field." },
      { id: 9, title: "Cactus sort", brief: "Sort the cactus row, then harvest." },
      { id: 10, title: "Maze", brief: "Find the treasure in the maze." },
    ],
  },
  "mech-basketball": {
    slug: "mech-basketball",
    vertical: "mechanical" as const,
    difficulty: "easy" as const,
    title: "Basketball launcher",
    lead: "Three rotating discs launch a ball.",
    body: "PLACEHOLDER — replace this paragraph with the official problem statement. Three discs spin and throw a basketball. Submit the written solution, a short explanation, and a very short video of your reasoning or demo.",
  },
  "mech-cad": {
    slug: "mech-cad",
    vertical: "mechanical" as const,
    difficulty: "hard" as const,
    title: "Mechanism CAD",
    lead: "Model the mechanism in any CAD tool.",
    body: "PLACEHOLDER — replace this paragraph with the official problem statement. Upload the design files from whatever software you use, plus a short note on how the mechanism moves.",
  },
  "elec-power-board": {
    slug: "elec-power-board",
    vertical: "electronics" as const,
    difficulty: "easy" as const,
    title: "Breadboard power board",
    lead: "Build it in Tinkercad Circuits.",
    body: "Take a 9 V or 12 V input and regulate it to a 5 V rail and a 3.3 V rail. Add an LED on each rail, decoupling capacitors close to the regulators, and clear labels. Submit a Tinkercad share link or a file, and a short note.",
  },
  "elec-filter": {
    slug: "elec-filter",
    vertical: "electronics" as const,
    difficulty: "hard" as const,
    title: "Filter blocks",
    lead: "Wire any filter that meets the target.",
    body: "Drag blocks, set values, and press Simulate. Low-pass, high-pass, band-pass, notch, passive or active: the check is the signal, not the topology.",
    levels: [
      { id: 1, title: "Hiss", brief: "Keep the low tone. Cut the high hiss by at least 20 dB." },
      { id: 2, title: "Rumble", brief: "Remove the low rumble and DC drift. Keep the mid tone." },
      { id: 3, title: "Band", brief: "Keep the middle tone. Reject the low tone and the high tone. An inductor helps." },
      { id: 4, title: "50 Hz hum", brief: "Notch out 50 Hz mains hum. Keep the 440 Hz tone. You can listen to both." },
      { id: 5, title: "Steep cut", brief: "Keep 100 Hz and reject 280 Hz much harder. A single resistor and capacitor will not be steep enough." },
    ],
  },
} as const;

export const problemList = Object.values(problems);

export type ProblemSlug = keyof typeof problems;

export function problemBySlug(slug: string) {
  if (slug in problems) return problems[slug as ProblemSlug];
  return null;
}
