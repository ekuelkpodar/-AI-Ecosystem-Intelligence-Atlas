"use client";
import { useGuest } from "./client-state";

export function BookmarkButton({ href, title }: { href: string; title: string }) {
  const { state, update } = useGuest();
  const on = state.bookmarks.some((b) => b.href === href);
  return (
    <button className="btn btn-ghost py-1 text-sm" aria-pressed={on}
      onClick={() => update((s) => ({ ...s, bookmarks: on ? s.bookmarks.filter((b) => b.href !== href) : [...s.bookmarks, { href, title, added_at: new Date().toISOString() }] }))}>
      <span aria-hidden>{on ? "★" : "☆"}</span>{on ? "Bookmarked" : "Bookmark"}
    </button>
  );
}
