"use client";

export default function ChallengeError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <main className="app-error-screen"><span>PHANTOM INTERCEPT / RECOVERY</span><h1>SIMULATION<br/>PAUSED</h1><p>Recover the session view. A recorded score is only saved after server verification.</p><button type="button" onClick={() => retry()}>RELOAD SIMULATION</button></main>;
}
