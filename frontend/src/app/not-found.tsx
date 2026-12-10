import Link from "next/link";

export default function NotFound() {
  return <main className="page-wrap">
    <div className="panel"><div className="empty-state">
      <div className="empty-mark" aria-hidden="true">?</div>
      <h1 className="empty-title">Page not found</h1>
      <p className="empty-copy">The page you asked for does not exist.</p>
      <p style={{ marginTop: 14 }}><Link className="button button-secondary" style={{ display: "inline-flex", alignItems: "center" }} href="/">Go to the console</Link></p>
    </div></div>
  </main>;
}
