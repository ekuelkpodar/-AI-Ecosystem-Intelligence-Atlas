"use client";
/**
 * Guest-mode client state, persisted in localStorage only (no server, no personal data).
 * Exposes depth mode, learning progress, bookmarks, notes, saved views, flashcards.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Depth = "beginner" | "intermediate" | "advanced";

export interface GuestState {
  version: 1;
  depth: Depth;
  reduceMotion: boolean;
  lessons: Record<string, { completed_at: string }>;
  quiz: Record<string, boolean>; // latest result per question
  last: { path: string; lesson: string } | null;
  bookmarks: { href: string; title: string; added_at: string }[];
  notes: Record<string, string>; // key: href
  savedViews: { name: string; href: string; saved_at: string }[];
  flashcards: Record<string, { box: number; due: string }>; // Leitner boxes 1–5
}

const KEY = "aeia:v1:guest";
const DEFAULT: GuestState = { version: 1, depth: "beginner", reduceMotion: false, lessons: {}, quiz: {}, last: null, bookmarks: [], notes: {}, savedViews: [], flashcards: {} };

interface Ctx {
  state: GuestState;
  ready: boolean;
  update: (fn: (s: GuestState) => GuestState) => void;
  reset: () => void;
}
const StateCtx = createContext<Ctx | null>(null);

function read(): GuestState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const v = JSON.parse(raw);
    return v?.version === 1 ? { ...DEFAULT, ...v } : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

export function GuestStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GuestState>(DEFAULT);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from localStorage after mount
    setState(read());
    setReady(true);
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) setState(read()); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("reduce-motion", state.reduceMotion);
  }, [state.reduceMotion]);
  const update = useCallback((fn: (s: GuestState) => GuestState) => {
    setState((prev) => {
      const next = fn(prev);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full or disabled */ }
      return next;
    });
  }, []);
  const reset = useCallback(() => {
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    setState(DEFAULT);
  }, []);
  const value = useMemo(() => ({ state, ready, update, reset }), [state, ready, update, reset]);
  return <StateCtx.Provider value={value}>{children}</StateCtx.Provider>;
}

export function useGuest() {
  const c = useContext(StateCtx);
  if (!c) throw new Error("useGuest outside provider");
  return c;
}

export function useDepth(): [Depth, (d: Depth) => void] {
  const { state, update } = useGuest();
  return [state.depth, (d) => update((s) => ({ ...s, depth: d }))];
}
