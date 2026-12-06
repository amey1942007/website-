import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Pixelify_Sans, Press_Start_2P } from "next/font/google";
import { AuthProvider } from "@/lib/auth";
import { SiteChrome } from "@/components/theme/SiteChrome";
import "./globals.css";
import "./planet-frames-gen.css";
import "./planet-frames.css";

const plexSans = IBM_Plex_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const pixel = Pixelify_Sans({
  variable: "--font-pixel",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

// Sign lettering: the wide, heavy square face of the planet signs.
const sign = Press_Start_2P({
  variable: "--font-sign",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: "IIT Delhi Robotics · Recruitment 2027",
  description: "Recruitment portal for the IIT Delhi Robotics Club, 2027.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable} ${pixel.variable} ${sign.variable} h-full`}>
      <body className="min-h-dvh">
        <div className="pf-preload" aria-hidden="true" />
        <AuthProvider>
          <SiteChrome>{children}</SiteChrome>
        </AuthProvider>
      </body>
    </html>
  );
}
