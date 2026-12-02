import { videoSlots, type VerticalId } from "@/content/problem-statements";

export function VideoSlot({ vertical }: { vertical: VerticalId }) {
  const src = videoSlots[vertical];
  if (!src) {
    return <div className="video-slot">Theme video slot</div>;
  }
  return <video className="video-slot" src={src} autoPlay muted loop playsInline />;
}
