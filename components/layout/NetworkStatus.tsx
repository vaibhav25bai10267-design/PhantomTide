"use client";

import { WifiOff } from "lucide-react";
import { useNetworkStatus } from "@/lib/hooks/useNetworkStatus";

export function NetworkStatus() {
  const online = useNetworkStatus();
  if (online) return null;
  return <div className="network-status" role="status" aria-live="polite"><WifiOff size={14}/> OFFLINE — LOCAL QUEUE ACTIVE <span>Reconnect to sync verified scores.</span></div>;
}
