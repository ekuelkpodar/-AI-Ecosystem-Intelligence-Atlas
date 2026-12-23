"use client";
/**
 * Client state, persisted in localStorage: depth mode, learning progress, bookmarks, notes, saved views, flashcards.
 * Nothing leaves the browser unless the visitor signs in and links it to an account (see account-sync.ts).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { EMPTY_PROGRESS, type Depth, type ProgressState } from "@/lib/progress";
import { AccountSync, type SyncStatus } from "./account-sync";

export type { Depth };
export type GuestState = ProgressState;

const KEY = "aeia:v1:guest";
const DEFAULT = EMPTY_PROGRESS;

interface Ctx {
  state: GuestState;
  ready: boolean;
  update: (fn: (s: GuestState) => GuestState) => void;
  /** Clear this browser and unlink it. A linked account keeps its copy. */
  reset: () => void;
  sync: AccountSync | null;
  syncStatus: SyncStatus;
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

function write(s: GuestState) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or disabled */ }
}

export function GuestStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GuestState>(DEFAULT);
  const [ready, setReady] = useState(false);
  const [sync, setSync] = useState<AccountSync | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("off");
  const current = useRef<GuestState>(DEFAULT); // always the latest state, also between renders
  const adopt = useCallback((s: GuestState) => { current.current = s; setState(s); }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from localStorage after mount
    adopt(read());
    setReady(true);
    const s = new AccountSync(() => current.current, (next) => { write(next); adopt(next); }, setSyncStatus);
    setSync(s);
    void s.start();
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) adopt(read()); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [adopt]);
  useEffect(() => {
    document.documentElement.classList.toggle("reduce-motion", state.reduceMotion);
  }, [state.reduceMotion]);
  const update = useCallback((fn: (s: GuestState) => GuestState) => {
    const next = fn(current.current);
    write(next);
    adopt(next);
    sync?.changed();
  }, [adopt, sync]);
  const reset = useCallback(() => {
    sync?.stop(); // first, so that clearing this browser is never saved over the account
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    adopt(DEFAULT);
  }, [adopt, sync]);
  const value = useMemo(() => ({ state, ready, update, reset, sync, syncStatus }), [state, ready, update, reset, sync, syncStatus]);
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
