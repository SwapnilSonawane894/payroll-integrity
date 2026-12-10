"use client";

import { startTransition, useActionState, useCallback, useEffect, useState, type FormEvent } from "react";
import { useAppConfig } from "@/app/providers";
import { loginAction } from "@/app/login/actions";

export default function LoginPage() {
  const { pollIntervalMs } = useAppConfig();
  const [state, action, pending] = useActionState(loginAction, {});
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const remaining = state.lockedUntil ? Math.max(0, Math.ceil((state.lockedUntil - now) / 1000)) : 0;
  useEffect(() => {
    if (!state.lockedUntil) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [state.lockedUntil]);

  const submit = useCallback(() => {
    const data = new FormData();
    data.set("username", username);
    data.set("password", password);
    startTransition(() => { action(data); });
  }, [action, username, password]);

  // While the ERP is starting, retry with the entered credentials at the configured interval.
  useEffect(() => {
    if (!state.erpStarting || pending) return;
    const timer = setTimeout(submit, pollIntervalMs);
    return () => clearTimeout(timer);
  }, [state, pending, pollIntervalMs, submit]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNow(Date.now());
    submit();
  }

  return <main className="login-page">
    <section className="login-aside"><div><div className="brand-mark"><div className="brand-symbol">PI</div><div className="brand-name">Payroll Integrity</div></div><div className="eyebrow" style={{ marginTop: 78 }}>Operations / Finance</div><h1>Decisions you can account for.</h1><p>Attendance integrity, overtime review and payroll decisions in one auditable workspace.</p></div><div className="login-footer">Internal operations console · ERP-backed records</div></section>
    <section className="login-main"><div className="login-card"><div className="eyebrow">Secure sign-in</div><h2>Welcome back.</h2><p>Sign in with your assigned operations account.</p>
      <form onSubmit={onSubmit}>
        <div className="form-field"><label className="field-label" htmlFor="username">Username</label><input className="field" id="username" name="username" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} /></div>
        <div className="form-field"><label className="field-label" htmlFor="password">Password</label><input className="field" id="password" name="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        {state.erpStarting
          ? <div className="notice" role="status" style={{ margin: "14px 0" }}><strong>ERP starting.</strong> The ERP service is not ready yet. Retrying automatically; you do not need to press Sign in again.</div>
          : state.error && !(state.lockedUntil && remaining === 0) && <div className="error-box" role="alert" style={{ margin: "14px 0" }}>{remaining > 0 ? `Too many sign-in attempts. Try again in ${remaining} seconds.` : state.error}</div>}
        <button type="submit" className="button" style={{ width: "100%", marginTop: 5 }} disabled={pending || remaining > 0}>{pending ? "Verifying account…" : "Sign in"}</button>
      </form>
      <div className="small muted" style={{ marginTop: 18 }}>Credentials are verified server-side. ERP access credentials are never sent from browser code.</div>
    </div></section>
  </main>;
}
