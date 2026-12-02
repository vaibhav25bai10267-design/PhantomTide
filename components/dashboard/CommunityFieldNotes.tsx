"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Note = { id: string; callsign: string; verdict: string; note: string; created_at: string };
const verdictOptions = ["NEEDS FOLLOW-UP", "CONFIRMED ANOMALY", "FALSE POSITIVE"] as const;

export function CommunityFieldNotes({ contactId }: { contactId: string }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [verdict, setVerdict] = useState<(typeof verdictOptions)[number]>(verdictOptions[0]);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(`/api/community?contactId=${encodeURIComponent(contactId)}`, { cache: "no-store", signal });
      const data = await response.json();
      if (response.ok) setNotes(data.notes ?? []);
    } catch { /* Public notes are optional when offline. */ }
  }, [contactId]);
  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort(); }, [load]);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/community", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contactId, verdict, note }), signal: AbortSignal.timeout(6000) });
      const data = await response.json();
      if (response.status === 401) { setMessage("Sign in to add a note."); return; }
      if (!response.ok) throw new Error(data.error ?? "Note could not be saved.");
      setNote(""); setMessage("Field note added."); await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Field note could not be saved."); }
    finally { setBusy(false); }
  }
  return <section className="community-notes"><div className="section-kicker">COMMUNITY CASE NOTES</div><p>Operator observations for this contact. Notes are collaborative context, not verified evidence.</p>
    <form onSubmit={submit}><select aria-label="Field note verdict" value={verdict} onChange={e => setVerdict(e.target.value as typeof verdict)}>{verdictOptions.map(item => <option key={item}>{item}</option>)}</select><textarea value={note} maxLength={500} required placeholder="Add a concise review note…" onChange={e => setNote(e.target.value)}/><button type="submit" disabled={busy || !note.trim()}>{busy ? "SAVING…" : "ADD FIELD NOTE"}</button></form>
    {message && <small role="status">{message} {message === "Sign in to add a note." && <Link href="/login?next=%2Fradar">Sign in</Link>}</small>}
    <div className="community-note-list">{notes.map(item => <article key={item.id}><strong>{item.verdict}</strong><p>{item.note}</p><small>{item.callsign} · {new Date(item.created_at).toLocaleDateString()}</small></article>)}{!notes.length && <small>No operator notes yet.</small>}</div>
  </section>;
}
