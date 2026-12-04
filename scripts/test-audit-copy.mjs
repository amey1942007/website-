import { readFileSync } from "node:fs";

const map = readFileSync(new URL("../src/components/space/SystemMap.tsx", import.meta.url), "utf8");
const layout = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
const work = readFileSync(new URL("../src/components/ps/PsWorkbench.tsx", import.meta.url), "utf8");
const statements = readFileSync(new URL("../src/content/problem-statements.ts", import.meta.url), "utf8");

if (!map.includes("Robotics Club") || !map.includes("Recruitment 2027") || !map.includes("<h1")) {
  throw new Error("Home headline missing");
}
if (map.includes("1 of 3")) throw new Error("Home kicker should be gone");
if (!layout.includes("Recruitment 2027")) throw new Error("Tab title is not 2027");
if (!layout.includes("2027.")) throw new Error("Description is not 2027");
if (!work.includes("data-world={world}")) throw new Error("Problem pages are not keyed to a planet");
if (!work.includes("coming-soon")) throw new Error("Placeholder copy is not marked coming soon");
if (!statements.includes("PLACEHOLDER")) throw new Error("Mars placeholder copy was removed");

console.log("audit copy ok");
