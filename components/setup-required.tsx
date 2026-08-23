import Link from "next/link";

export function SetupRequired() {
  return <main className="auth-page"><div className="auth-card"><Link className="brand" href="/"><span className="brand-mark">C</span><span>CollegeCompass-AI</span></Link><p className="eyebrow">Configuration required</p><h1>Connect your secure workspace</h1><p>Add your Supabase values to <code>.env.local</code>, apply the included migration and seed, then return here to sign in with your email.</p><p className="quiet">The application intentionally does not substitute sample student data for your saved account.</p></div></main>;
}
