"use client";

import { jointsOf } from "@/lib/kinematics.mjs";

type Point = { x: number; y: number };

export function ArmViz({
  lengths,
  angles,
  expected,
  actual,
  passed,
}: {
  lengths: number[];
  angles: number[];
  expected: Point;
  actual: Point | null;
  passed: boolean | null;
}) {
  const joints = jointsOf(lengths, angles);
  const cloud = [...joints, expected, ...(actual ? [actual] : [])];
  const minX = Math.min(...cloud.map((p) => p.x), 0) - 0.5;
  const maxX = Math.max(...cloud.map((p) => p.x), 0) + 0.5;
  const minY = Math.min(...cloud.map((p) => p.y), 0) - 0.5;
  const maxY = Math.max(...cloud.map((p) => p.y), 0) + 0.5;
  const width = 360;
  const height = 230;
  const sx = (x: number) => ((x - minX) / (maxX - minX)) * (width - 24) + 12;
  const sy = (y: number) => height - (((y - minY) / (maxY - minY)) * (height - 24) + 12);
  const d = joints.map((p, i) => `${i === 0 ? "M" : "L"} ${sx(p.x)} ${sy(p.y)}`).join(" ");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Arm pose">
      <path className="arm-link" d={d} fill="none" stroke="#8fc1ff" strokeWidth="4" strokeLinecap="square" />
      {joints.map((p, i) => (
        <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r={i === 0 ? 5 : 4} fill="#e8eef6" />
      ))}
      <circle cx={sx(expected.x)} cy={sy(expected.y)} r="7" fill="none" stroke="#7dce4a" strokeWidth="3" />
      {actual && (
        <circle cx={sx(actual.x)} cy={sy(actual.y)} r="5" fill={passed ? "#7dce4a" : "#ff8a7a"} />
      )}
    </svg>
  );
}
