"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { PROFILE_SECTIONS, type CollegeCard, type TaskStatus, type WorkspaceSummary } from "@/lib/domain";

function Status({ value }: { value: string }) { return <span className={`tag ${value.replaceAll("_", "-")}`}>{value.replaceAll("_", " ")}</span>; }

export function Dashboard({ workspace }: { workspace: WorkspaceSummary }) {
  const collection = workspace.activeCollections[0];
  return <AppShell title="A clearer path to your applications" eyebrow="Overview">
    <section className="hero-grid">
      <div className="hero-card">
        <p className="muted">Active collection</p>
        <h2>{collection?.name ?? "Build your first college list"}</h2>
        <p>{collection ? `${collection.count} colleges · Updated ${collection.updatedAt}` : "Discover colleges, save the ones you choose, then research them with sources."}</p>
        <div className="button-row">{collection ? <Link className="button" href={`/collections/${collection.id}`}>Open collection</Link> : <Link className="button" href="/discover">Find colleges</Link>}<Link className="button secondary" href="/collections">All collections</Link></div>
      </div>
      <div className="metric-grid">
        <div className="metric"><strong>{workspace.urgentDeadlines.length}</strong><span>urgent deadline</span></div>
        <div className="metric"><strong>{workspace.missingRequirements}</strong><span>requirements to check</span></div>
        <div className="metric"><strong>{workspace.nextTasks.length}</strong><span>next actions</span></div>
      </div>
    </section>
    <section className="two-column">
      <div className="panel">
        <div className="section-heading"><div><p className="eyebrow">Do next</p><h2>Keep momentum</h2></div><Link href="/tasks">All tasks</Link></div>
        <div className="list">{workspace.nextTasks.length ? workspace.nextTasks.map((task) => <div key={task.id} className="list-row"><span className="task-circle" /><div><strong>{task.title}</strong><p>{task.collegeName ?? "Profile"}{task.dueDate ? ` · Due ${task.dueDate}` : ""}</p></div><Status value={task.priority} /></div>) : <p className="quiet">No active tasks yet. Create them from a requirements result or add one manually.</p>}</div>
      </div>
      <div className="panel">
        <div className="section-heading"><div><p className="eyebrow">Deadline watch</p><h2>Needs attention</h2></div></div>
        {workspace.urgentDeadlines.length ? workspace.urgentDeadlines.map((deadline) => <div key={deadline.id} className="deadline-card"><div><strong>{deadline.collegeName}</strong><p>{deadline.round}</p></div><div className="deadline-date">{deadline.dueDate}</div></div>) : <p className="quiet">No sourced upcoming deadlines yet. Add an official college page to start research.</p>}
      </div>
    </section>
    <section className="panel compact-panel"><div className="section-heading"><div><p className="eyebrow">Guided workflow</p><h2>How CollegeCompass-AI uses your information</h2></div></div><div className="workflow"><span>1. Select goal</span><span>2. Choose collection</span><span>3. Select data scope</span><span>4. Review sourced result</span><span>5. Save tasks</span></div></section>
  </AppShell>;
}

export function Discover() {
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [major, setMajor] = useState("");
  const [degree, setDegree] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [colleges, setColleges] = useState<CollegeCard[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadedCatalogKey, setLoadedCatalogKey] = useState("");
  const [catalogError, setCatalogError] = useState({ key: "", message: "" });
  const [selected, setSelected] = useState<string[]>([]);
  const [saved, setSaved] = useState("");
  const [collectionName, setCollectionName] = useState("My CS shortlist");
  const [destinationId, setDestinationId] = useState("");
  const [collections, setCollections] = useState<Array<{ id: string; name: string }>>([]);
  useEffect(() => { fetch("/api/collections").then((response) => response.ok ? response.json() : { collections: [] }).then((json) => setCollections(json.collections ?? [])).catch(() => undefined); }, []);
  const catalogKey = `${page}:${query.trim()}:${country.trim()}:${city.trim()}:${major.trim()}:${degree}`;
  const loading = loadedCatalogKey !== catalogKey;
  const loadError = catalogError.key === catalogKey ? catalogError.message : "";
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), pageSize: "24" });
    if (query.trim()) params.set("query", query.trim());
    if (country.trim()) params.set("country", country.trim());
    if (city.trim()) params.set("city", city.trim());
    if (major.trim()) params.set("major", major.trim());
    if (degree) params.set("degree", degree);
    fetch(`/api/catalog?${params}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Unable to load the college catalog.");
        return data;
      })
      .then((data) => {
        setColleges((current) => page === 0 ? data.colleges ?? [] : [...current, ...(data.colleges ?? [])]);
        setTotal(data.total ?? 0);
        setHasMore(Boolean(data.hasMore));
        setLoadedCatalogKey(catalogKey);
      })
      .catch((error: unknown) => { if ((error as { name?: string }).name !== "AbortError") { setCatalogError({ key: catalogKey, message: error instanceof Error ? error.message : "Unable to load the college catalog." }); setLoadedCatalogKey(catalogKey); } });
    return () => controller.abort();
  }, [catalogKey, city, country, degree, major, page, query]);
  function updateQuery(value: string) { setQuery(value); setPage(0); }
  function updateCountry(value: string) { setCountry(value); setPage(0); }
  function updateCity(value: string) { setCity(value); setPage(0); }
  function updateMajor(value: string) { setMajor(value); setPage(0); }
  function updateDegree(value: string) { setDegree(value); setPage(0); }
  const toggle = (id: string) => setSelected((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id]);
  async function saveSelection() {
    if (!selected.length) return;
    try {
      let collectionId = destinationId;
      const addingToExistingCollection = Boolean(collectionId);
      if (!collectionId) {
        const collectionResponse = await fetch("/api/collections", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: collectionName, creationMethod: "filter" }) });
        const collectionJson = await collectionResponse.json();
        if (!collectionResponse.ok) throw new Error(collectionJson.error ?? "Unable to create the collection.");
        collectionId = collectionJson.collection.id;
      }
      const itemsResponse = await fetch(`/api/collections/${collectionId}/items`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ collegeIds: selected }) });
      const itemsJson = await itemsResponse.json();
      if (!itemsResponse.ok) throw new Error(itemsJson.error ?? "Unable to add colleges.");
      setSaved(`Your selected colleges were saved to ${addingToExistingCollection ? "the selected College Collection" : "a new College Collection"}.`);
    } catch (error) { setSaved(error instanceof Error ? error.message : "Connect Supabase and sign in to save this collection."); }
  }
  return <AppShell title="Find colleges you can actually work with" eyebrow="Discover">
    <section className="panel filter-panel" aria-label="College search filters"><div className="filter-field"><label htmlFor="discover-search">Search colleges</label><input id="discover-search" value={query} onChange={(event) => updateQuery(event.target.value)} placeholder="College name" /></div><div className="filter-field"><label htmlFor="country">Country</label><input id="country" value={country} onChange={(event) => updateCountry(event.target.value)} placeholder="Any country" /></div><div className="filter-field"><label htmlFor="city">City</label><input id="city" value={city} onChange={(event) => updateCity(event.target.value)} placeholder="Any city" /></div><div className="filter-field"><label htmlFor="major">Major</label><input id="major" value={major} onChange={(event) => updateMajor(event.target.value)} placeholder="e.g. Computer Science" /></div><div className="filter-field"><label htmlFor="degree">Degree</label><select id="degree" value={degree} onChange={(event) => updateDegree(event.target.value)}><option value="">Any degree</option><option value="undergraduate">Undergraduate</option><option value="graduate">Graduate</option></select></div></section>
    <div className="section-heading"><div><p className="eyebrow">College database</p><h2>{loading && page === 0 ? "Loading colleges" : `${total} ${total === 1 ? "college" : "colleges"} to explore`}</h2></div><button className="button" disabled={selected.length === 0} onClick={saveSelection}>Save {selected.length || "selected"} to collection</button></div>
    <section className="panel discover-save"><div><p className="eyebrow">Save selections</p><p className="quiet">Add to an existing College Collection or create a clearly named new one.</p></div><label>Destination<select value={destinationId} onChange={(event) => setDestinationId(event.target.value)}><option value="">Create a new collection</option>{collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.name}</option>)}</select></label>{!destinationId && <label>New collection name<input value={collectionName} onChange={(event) => setCollectionName(event.target.value)} required /></label>}</section>
    {saved && <div className="success-message" role="status">{saved}</div>}
    {loadError ? <div className="notice"><strong>Catalog unavailable</strong><span>{loadError}</span></div> : <><section className="college-grid">{colleges.map((college) => <CollegeResult key={college.id} college={college} selected={selected.includes(college.id)} onToggle={() => toggle(college.id)} />)}</section>{!loading && colleges.length === 0 && <p className="quiet">No colleges match these filters.</p>}{hasMore && <div className="button-row catalog-more"><button className="button secondary" onClick={() => setPage((current) => current + 1)} disabled={loading}>Load more colleges</button></div>}{loading && page > 0 && <p className="quiet">Loading more colleges…</p>}</>}
  </AppShell>;
}

function CollegeResult({ college, selected, onToggle }: { college: CollegeCard; selected: boolean; onToggle: () => void }) {
  return <article className="college-card"><div className="card-top"><span>{college.country}</span><Status value={college.researchStatus ?? "not_researched"} /></div><h3>{college.name}</h3><p>{college.city} · {college.programs?.[0]?.name}</p><p className="quiet">AI can explain the match after official sources are added. This is not an admission prediction.</p><button className={selected ? "button selected" : "button secondary"} onClick={onToggle}>{selected ? "Selected" : "Add to collection"}</button></article>;
}

export function Collections() {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [created, setCreated] = useState<string | null>(null);
  const [collections, setCollections] = useState<Array<{ id: string; name: string; description: string | null; updated_at: string; college_collection_items?: Array<{ count: number }> }>>([]);
  useEffect(() => { fetch("/api/collections").then((response) => response.ok ? response.json() : { collections: [] }).then((json) => setCollections(json.collections ?? [])).catch(() => setCollections([])); }, []);
  async function createCollection(event: FormEvent) { event.preventDefault(); if (!name.trim()) return; try { const response = await fetch("/api/collections", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, creationMethod: "manual" }) }); const json = await response.json(); if (!response.ok) throw new Error(json.error ?? "Unable to create collection."); setCollections((items) => [{ ...json.collection, college_collection_items: [{ count: 0 }] }, ...items]); setCreated(`“${json.collection.name}” was created.`); setShowForm(false); setName(""); } catch (error) { setCreated(error instanceof Error ? error.message : "Sign in to create collections."); } }
  return <AppShell title="College Collections" eyebrow="Your reusable lists">
    <div className="section-heading"><div><p className="eyebrow">Your working database</p><h2>Build lists you will reuse</h2></div><button className="button" onClick={() => setShowForm(true)}>New collection</button></div>
    {showForm && <form className="inline-form panel" onSubmit={createCollection}><label htmlFor="collection-name">Collection name</label><input autoFocus id="collection-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Affordable Europe"/><div className="button-row"><button className="button" type="submit">Create collection</button><button className="text-button" type="button" onClick={() => setShowForm(false)}>Cancel</button></div></form>}
    {created && <div className="success-message">{created}</div>}
    <section className="collection-grid">{collections.length ? collections.map((collection) => <Link key={collection.id} className="collection-card primary" href={`/collections/${collection.id}`}><span className="tag active">active</span><h2>{collection.name}</h2><p>{collection.college_collection_items?.[0]?.count ?? 0} colleges · Updated {new Date(collection.updated_at).toLocaleDateString()}</p><div className="collection-actions"><span>Research</span><span>Requirements</span><span>Fit</span></div></Link>) : <div className="collection-card"><span className="tag">start here</span><h2>Create your first college collection</h2><p>Search the catalog, select colleges, and save only the options you want to compare.</p><Link href="/discover">Find colleges →</Link></div>}</section>
  </AppShell>;
}

export function CollectionDetail({ collectionId }: { collectionId: string }) {
  const router = useRouter();
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceMessage, setSourceMessage] = useState("");
  const [deleteMessage, setDeleteMessage] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [collection, setCollection] = useState<{ id: string; name: string; college_collection_items: Array<{ college_id: string; colleges: CollegeCard | null }> } | null>(null);
  useEffect(() => { fetch(`/api/collections/${collectionId}`).then((response) => response.ok ? response.json() : { collection: null }).then((json) => setCollection(json.collection)).catch(() => setCollection(null)); }, [collectionId]);
  const colleges = collection?.college_collection_items.map((item) => item.colleges).filter((college): college is CollegeCard => Boolean(college)) ?? [];
  async function addSource(event: FormEvent) { event.preventDefault(); if (!sourceUrl) { setSourceMessage("Add an official HTTPS source URL."); return; } if (!colleges[0]) { setSourceMessage("Add at least one college to this collection before researching a source."); return; } try { const response = await fetch("/api/research", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ collectionId, collegeId: colleges[0].id, url: sourceUrl, topics: ["deadlines", "requirements", "language"] }) }); const json = await response.json(); if (!response.ok) throw new Error(json.error ?? "Unable to process the source."); setSourceMessage(`Research saved: ${json.result.requirements.length} requirements and ${json.result.deadlines.length} deadlines extracted with a citation.`); } catch (error) { setSourceMessage(error instanceof Error ? error.message : "Connect Supabase and Featherless before researching sources."); } }
  async function deleteCollection() {
    if (!collection || !window.confirm(`Delete “${collection.name}”? This removes the saved list, but not colleges in the catalog.`)) return;
    setDeleteMessage("");
    setDeleting(true);
    try {
      const response = await fetch(`/api/collections/${collectionId}`, { method: "DELETE" });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Unable to delete the collection.");
      router.push("/collections");
      router.refresh();
    } catch (error) { setDeleteMessage(error instanceof Error ? error.message : "Unable to delete the collection."); setDeleting(false); }
  }
  return <AppShell title={collection?.name ?? "College Collection"} eyebrow="Your saved list">
    <section className="collection-toolbar"><div><Status value="active"/><p>{colleges.length} colleges · Select the collection again in each action to keep context explicit.</p></div><div className="button-row"><Link className="button secondary" href="/research">Research</Link><Link className="button secondary" href="/requirements">Requirements</Link><Link className="button secondary" href="/fit">Fit</Link><Link className="button secondary" href="/iterate">Improve list</Link><Link className="button" href="/tasks">Review tasks</Link><button className="button secondary destructive-button" type="button" onClick={deleteCollection} disabled={!collection || deleting}>{deleting ? "Deleting…" : "Delete collection"}</button></div></section>
    {deleteMessage && <div className="notice"><strong>Unable to delete collection</strong><span>{deleteMessage}</span></div>}
    <section className="two-column wide-left"><div className="panel"><div className="section-heading"><div><p className="eyebrow">Your list</p><h2>Research before deciding</h2></div><Link href="/discover">Add colleges</Link></div><div className="list">{colleges.length ? colleges.map((college) => <div key={college.id} className="list-row"><div className="college-initial">{college.name.slice(0, 1)}</div><div><Link href={`/colleges/${college.id}?collectionId=${collectionId}`}><strong>{college.name}</strong></Link><p>{college.country} · {college.programs?.[0]?.name}</p></div><Status value={college.researchStatus ?? "not_researched"} /></div>) : <p className="quiet">This collection is empty. Add colleges from Discover to begin.</p>}</div></div><div className="panel"><p className="eyebrow">Requirements</p><h2>Personalized checklist</h2><p className="quiet">No fixed checklist is shown here: requirements are displayed only after an official source has been researched and you choose the profile scope to evaluate.</p><Link className="button secondary" href="/requirements">Open sourced checklist</Link></div>
      <aside className="stack"><form className="panel source-form" onSubmit={addSource}><p className="eyebrow">Source-backed research</p><h2>Add an official page</h2><label htmlFor="source-url">HTTPS source URL</label><input id="source-url" type="url" placeholder="https://admissions.example.edu/..." value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} /><p className="quiet">The app validates public URLs, stores provenance, and extracts only supported facts.</p><button className="button" type="submit">Research source</button>{sourceMessage && <p className="form-message">{sourceMessage}</p>}</form><div className="panel"><p className="eyebrow">Ask AI</p><h2>Use this collection safely</h2><p className="quiet">Choose a collection and a data scope before asking. Answers cite stored sources and label inferences.</p><Link className="button secondary" href="/ask">Ask a scoped question</Link></div></aside>
    </section>
  </AppShell>;
}

export function Tasks() {
  const [tasks, setTasks] = useState<WorkspaceSummary["nextTasks"]>([]);
  useEffect(() => {
    fetch("/api/tasks")
      .then((response) => response.ok ? response.json() : { tasks: [] })
      .then((json) => setTasks((json.tasks ?? []).map((task: { id: string; title: string; due_date: string | null; priority: string; status: TaskStatus; colleges?: { name?: string } | null }) => ({
        id: task.id, title: task.title, dueDate: task.due_date, priority: task.priority, status: task.status, collegeName: task.colleges?.name,
      }))))
      .catch(() => setTasks([]));
  }, []);
  const toggle = (id: string) => setTasks((items) => items.map((item) => item.id === id ? { ...item, status: (item.status === "done" ? "todo" : "done") as TaskStatus } : item));
  return <AppShell title="Tasks that move the application forward" eyebrow="Action plan"><section className="panel"><div className="section-heading"><div><p className="eyebrow">Next actions</p><h2>Prioritize what is missing</h2></div><button className="button secondary">New task</button></div><div className="task-list">{tasks.length ? tasks.map((task) => <button key={task.id} className={`task-row ${task.status === "done" ? "completed" : ""}`} onClick={() => toggle(task.id)}><span className="task-check">{task.status === "done" ? "✓" : ""}</span><span><strong>{task.title}</strong><small>{task.collegeName ?? "Profile"}{task.dueDate ? ` · due ${task.dueDate}` : ""}</small></span><Status value={task.priority} /></button>) : <p className="quiet">No saved tasks yet.</p>}</div></section></AppShell>;
}

export function Profile() {
  const [saved, setSaved] = useState(false);
  async function saveProfile(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const form = new FormData(event.currentTarget); try { const response = await fetch("/api/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ graduationYear: form.get("graduationYear"), curriculum: form.get("curriculum"), intendedDegreeLevel: form.get("degree"), intendedMajors: [form.get("major")], citizenships: [], preferredCountries: [] }) }); const json = await response.json(); if (!response.ok) throw new Error(json.error ?? "Unable to save profile."); setSaved(true); } catch { setSaved(false); } }
  return <AppShell title="Profile and data scopes" eyebrow="What the AI may use"><section className="two-column"><form className="panel" onSubmit={saveProfile}><p className="eyebrow">Profile basics</p><h2>Enough context to begin</h2><div className="form-grid"><label>Graduation year<input name="graduationYear" placeholder="e.g. 2027" inputMode="numeric" /></label><label>Curriculum<input name="curriculum" placeholder="e.g. International Baccalaureate" /></label><label>Intended degree<select name="degree" defaultValue="undergraduate"><option value="undergraduate">Undergraduate</option><option value="graduate">Graduate</option></select></label><label>Intended major<input name="major" placeholder="e.g. Computer Science" /></label></div><button className="button" type="submit">Save profile</button>{saved && <p className="form-message">Profile saved securely.</p>}</form><section className="panel"><p className="eyebrow">Active scope</p><h2>Academic fit</h2><p className="quiet">Used for Discover, Requirements, Fit, and scoped questions.</p><div className="scope-list">{PROFILE_SECTIONS.map((section) => <label key={section} className="scope-row"><input type="checkbox" defaultChecked={["identity", "academics", "tests", "preferences"].includes(section)} /><span>{section}</span></label>)}</div><button className="button secondary">Save as data scope</button></section></section></AppShell>;
}

export function Sources() {
  return <AppShell title="Sources and research freshness" eyebrow="Evidence you can inspect"><section className="panel"><div className="section-heading"><div><p className="eyebrow">Research library</p><h2>Facts stay connected to evidence</h2></div><Link className="button" href="/collections">Add official source</Link></div><p className="quiet">Your saved sources will appear here after you research an official college page. A deadline, cost, policy, or requirement remains a sourced fact; AI summaries and fit notes are stored separately with citations.</p></section></AppShell>;
}
