"use client";

import { useActionState } from "react";
import { loginAction } from "@/app/login/actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState(loginAction, {});
  const erpStarting = state.error === "The ERP service could not be reached. Try again shortly.";
  return <main className="login-page">
    <section className="login-aside"><div><div className="brand-mark"><div className="brand-symbol">PI</div><div className="brand-name">Payroll Integrity</div></div><div className="eyebrow" style={{ marginTop: 78 }}>Operations / Finance</div><h1>Decisions you can account for.</h1><p>Attendance integrity, overtime review and payroll decisions in one auditable workspace.</p></div><div className="login-footer">Internal operations console · ERP-backed records</div></section>
    <section className="login-main"><div className="login-card"><div className="eyebrow">Secure sign-in</div><h2>Welcome back.</h2><p>Sign in with your assigned operations account.</p>
      <form action={action}>
        <div className="form-field"><label className="field-label" htmlFor="username">Username</label><input className="field" id="username" name="username" autoComplete="username" required /></div>
        <div className="form-field"><label className="field-label" htmlFor="password">Password</label><input className="field" id="password" name="password" type="password" autoComplete="current-password" required /></div>
        {erpStarting && <div className="notice" role="alert" style={{ margin: "14px 0" }}><strong>ERP starting.</strong> The backend service is not reachable yet. It may still be starting up — wait a moment and try again.</div>}
        {state.error && !erpStarting && <div className="error-box" role="alert" style={{ margin: "14px 0" }}>{state.error}</div>}
        {state.warning && !erpStarting && <div className="notice" role="status" style={{ margin: "-4px 0 14px" }}>{state.warning}</div>}
        <button type="submit" className="button" style={{ width: "100%", marginTop: 5 }} disabled={pending}>{pending ? "Verifying account…" : erpStarting ? "Retry sign-in" : "Sign in"}</button>
      </form>
      <div className="small muted" style={{ marginTop: 18 }}>Credentials are verified server-side. ERP access credentials are never sent from browser code.</div>
    </div></section>
  </main>;
}
