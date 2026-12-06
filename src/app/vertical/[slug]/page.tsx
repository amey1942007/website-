import { notFound, redirect } from "next/navigation";

// Old section URLs now live on the planets.
const planetFor: Record<string, string> = { coding: "earth", mechanical: "mars", electronics: "neptune" };

export function generateStaticParams() {
  return Object.keys(planetFor).map((slug) => ({ slug }));
}

export default async function VerticalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const planet = planetFor[slug];
  if (!planet) notFound();
  redirect(`/planet/${planet}`);
}
