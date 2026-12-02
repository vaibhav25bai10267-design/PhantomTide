"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight } from "lucide-react";

export function CoordinateAudit() {
  const router = useRouter();
  const [value, setValue] = useState("16.90, 72.40");
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parts = value.split(",").map((part) => Number(part.trim()));
    const [lat, lng] = parts;
    if (parts.length !== 2 || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < 6 || lat > 24 || lng < 66 || lng > 96) {
      setError("Enter coordinates within the India EEZ review bounds.");
      return;
    }
    setError("");
    router.push(`/esg?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}`);
  }
  return <form className="footer-audit" onSubmit={submit}>
    <label htmlFor="footer-coordinate">QUICK COORDINATE AUDIT</label>
    <div><input id="footer-coordinate" value={value} onChange={(event) => setValue(event.target.value)} aria-describedby={error ? "coordinate-error" : undefined} aria-invalid={Boolean(error)} placeholder="16.90, 72.40"/><button type="submit" aria-label="Open coordinate audit"><ArrowUpRight size={17}/></button></div>
    <small>LATITUDE, LONGITUDE · INDIA REVIEW AREA</small>
    {error && <span id="coordinate-error" role="alert">{error}</span>}
  </form>;
}
