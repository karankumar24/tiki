"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Health {
  ok: boolean;
  providers: {
    google: boolean;
    anthropic: boolean;
    groq: boolean;
    cerebras: boolean;
    sesame: boolean;
    deepgram: boolean;
    upstash: boolean;
  };
}

/**
 * Renders a small dismissible pill on /watch if analyze can't function (no
 * GOOGLE_GENERATIVE_AI_API_KEY). Points the user at /demo for keyless preview.
 */
export function HealthBanner() {
  const [health, setHealth] = useState<Health | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (alive && j) setHealth(j as Health);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (!health || dismissed) return null;
  if (health.providers.google) return null;

  return (
    <div className="absolute bottom-36 left-4 right-4 z-30 mx-auto max-w-sm rounded-xl bg-coral-600 text-cream-50 p-3 shadow-2xl">
      <div className="flex items-start gap-3">
        <span className="font-serif text-lg leading-none">!</span>
        <div className="flex-1">
          <p className="font-mono text-[10px] uppercase tracking-widest opacity-90 mb-0.5">
            no google ai key
          </p>
          <p className="text-sm leading-snug">
            Analyze is muted. Set <code className="bg-coral-700/60 px-1 rounded">GOOGLE_GENERATIVE_AI_API_KEY</code>{" "}
            in <code className="bg-coral-700/60 px-1 rounded">.env.local</code>, or{" "}
            <Link href="/demo" className="underline">view /demo</Link>.
          </p>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="text-cream-50 opacity-70 hover:opacity-100 text-xs font-mono"
          aria-label="dismiss"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
