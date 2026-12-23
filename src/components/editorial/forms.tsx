"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

const field = "w-full rounded-md border border-paper-3 bg-white px-3 py-2 text-sm";

async function send(url: string, method: string, body?: unknown, csrf?: string): Promise<string[] | null> {
  try {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json", ...(csrf ? { "X-CSRF-Token": csrf } : {}) }, body: body ? JSON.stringify(body) : undefined });
    if (res.ok) return null;
    const { error } = await res.json();
    return [error.message, ...(Array.isArray(error.details) ? error.details.filter((d: unknown) => typeof d === "string") : [])];
  } catch { return ["The request failed. Check your connection and try again."]; }
}
const Errors = ({ items }: { items: string[] | null }) => items && <div role="alert" className="rounded-md bg-rose-soft p-3 text-sm">{items.map((e, i) => <p key={i}>{e}</p>)}</div>;

export function SignInForm() {
  const router = useRouter();
  const [err, setErr] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form className="card max-w-md space-y-3 p-4" onSubmit={async (e) => {
      e.preventDefault();
      const form = e.currentTarget, d = new FormData(form);
      setBusy(true);
      const failed = await send("/api/v1/editorial/session", "POST", { token: d.get("token"), reviewer: d.get("reviewer") });
      form.reset(); setBusy(false); setErr(failed);
      if (!failed) router.refresh();
    }}>
      <div><label htmlFor="ed-name" className="text-sm font-semibold">Your name</label><input id="ed-name" name="reviewer" required minLength={2} maxLength={80} autoComplete="name" className={field} /><p className="mt-1 text-xs text-muted">Recorded with every decision you make, and written into approved patches.</p></div>
      <div><label htmlFor="ed-token" className="text-sm font-semibold">Editor token</label><input id="ed-token" name="token" type="password" required autoComplete="off" className={field} /></div>
      <Errors items={err} />
      <button className="btn btn-primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

export function SignOutButton({ csrf }: { csrf: string }) {
  const router = useRouter();
  return <button className="btn btn-ghost py-1 text-sm" onClick={async () => { await send("/api/v1/editorial/session", "DELETE", undefined, csrf); router.push("/editorial"); router.refresh(); }}>Sign out</button>;
}

export function DecisionForm({ id, csrf, canApprove, patchable }: { id: string; csrf: string; canApprove: boolean; patchable: boolean }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const decide = async (decision: "approved" | "rejected") => {
    setBusy(true);
    const failed = await send(`/api/v1/editorial/proposals/${id}/decision`, "POST", { decision, reason }, csrf);
    setBusy(false); setErr(failed);
    if (!failed) router.refresh();
  };
  const ready = reason.trim().length >= 5 && !busy;
  return (
    <form className="card space-y-3 p-4" onSubmit={(e) => e.preventDefault()}>
      <div><label htmlFor="ed-reason" className="text-sm font-semibold">Reason</label><textarea id="ed-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={2000} className={`${field} h-24`} aria-describedby="ed-hint" /><p id="ed-hint" className="mt-1 text-xs text-muted">At least 5 characters. A decision is final and is recorded with your name.</p></div>
      <Errors items={err} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" disabled={!ready || !canApprove} onClick={() => decide("approved")}>{patchable ? "Approve and create patch" : "Approve for manual follow-up"}</button>
        <button type="button" className="btn btn-ghost text-rose" disabled={!ready} onClick={() => decide("rejected")}>Reject</button>
      </div>
    </form>
  );
}
