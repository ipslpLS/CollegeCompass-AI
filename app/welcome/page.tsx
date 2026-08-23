import Link from "next/link";

export default function WelcomePage() {
  return <main className="welcome-page"><section className="welcome-card"><Link className="brand" href="/welcome"><span className="brand-mark">C</span><span>CollegeCompass-AI</span></Link><p className="eyebrow">A source-aware admissions workspace</p><h1>Turn college uncertainty into a plan.</h1><p>Research colleges, compare fit using the profile sections you choose, and turn sourced requirements into an actionable checklist.</p><div className="button-row"><Link className="button" href="/login">Sign in</Link><Link className="button secondary" href="/login">Create an account</Link></div></section></main>;
}
