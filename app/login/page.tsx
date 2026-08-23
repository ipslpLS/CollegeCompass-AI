"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

type AuthMode = "sign-in" | "sign-up";

const copy: Record<AuthMode, { eyebrow: string; title: string; description: string; submit: string; switchPrompt: string; switchLabel: string }> = {
  "sign-in": {
    eyebrow: "Welcome back",
    title: "Pick up your admissions plan.",
    description: "Sign in to return to your collections, research, and application tasks.",
    submit: "Sign in",
    switchPrompt: "New to CollegeCompass-AI?",
    switchLabel: "Create an account",
  },
  "sign-up": {
    eyebrow: "Build your plan",
    title: "Start with the colleges that fit you.",
    description: "Create a private workspace for your profile, college collections, and sourced research.",
    submit: "Create account",
    switchPrompt: "Already have an account?",
    switchLabel: "Sign in instead",
  },
};

function messageFor(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const content = copy[mode];

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setMessage("");
    setErrorMessage("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setErrorMessage("");

    if (password.length < 8) {
      setErrorMessage("Use a password with at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      if (mode === "sign-in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace("/dashboard");
        return;
      }

      const redirectTo = `${window.location.origin}/auth/callback?next=/dashboard`;
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: displayName.trim() },
          emailRedirectTo: redirectTo,
        },
      });
      if (error) throw error;

      if (data.session) {
        router.replace("/dashboard");
        return;
      }
      setMessage("Account created. Check your inbox to confirm your email, then sign in.");
    } catch (error) {
      setErrorMessage(messageFor(error, mode === "sign-in" ? "Unable to sign in." : "Unable to create your account."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <Link className="brand" href="/welcome"><span className="brand-mark">C</span><span>CollegeCompass-AI</span></Link>
        <div className="auth-tabs" role="tablist" aria-label="Authentication options">
          <button className={mode === "sign-in" ? "auth-tab active" : "auth-tab"} type="button" role="tab" aria-selected={mode === "sign-in"} onClick={() => changeMode("sign-in")}>Sign in</button>
          <button className={mode === "sign-up" ? "auth-tab active" : "auth-tab"} type="button" role="tab" aria-selected={mode === "sign-up"} onClick={() => changeMode("sign-up")}>Create account</button>
        </div>
        <p className="eyebrow">{content.eyebrow}</p>
        <h1 id="auth-title">{content.title}</h1>
        <p className="auth-description">{content.description}</p>
        <form onSubmit={submit}>
          {mode === "sign-up" && <label htmlFor="display-name">First name <input id="display-name" autoComplete="given-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Alex" /></label>}
          <label htmlFor="email">Email address <input id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
          <label htmlFor="password">Password <input id="password" type={showPassword ? "text" : "password"} autoComplete={mode === "sign-in" ? "current-password" : "new-password"} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></label>
          <label className="password-toggle"><input type="checkbox" checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} /> Show password</label>
          <button className="button" disabled={loading}>{loading ? "Please wait…" : content.submit}</button>
        </form>
        {errorMessage && <p className="form-message error" role="alert">{errorMessage}</p>}
        {message && <p className="form-message" role="status">{message}</p>}
        <p className="auth-switch">{content.switchPrompt} <button type="button" onClick={() => changeMode(mode === "sign-in" ? "sign-up" : "sign-in")}>{content.switchLabel}</button></p>
        <p className="auth-switch"><Link href="/welcome">← Back to main page</Link></p>
        <p className="quiet">Your profile and application work stay private to your account.</p>
      </section>
    </main>
  );
}
