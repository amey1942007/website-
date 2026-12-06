import { FARM_LEVELS, gradeFarmOutcomes, hiddenFarmCases } from "@/lib/grade/farm-checks.mjs";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    action?: string;
    level?: number;
    outcomes?: { won?: boolean }[];
  } | null;
  const level = Number(body?.level);
  if (!body?.action || !Number.isInteger(level) || level < 1 || level > FARM_LEVELS) {
    return Response.json({ error: "Missing level" }, { status: 400 });
  }
  if (body.action === "cases") {
    return Response.json({
      cases: hiddenFarmCases(level).map((item: { id: number; seed: number; startX: number; startY: number; size: number }) => ({
        id: item.id,
        seed: item.seed,
        startX: item.startX,
        startY: item.startY,
        size: item.size,
      })),
    });
  }
  if (body.action === "grade") {
    return Response.json(gradeFarmOutcomes(level, body.outcomes || []));
  }
  return Response.json({ error: "Unknown action" }, { status: 400 });
}
