import type { ReactNode } from "react";

/** Original 16×16 marks for the farm. Not taken from any game. */

function px(x: number, y: number, w: number, h: number, fill: string) {
  return <rect key={`${x}-${y}-${w}-${fill}`} x={x} y={y} width={w} height={h} fill={fill} />;
}

export function Sprite({
  name,
  stage = 2,
  extra = 0,
}: {
  name: string;
  stage?: number;
  extra?: number;
}) {
  const s = Math.max(0, Math.min(2, stage));
  let body: ReactNode = null;
  if (name === "drone") {
    body = (
      <>
        {px(6, 6, 4, 4, "#f4f6f8")}
        {px(1, 7, 4, 2, "#ff4d1c")}
        {px(11, 7, 4, 2, "#ff4d1c")}
        {px(7, 1, 2, 4, "#ff4d1c")}
        {px(7, 11, 2, 4, "#ff4d1c")}
      </>
    );
  } else if (name === "Grass") {
    const h = 4 + s * 3;
    body = px(7, 14 - h, 2, h, "#7dbe4a");
  } else if (name === "Bush") {
    const w = 6 + s * 2;
    body = px(8 - w / 2, 10 - s * 2, w, 4 + s, "#2f7d32");
  } else if (name === "Tree") {
    body = (
      <>
        {px(7, 8, 2, 6, "#6b4630")}
        {px(4, 4 - s, 8, 6, "#1f7a3a")}
      </>
    );
  } else if (name === "Carrot") {
    body = (
      <>
        {px(7, 6, 2, 6 + s, "#e26a1a")}
        {px(6, 4, 4, 2, "#3d8f3a")}
      </>
    );
  } else if (name === "Pumpkin") {
    const w = 6 + s * 3;
    body = px(8 - w / 2, 12 - w, w, w, "#e07a12");
  } else if (name === "Dead_Pumpkin") {
    body = px(4, 6, 8, 6, "#8d8f86");
  } else if (name === "Sunflower") {
    const petals = extra >= 12 ? 6 : 4;
    body = (
      <>
        {Array.from({ length: petals }, (_, i) => px(7, 2 + (i % 2), 2, 2, "#f2c200"))}
        {px(6, 6, 4, 4, "#c47a12")}
        {px(7, 10, 2, 4, "#3d8f3a")}
      </>
    );
  } else if (name === "Cactus") {
    const h = 4 + Math.min(9, extra) ;
    body = px(7, 14 - h, 2, h, "#2f8f4e");
  } else if (name === "Hedge") {
    body = px(1, 1, 14, 14, "#1d6b32");
  } else if (name === "Treasure") {
    body = (
      <>
        {px(3, 6, 10, 7, "#e6b325")}
        {px(6, 3, 4, 3, "#ff4d1c")}
      </>
    );
  } else if (name === "Apple") {
    body = px(5, 5, 6, 6, "#d84a3a");
  } else if (name === "turf") {
    body = <>{px(0, 0, 16, 16, "#6ea84a")}{px(3, 11, 2, 2, "#f2d35a")}</>;
  } else if (name === "soil") {
    body = px(0, 0, 16, 16, "#8a5a32");
  } else if (name === "Hay") body = px(4, 6, 8, 6, "#d7b15a");
  else if (name === "Wood") body = px(3, 6, 10, 4, "#8a5a32");
  else if (name === "Gold") body = px(4, 5, 8, 6, "#e6b325");
  else if (name === "Water") body = px(6, 4, 4, 8, "#3aa0d8");
  else if (name === "Fertilizer") body = px(4, 4, 8, 8, "#6b8f4a");
  else if (name === "Weird_Substance") body = px(5, 5, 6, 6, "#7a6b9a");
  else if (name === "Power") body = px(7, 2, 2, 12, "#ff4d1c");
  else if (name === "Bone") body = px(3, 7, 10, 2, "#efe6d6");
  else if (name === "CactusItem") body = px(7, 3, 2, 10, "#2f8f4e");
  else body = px(4, 4, 8, 8, "#4d5866");

  return (
    <svg viewBox="0 0 16 16" className="sprite" aria-hidden>
      {body}
    </svg>
  );
}
