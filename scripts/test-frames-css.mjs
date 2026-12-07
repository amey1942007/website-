// Guards the planet frame stylesheet against layout regressions.
// The shared button rule in planet-frames.css sets position: relative. The pins on
// the planet art are placed with left/top in percent, so they have to end up
// absolute; as static boxes they fell below the art and the pillars became dead.
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/planet-frames.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rules = [...css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].map((m) => ({ selectors: m[1].split(",").map((s) => s.trim()), body: m[2] }));

function lastPosition(selector) {
  let value = null;
  for (const rule of rules) {
    if (!rule.selectors.includes(selector)) continue;
    const match = rule.body.match(/(?:^|;|\s)position\s*:\s*([a-z]+)/);
    if (match) value = match[1];
  }
  return value;
}

let failed = 0;
for (const [selector, want] of [[".px-beacon", "absolute"]]) {
  const got = lastPosition(selector);
  if (got !== want) {
    console.error(`FAIL ${selector}: position is ${got}, expected ${want}`);
    failed += 1;
  }
}
// Pins are positioned with transform. A pressed pin that sets transform: none jumps
// away from the pointer on mousedown, so the click never reaches the link.
for (const rule of rules) {
  if (!rule.selectors.some((sel) => sel.startsWith(".px-beacon") && sel.includes(":active"))) continue;
  if (/(^|;|\s)transform\s*:/.test(rule.body)) {
    console.error(`FAIL ${rule.selectors.join(", ")}: sets transform on press`);
    failed += 1;
  }
}
if (failed) process.exit(1);
console.log("frames css ok");
