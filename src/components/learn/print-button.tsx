"use client";
export function PrintButton() {
  return <button type="button" className="btn btn-ghost px-2.5 py-1 text-xs" onClick={() => window.print()}>Print lesson</button>;
}
