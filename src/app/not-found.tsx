import Link from "next/link";
export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="font-serif text-3xl font-semibold text-navy">Not in the atlas (yet)</h1>
      <p className="mt-2 text-muted">This page or record does not exist. Missing records mean not yet researched — try search or the atlas.</p>
      <div className="mt-4 flex justify-center gap-2"><Link className="btn btn-primary" href="/atlas">Open the atlas</Link><Link className="btn btn-ghost" href="/search">Search</Link></div>
    </div>
  );
}
