"use client";

export default function AppError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <main className="app-error-screen"><span>PHANTOM TIDE / RECOVERY</span><h1>WORKSPACE<br/>INTERRUPTED</h1><p>Your current view hit an unexpected error. Retry to reload the route.</p><button type="button" onClick={() => retry()}>RETRY VIEW</button></main>;
}
