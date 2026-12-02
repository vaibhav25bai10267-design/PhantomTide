"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LogOut, UserRound } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Operator = { callsign: string; rank: string; xp: number };

export function OperatorBadge() {
  const [operator, setOperator] = useState<Operator | null>(null);
  const supabase = getSupabaseBrowserClient();
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    const refresh = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!alive) return;
      if (!user) { setOperator(null); return; }
      const { data } = await supabase.from("profiles").select("callsign,rank,xp").eq("id", user.id).maybeSingle();
      if (alive) setOperator(data ? { callsign: data.callsign, rank: data.rank, xp: data.xp } : { callsign: user.email?.split("@")[0] ?? "OPERATOR", rank: "CADET", xp: 0 });
    };
    void refresh();
    const { data: listener } = supabase.auth.onAuthStateChange(() => { void refresh(); });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, [supabase]);
  if (!supabase) return <Link className="operator-badge" href="/login"><UserRound size={14}/> OPERATOR SIGN IN</Link>;
  if (!operator) return <Link className="operator-badge" href="/login"><UserRound size={14}/> OPERATOR SIGN IN</Link>;
  return <div className="operator-badge signed-in"><span><strong>{operator.callsign}</strong><small>{operator.rank} · {operator.xp} XP</small></span><button type="button" aria-label="Sign out" onClick={() => void supabase.auth.signOut()}><LogOut size={14}/></button></div>;
}
