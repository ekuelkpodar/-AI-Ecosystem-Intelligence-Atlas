import Link from "next/link";
import { repo } from "@/lib/data/repository";
import { chainLayers } from "@/lib/view-models";
import { ValueChain } from "@/components/atlas/value-chain";
import { ResumeLearning } from "@/components/learn/resume";
import { updatesFeed } from "@/lib/updates";

export default async function Home() {
  const r = await repo();
  const layers = await chainLayers();
  const journeys = r.paths().filter((p) => p.journey).sort((a, b) => (a.journey ?? "").localeCompare(b.journey ?? ""));
  const titles = Object.fromEntries(r.lessons().map((l) => [l.slug, l.title]));
  const updates = (await updatesFeed()).slice(0, 3);
  const entry = [
    { href: "/supply-chain", title: "Explore the global supply chain", text: "Follow parallel paths from minerals and machines to chips, data centers and models." },
    { href: "/learn/journey-a-sand-to-intelligence", title: "Learn from scratch", text: "A guided beginner journey with short lessons and quizzes." },
    { href: "/companies", title: "Explore a company or technology", text: "What ASML, TSMC, NVIDIA, SK hynix and cloud providers actually do." },
    { href: "/lab", title: "Open the interactive lab", text: "Energy, compute, supply and learning simulations with stated assumptions." },
  ];
  return (
    <div>
      <section className="mb-6">
        <h1 className="font-serif text-3xl font-semibold text-navy sm:text-5xl">The AI value chain, explained.</h1>
        <p className="mt-3 max-w-3xl text-lg text-muted">
          Modern AI depends on a network of materials, machines, chips, power, data, algorithms and institutions. This atlas shows how they fit together — and lets you learn it step by step.
        </p>
      </section>

      <section className="mb-8 rounded-2xl bg-paper-2/70 p-4 sm:p-5">
        {layers.length ? <ValueChain layers={layers} /> : <p className="text-muted">Taxonomy not loaded. Run <code>npm run validate</code>.</p>}
      </section>

      <div className="mb-8"><ResumeLearning lessonTitles={titles} /></div>

      <section aria-labelledby="entry-h" className="mb-10">
        <h2 id="entry-h" className="sr-only">Ways to start</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {entry.map((e) => (
            <Link key={e.href} href={e.href} className="card group p-4 hover:border-navy/30 hover:shadow-sm">
              <div className="font-semibold text-navy group-hover:underline">{e.title} →</div>
              <p className="mt-1 text-sm text-muted">{e.text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="journeys-h" className="mb-10">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="journeys-h" className="text-xl font-semibold text-navy">Guided learning journeys</h2>
          <Link className="link text-sm" href="/learn">All paths</Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {journeys.map((p) => (
            <Link key={p.slug} href={`/learn/${p.slug}`} className="card p-4 hover:border-navy/30">
              <div className="text-xs font-semibold text-teal">Journey {p.journey} · {p.lesson_slugs.length} lessons</div>
              <div className="mt-1 font-serif font-semibold text-navy">{p.title}</div>
              <p className="mt-1 line-clamp-2 text-sm text-muted">{p.summary}</p>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="updates-h" className="mb-4">
        <h2 id="updates-h" className="mb-3 text-xl font-semibold text-navy">Recent updates</h2>
        <ul className="divide-y divide-paper-3 rounded-xl border border-paper-3 bg-white">
          {updates.map((u, i) => (
            <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 p-3 text-sm">
              <time className="font-mono text-xs text-muted">{u.date.slice(0, 10)}</time>
              <span className="chip bg-paper-2 text-muted">{u.status}</span>
              <span className="font-medium">{u.title}</span>
              <span className="w-full text-muted sm:w-auto">{u.detail}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
