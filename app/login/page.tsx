"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/components/api";

export default function Page() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [f, setF] = useState({ email: "", password: "", workspace: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [who, setWho] = useState<{ role: string; demo: boolean } | null>(null);
  const [sure, setSure] = useState(false);
  useEffect(() => { api<{ role: string; demo: boolean } | null>("/api/session").then(setWho).catch(() => setWho(null)); }, []);
  const run = async (fn: () => Promise<unknown>, done: string) => { setMsg("Working"); try { await fn(); window.location.assign(done); } catch (e) { setMsg((e as Error).message); } };
  return (
    <div className="max-w-lg space-y-6">
      <h1 className="text-3xl">Sign in</h1>
      <p>Your own workspace is private and starts on the Free plan with 2 RFPs a month. To look around first, use the <a className="underline" href="/demo-user">demo</a>.</p>
      {who && !who.demo ? (
        <section className="card space-y-3"><p>You are signed in to your workspace.</p><div className="flex flex-wrap gap-2"><a className="btn" href="/app">Open workspace</a><a className="btn-quiet" href="/api/workspace" download>Export all data</a><button className="btn-quiet" onClick={() => run(() => api("/api/session", {}, "DELETE"), "/login")}>Sign out</button></div>
          {sure ? <div><p>This deletes every RFP, answer and evidence item in your workspace. It cannot be undone. The audit log is kept.</p><div className="mt-2 flex gap-2"><button className="btn" onClick={() => run(() => api("/api/workspace", {}, "DELETE"), "/")}>Delete workspace</button><button className="btn-quiet" onClick={() => setSure(false)}>Cancel</button></div></div> : <button className="btn-quiet" onClick={() => setSure(true)}>Delete workspace</button>}</section>
      ) : (
        <form className="card space-y-4" onSubmit={async (e) => { e.preventDefault(); setMsg("Working"); try { const r = await api<{ confirm?: boolean }>("/api/auth", { mode, ...f }); if (r.confirm) setMsg("Check your email and open the confirmation link. Then sign in here."); else { router.push("/app"); router.refresh(); } } catch (x) { setMsg((x as Error).message); } }}>
          <label className="block font-semibold">Email<input type="email" required autoComplete="email" className="field mt-1" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <label className="block font-semibold">Password, at least 10 characters<input type="password" required minLength={10} autoComplete={mode === "signin" ? "current-password" : "new-password"} className="field mt-1" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
          {mode === "signup" && <label className="block font-semibold">Organisation name<input required maxLength={120} className="field mt-1" value={f.workspace} onChange={(e) => setF({ ...f, workspace: e.target.value })} /></label>}
          <button className="btn w-full">{mode === "signin" ? "Sign in" : "Create workspace"}</button>
          <button type="button" className="min-h-11 cursor-pointer underline" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMsg(null); }}>{mode === "signin" ? "Create a new workspace" : "I already have an account"}</button>
        </form>)}
      {msg && <p role="status" className="card">{msg}</p>}
    </div>
  );
}
