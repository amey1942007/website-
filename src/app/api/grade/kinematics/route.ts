import { closeEnough } from "@/lib/kinematics.mjs";
import { hiddenCases, publicHiddenInputs } from "@/lib/grade/kinematics-secret.mjs";

type ResultRow = { x?: number | null; y?: number | null };

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { action?: string; results?: ResultRow[] } | null;
  if (!body?.action) return Response.json({ error: "Missing action" }, { status: 400 });
  if (body.action === "cases") {
    return Response.json({ cases: publicHiddenInputs() });
  }
  if (body.action === "grade") {
    const hidden = hiddenCases();
    const results = Array.isArray(body.results) ? body.results : [];
    let passed = 0;
    hidden.forEach((item, index) => {
      const row = results[index];
      const actual = row && typeof row.x === "number" && typeof row.y === "number" ? { x: row.x, y: row.y } : null;
      if (closeEnough(actual, item.expected)) passed += 1;
    });
    return Response.json({ passed, total: hidden.length });
  }
  return Response.json({ error: "Unknown action" }, { status: 400 });
}
