import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main-content" className="pixel-gate">
      <section className="gate-card not-found-card">
        <h1>Page not found</h1>
        <p>That page isn&apos;t here.</p>
        <Link href="/home" className="px-btn is-primary">Back to the planets</Link>
      </section>
    </main>
  );
}
