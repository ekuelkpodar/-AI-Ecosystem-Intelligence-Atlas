"use client";
import { useEffect, useState } from "react";
import { progressCounts, type ProgressState } from "@/lib/progress";
import { fetchSaved, readLink } from "./account-sync";
import { useGuest } from "./client-state";

interface Me { id: string; name: string; saved: { progress: ProgressState; revision: number } }

const summary = (s: ProgressState) => {
  const c = progressCounts(s);
  return `${c.lessons} lessons, ${c.answers} quiz answers, ${c.bookmarks} bookmarks, ${c.notes} notes, ${c.views} saved views, ${c.cards} flashcards`;
};
const STATUS = { off: "", saving: "Saving…", saved: "Saved to your account.", signed_out: "Your session has ended. Sign in again to keep saving; recent edits are kept in this browser.", error: "Could not save to your account. Your edits are kept in this browser and will be sent with your next change." };

async function post(url: string, method: string, body: unknown): Promise<Record<string, unknown> | null> {
  try { const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); return r.ok ? await r.json() : null; } catch { return null; }
}

export function AccountPanel() {
  const { state, sync, syncStatus, reset } = useGuest();
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [linked, setLinked] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const [who, saved] = await Promise.all([fetch("/api/v1/me", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null), () => null), fetchSaved()]);
      if (!live) return;
      if (new URLSearchParams(window.location.search).has("signin_failed")) setMsg("GitHub sign-in did not finish. Nothing was changed.");
      setMe(who && saved.ok ? { id: who.user.id, name: who.user.name, saved: saved.saved } : null);
      setLinked(Boolean(who) && readLink()?.account_id === who?.user.id);
    })();
    return () => { live = false; };
  }, []);

  const signIn = async () => {
    setBusy(true);
    const r = await post("/api/auth/sign-in/social", "POST", { provider: "github", callbackURL: "/workspace", errorCallbackURL: "/workspace?signin_failed=1", disableRedirect: true });
    if (typeof r?.url === "string") window.location.assign(r.url); else { setBusy(false); setMsg("Sign-in is not available right now. Try again in a minute."); }
  };
  const merge = async () => {
    if (!me || !sync) return;
    setBusy(true);
    const err = await sync.link(me.id);
    setBusy(false); setMsg(err ?? "This browser and your account now hold the same data."); setLinked(!err);
  };
  const signOut = async (clear: boolean) => {
    setBusy(true);
    const ok = await post("/api/auth/sign-out", "POST", {});
    setBusy(false);
    if (!ok) return setMsg("Could not sign out. Try again.");
    if (clear) reset(); else sync?.stop();
    setMe(null); setLinked(false); setMsg(clear ? "Signed out, and this browser’s copy was deleted. Your account keeps its copy." : "Signed out. A copy stays in this browser.");
  };
  const remove = async () => {
    setBusy(true);
    const ok = await post("/api/v1/me", "DELETE", { confirm: "delete my account" });
    setBusy(false); setConfirming(false);
    if (!ok) return setMsg("Could not delete the account. Try again.");
    sync?.stop();
    setMe(null); setLinked(false); setMsg("Your account and everything saved in it were deleted. The copy in this browser is still here.");
  };

  return (
    <section className="card p-4 lg:col-span-2" aria-label="Account">
      <h2 className="mb-2 font-semibold text-navy">Account (optional)</h2>
      {me === undefined && <p className="text-sm text-muted">Checking…</p>}
      {me === null && <>
        <p className="text-sm">Sign in to keep your progress on more than one device. You choose whether to merge this browser’s data. We store your GitHub username and account number, and what you save here. We do not ask GitHub for your email address.</p>
        <button className="btn btn-primary mt-3 text-sm" disabled={busy} onClick={signIn}>Sign in with GitHub</button>
      </>}
      {me && <>
        <p className="text-sm">Signed in as <strong>{me.name}</strong>.</p>
        {!linked && <div className="mt-2 rounded-md bg-paper-2 p-3 text-sm">
          <p><strong>This browser:</strong> {summary(state)}</p>
          <p><strong>Your account:</strong> {summary(me.saved.progress)}</p>
          <p className="mt-2">Merging keeps everything from both. Where they differ, the earliest completion date and any correct answer win, and both versions of a note are kept. After that, changes in this browser save to your account.</p>
          <button className="btn btn-primary mt-2 text-sm" disabled={busy} onClick={merge}>Merge this browser into my account</button>
        </div>}
        <div className="mt-3 flex flex-wrap gap-2">
          <a className="btn btn-ghost text-sm" href="/api/v1/me/export">Export account data (JSON)</a>
          <button className="btn btn-ghost text-sm" disabled={busy} onClick={() => signOut(false)}>Sign out</button>
          <button className="btn btn-ghost text-sm" disabled={busy} onClick={() => signOut(true)}>Sign out and clear this browser</button>
          {confirming ? <><span className="self-center text-sm text-rose">Delete your account and everything saved in it? This cannot be undone.</span><button className="btn bg-rose text-sm text-white" disabled={busy} onClick={remove}>Yes, delete my account</button><button className="btn btn-ghost text-sm" onClick={() => setConfirming(false)}>Cancel</button></>
            : <button className="btn btn-ghost text-sm text-rose" onClick={() => setConfirming(true)}>Delete my account…</button>}
        </div>
      </>}
      <p role="status" className="mt-2 text-sm text-muted">{[msg, linked || syncStatus === "signed_out" ? STATUS[syncStatus] : ""].filter(Boolean).join(" ")}</p>
    </section>
  );
}
