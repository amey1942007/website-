import Link from "next/link";

export default function NotFound() {
  return (
    <main className="gate">
      <section className="gate-card">
        <h1>Page not found</h1>
        <p>That sheet is not in this set.</p>
        <p><Link href="/">Back to login</Link></p>
      </section>
    </main>
  );
}
