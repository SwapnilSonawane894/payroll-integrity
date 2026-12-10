"use client";

import { Button } from "@/components/ui/Button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="page-wrap">
    <div className="error-box" role="alert">
      <strong>Something went wrong</strong>
      <div style={{ marginTop: 4 }}>The page could not be displayed. You can try again.</div>
      {error.digest && <div className="mono muted" style={{ marginTop: 8 }}>Reference: {error.digest}</div>}
      <div style={{ marginTop: 12 }}><Button variant="secondary" onClick={reset}>Try again</Button></div>
    </div>
  </main>;
}
