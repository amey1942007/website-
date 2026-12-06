// Copies the Pyodide runtime into public/pyodide so the Python worker loads it from this site
// instead of a third-party CDN (campus networks sometimes block jsdelivr). Runs before `next build`.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let from;
try {
  from = dirname(require.resolve("pyodide/package.json"));
} catch {
  console.warn("pyodide package not installed; the worker will fall back to the CDN");
  process.exit(0);
}
const to = join(process.cwd(), "public", "pyodide");
mkdirSync(to, { recursive: true });
const files = ["pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"];
for (const file of files) {
  const src = join(from, file);
  if (!existsSync(src)) throw new Error(`pyodide file missing: ${file}`);
  copyFileSync(src, join(to, file));
}
console.log(`pyodide ${require("pyodide/package.json").version} copied to public/pyodide`);
