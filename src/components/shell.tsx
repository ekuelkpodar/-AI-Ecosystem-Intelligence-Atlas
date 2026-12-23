"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { NAV } from "./nav-items";
import { CommandPalette } from "./command-palette";
import { DepthSelector } from "./depth";

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- close mobile nav on route change
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPaletteOpen((v) => !v); }
      if (e.key === "/" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || (e.target as HTMLElement)?.isContentEditable)) { e.preventDefault(); setPaletteOpen(true); }
    };
    window.addEventListener("keydown", onKey);
    document.documentElement.dataset.shortcuts = "ready"; // lets tests wait for hydration instead of guessing
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const nav = (
    <nav aria-label="Main" className="flex flex-col gap-0.5 p-3">
      {NAV.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          aria-current={isActive(path, n.href) ? "page" : undefined}
          className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium ${isActive(path, n.href) ? "bg-white/12 text-white" : "text-white/75 hover:bg-white/8 hover:text-white"}`}
        >
          <span aria-hidden className="w-4 text-center opacity-80">{n.icon}</span>
          {n.label}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15.5rem_1fr] print:block">
      <a href="#main" className="skip-link">Skip to content</a>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen overflow-y-auto bg-navy lg:block print:hidden">
        <Link href="/" className="block px-6 pt-6 pb-3">
          <div className="font-serif text-2xl font-semibold text-white">AEIA</div>
          <div className="text-xs text-white/60">AI Ecosystem Intelligence Atlas · Applied Insight</div>
        </Link>
        {nav}
      </aside>

      <div className="min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-paper-3 bg-paper/95 backdrop-blur print:hidden">
          <div className="flex items-center gap-2 px-4 py-2.5 sm:px-6">
            <button className="btn btn-ghost px-2.5 lg:hidden" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((v) => !v)}>
              <span aria-hidden>☰</span><span className="sr-only">Menu</span>
            </button>
            <Link href="/" className="font-serif text-lg font-semibold text-navy lg:hidden">AEIA</Link>
            <button onClick={() => setPaletteOpen(true)} className="ml-auto flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-paper-3 bg-white px-3 py-1.5 text-left text-sm text-muted hover:border-navy/30 sm:max-w-md lg:ml-0" aria-label="Search the atlas (Ctrl+K)">
              <span aria-hidden>⌕</span><span className="truncate">Search ASML, HBM, GPS, CUDA, transformer…</span>
              <kbd className="ml-auto hidden rounded border border-paper-3 px-1.5 text-xs sm:inline">⌘K</kbd>
            </button>
            <div className="hidden md:block lg:ml-auto"><DepthSelector /></div>
          </div>
          <div className="border-t border-paper-3 bg-amber-soft/60 px-4 py-1 text-xs text-ink sm:px-6" role="note">
            <strong>Data mode: seeded editorial draft.</strong> Curated offline content; nothing here is live monitoring. Evidence badges show what is sourced, unverified or synthetic. <Link className="link" href="/sources">Methodology</Link>
          </div>
          {open && (
            <div id="mobile-nav" className="max-h-[70vh] overflow-y-auto bg-navy lg:hidden">
              <div className="px-4 pt-3 md:hidden"><DepthSelector /></div>
              {nav}
            </div>
          )}
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 print:max-w-none print:p-0">{children}</main>
        <footer className="border-t border-paper-3 px-6 py-6 text-xs text-muted print:hidden">
          AEIA by Applied Insight · Educational content, not investment, legal or engineering advice · Seed data v0.1 (editorial draft) · <Link className="link" href="/sources">Sources & methodology</Link> · <a className="link" href="/api/v1/openapi">API</a>
        </footer>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
