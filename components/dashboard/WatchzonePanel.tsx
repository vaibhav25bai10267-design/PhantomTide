"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Crosshair, Trash2 } from "lucide-react";

type Zone = { id: string; name: string; lat: number; lng: number; radius_km: number };
export function WatchzonePanel() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [name, setName] = useState("");
  const [lat, setLat] = useState("16.9");
  const [lng, setLng] = useState("72.4");
  const [radius, setRadius] = useState("75");
  const [message, setMessage] = useState("");
  const load = async (signal?: AbortSignal) => { try { const r = await fetch("/api/watchzones", { cache: "no-store", signal }); const d = await r.json(); if (r.ok) setZones(d.watchzones ?? []); else if (r.status === 401) setMessage("Sign in to manage watchzones."); } catch { /* Provider state remains available offline. */ } };
  useEffect(() => { const c = new AbortController(); void load(c.signal); return () => c.abort(); }, []);
  async function save(event: React.FormEvent) { event.preventDefault(); setMessage(""); try { const r = await fetch("/api/watchzones", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, lat: Number(lat), lng: Number(lng), radiusKm: Number(radius) }), signal: AbortSignal.timeout(6000) }); const d = await r.json(); if (!r.ok) throw new Error(r.status === 401 ? "Sign in to save a watchzone." : d.error); setName(""); setMessage("Watchzone saved."); await load(); } catch (e) { setMessage(e instanceof Error ? e.message : "Could not save watchzone."); } }
  async function remove(id: string) { try { const r = await fetch(`/api/watchzones?id=${encodeURIComponent(id)}`, { method: "DELETE", signal: AbortSignal.timeout(6000) }); if (r.ok) setZones(items => items.filter(zone => zone.id !== id)); } catch { setMessage("Could not remove watchzone."); } }
  return <section className="watchzone-panel"><div className="sensor-heading"><span className="sensor-icon"><Crosshair size={15}/></span><div><strong>Saved watchzones</strong><small>Private to your operator account</small></div></div>
    <form onSubmit={save}><input aria-label="Watchzone name" value={name} maxLength={60} required placeholder="Zone name" onChange={e => setName(e.target.value)}/><div className="watchzone-coordinates"><input aria-label="Latitude" type="number" min="6" max="24" step="0.0001" value={lat} onChange={e => setLat(e.target.value)}/><input aria-label="Longitude" type="number" min="66" max="96" step="0.0001" value={lng} onChange={e => setLng(e.target.value)}/></div><div className="watchzone-coordinates"><select aria-label="Radius" value={radius} onChange={e => setRadius(e.target.value)}>{[25,50,75,100,150].map(n => <option key={n} value={n}>{n} km radius</option>)}</select><button type="submit">SAVE ZONE</button></div></form>
    {message && <small role="status">{message} {message.startsWith("Sign in") && <Link href="/login?next=%2Fradar">Sign in</Link>}</small>}
    <div className="watchzone-list">{zones.map(zone => <article key={zone.id}><Link href={`/esg?lat=${zone.lat}&lng=${zone.lng}`}><strong>{zone.name}</strong><small>{zone.lat.toFixed(2)}°N, {zone.lng.toFixed(2)}°E · {zone.radius_km} km</small></Link><button aria-label={`Delete ${zone.name}`} onClick={() => void remove(zone.id)}><Trash2 size={14}/></button></article>)}{!zones.length && <small>No saved zones yet.</small>}</div>
  </section>;
}
