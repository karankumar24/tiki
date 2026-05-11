import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-dvh bg-cream-100 text-ink-900">
      <section className="px-6 pt-20 pb-16 max-w-3xl mx-auto">
        <p className="font-mono text-xs uppercase tracking-widest text-coral-600 mb-6">
          tiki · football, explained as you watch
        </p>
        <h1 className="font-serif text-5xl md:text-7xl leading-[1.05] mb-6">
          Watch football with a{" "}
          <span className="text-coral-600">tactician</span> in your ear.
        </h1>
        <p className="text-lg md:text-xl text-ink-700 mb-10 max-w-xl leading-relaxed">
          Point your phone at the match. TIKI draws the tactics on the action,
          names the run, explains the press — in the voice you pick.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/watch"
            className="inline-flex items-center justify-center rounded-full bg-coral-600 hover:bg-coral-700 text-cream-50 px-6 py-3 text-base font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral-600"
          >
            Start watching
          </Link>
          <Link
            href="/recap/demo"
            className="inline-flex items-center justify-center rounded-full bg-transparent hover:bg-cream-200 text-ink-900 px-6 py-3 text-base font-medium transition-colors"
          >
            See a demo
          </Link>
        </div>
      </section>

      <section className="px-6 py-16 max-w-5xl mx-auto grid md:grid-cols-3 gap-10">
        <Feature
          eyebrow="Surface 1"
          title="Camera at the screen"
          body="Open TIKI on your phone, point the back camera at any TV, laptop, or projector showing the match. AR overlays draw on the live frame."
        />
        <Feature
          eyebrow="Surface 2"
          title="Share a tab"
          body="On a laptop, share the tab streaming your match. Tactics are drawn alongside in TIKI’s own surface — same brain, cleaner UX."
        />
        <Feature
          eyebrow="Voices"
          title="Three styles. One mind."
          body="The Architect (cerebral), The Poet (lyrical), The Firework (manic). Pick the voice that fits the moment."
        />
      </section>

      <footer className="px-6 py-12 text-center font-mono text-xs text-ink-500">
        TIKI · La Liga · Premier League · Champions League · 2026
      </footer>
    </main>
  );
}

function Feature({
  eyebrow,
  title,
  body,
}: {
  eyebrow: string;
  title: string;
  body: string;
}) {
  return (
    <div>
      <p className="font-mono text-[10px] uppercase tracking-widest text-coral-600 mb-3">
        {eyebrow}
      </p>
      <h3 className="font-serif text-2xl md:text-3xl mb-3 leading-tight">
        {title}
      </h3>
      <p className="text-ink-700 leading-relaxed">{body}</p>
    </div>
  );
}
