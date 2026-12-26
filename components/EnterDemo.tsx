"use client";
import { useState } from "react";
import { api } from "./api";

export function EnterDemo({ role, to, label }: { role: "user" | "admin"; to: string; label: string }) {
  const [state, setState] = useState<string | null>(null);
  return (
    <div>
      <button className="btn text-lg" disabled={state === "busy"} onClick={async () => { setState("busy"); try { await api("/api/session", { role }); window.location.assign(to); } catch (e) { setState((e as Error).message); } }}>{state === "busy" ? "Entering" : label}</button>
      {state && state !== "busy" && <p role="alert" className="mt-2">{state}</p>}
    </div>
  );
}
