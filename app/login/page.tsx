"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Mail } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type AuthMode = "signin" | "signup" | "magic";

export default function LoginPage() {
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [callsign, setCallsign] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const supabase = getSupabaseBrowserClient();

  function destination() {
    const requested = new URLSearchParams(window.location.search).get("next") ?? "/radar";
    return requested.startsWith("/") && !requested.startsWith("//") ? requested : "/radar";
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage("");
    if (!supabase) { setError("Authentication is not configured. Add the Supabase URL and anon key to the environment."); return; }
    if (mode === "signup" && !/^[A-Za-z0-9 _-]{2,20}$/.test(callsign.trim())) { setError("Callsign must be 2–20 letters, numbers, spaces, underscores, or hyphens."); return; }
    setBusy(true);
    try {
      if (mode === "signup") {
        const next = destination();
        const { data, error: authError } = await supabase.auth.signUp({ email, password, options: { data: { callsign: callsign.trim() }, emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
        if (authError) throw authError;
        setMessage(data.session ? "Account created. Opening radar…" : "Check your email to confirm your account, then sign in.");
        if (data.session) window.location.assign(next);
      } else if (mode === "magic") {
        const { error: authError } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(destination())}` } });
        if (authError) throw authError;
        setMessage("Sign-in link sent. Check your email.");
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
        window.location.assign(destination());
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not complete sign in."); }
    finally { setBusy(false); }
  }

  async function oauth(provider: "google" | "github") {
    setError("");
    if (!supabase) { setError("Authentication is not configured. Add the Supabase URL and anon key to the environment."); return; }
    const { error: authError } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(destination())}` } });
    if (authError) setError(authError.message);
  }

  return <main className="auth-page industrial-ui">
    <div className="auth-topline"><Link href="/"><ArrowLeft size={15}/> RETURN TO PHANTOM TIDE</Link><span>IDENTITY / OPERATOR ACCESS</span></div>
    <section className="auth-card">
      <span className="auth-kicker">SECURE ACCESS / 01</span><h1>OPERATOR<br/><em>IDENTITY</em></h1>
      {!supabase && <div className="auth-config-note" role="status">SUPABASE AUTH IS NOT CONFIGURED. PUBLIC RADAR AND REVIEW ROUTES REMAIN AVAILABLE.</div>}
      <div className="auth-mode-tabs" role="tablist" aria-label="Authentication method">
        {([ ["signin", "SIGN IN"], ["signup", "CREATE ACCOUNT"], ["magic", "EMAIL LINK"] ] as const).map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={mode === key} onClick={() => { setMode(key); setError(""); setMessage(""); }}>{label}</button>)}
      </div>
      <form className="auth-form" onSubmit={submit}>
        {mode === "signup" && <label>CALLSIGN<input value={callsign} maxLength={20} autoComplete="nickname" onChange={(event) => setCallsign(event.target.value)} required placeholder="e.g. Coastwatch 07"/></label>}
        <label>EMAIL<input type="email" value={email} autoComplete="email" onChange={(event) => setEmail(event.target.value)} required placeholder="operator@example.com"/></label>
        {mode !== "magic" && <label>PASSWORD<input type="password" value={password} minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} onChange={(event) => setPassword(event.target.value)} required/></label>}
        <button className="auth-submit" type="submit" disabled={busy || !supabase}>{busy ? "CONTACTING SUPABASE…" : mode === "signup" ? "CREATE OPERATOR ACCOUNT" : mode === "magic" ? "SEND MAGIC LINK" : "SIGN IN"}<KeyRound size={15}/></button>
      </form>
      <div className="auth-divider"><span/> OR CONTINUE WITH <span/></div>
      <div className="oauth-actions"><button type="button" disabled={!supabase} onClick={() => void oauth("google")}><Mail size={15}/> GOOGLE</button><button type="button" disabled={!supabase} onClick={() => void oauth("github")}><KeyRound size={15}/> GITHUB</button></div>
      {error && <p className="auth-error" role="alert">{error}</p>}{message && <p className="auth-message" role="status">{message}</p>}
      <p className="auth-footnote">Email confirmation and OAuth providers must be enabled in the Supabase dashboard. Your callsign is visible on public operator profiles.</p>
    </section>
  </main>;
}
