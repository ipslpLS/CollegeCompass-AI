"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

const navigation = [
  { label: "Workspace", items: [["/dashboard", "Overview"], ["/tasks", "Tasks"]] },
  { label: "College list", items: [["/discover", "Discover"], ["/collections", "Collections"], ["/research", "Research"], ["/requirements", "Requirements"], ["/fit", "Fit"], ["/iterate", "Improve list"]] },
  { label: "Student context", items: [["/profile", "Profile & scope"], ["/sources", "Sources"], ["/ask", "Ask AI"]] },
] as const;

export function AppShell({ title, eyebrow, children }: { title: string; eyebrow: string; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <Link className="brand" href="/">
          <span>CollegeCompass</span>
        </Link>
        <nav aria-label="Primary navigation">
          {navigation.map((section) => <div className="nav-section" key={section.label}>
            <p className="sidebar-label">{section.label}</p>
            {section.items.map(([href, label]) => (
              <Link key={href} href={href} className={pathname === href || pathname.startsWith(`${href}/`) ? "nav-link active" : "nav-link"}>{label}</Link>
            ))}
          </div>)}
        </nav>
        <div className="sidebar-footer">
          <Link href="/profile" className="profile-shortcut"><span className="profile-initial">S</span><span><strong>Student profile</strong><small>Manage your data scope</small></span></Link>
          <button className="sign-out-button" type="button" onClick={signOut}>Sign out</button>
        </div>
      </aside>
      <main className="main-content">
        <header className="page-header">
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
          </div>
          <Link href="/profile" className="scope-pill" aria-label="Edit active student data scope"><span className="scope-status" />Academic fit <span>Manage scope</span></Link>
        </header>
        {children}
      </main>
    </div>
  );
}
