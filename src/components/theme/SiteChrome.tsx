"use client";

import { FlightProvider } from "@/components/space/Flight";

export function SiteChrome({ children }: { children: React.ReactNode }) {
  return <FlightProvider>{children}</FlightProvider>;
}
