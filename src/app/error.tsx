"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="py-16 text-center">
      <h1 className="font-serif text-2xl font-semibold text-navy">Something went wrong loading this view.</h1>
      <p className="mt-2 text-muted">The rest of the atlas still works. You can retry.</p>
      <button className="btn btn-primary mt-4" onClick={reset}>Retry</button>
    </div>
  );
}
