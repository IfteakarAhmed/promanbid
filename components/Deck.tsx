"use client";
import { Children, useCallback, useEffect, useRef, useState } from "react";

export function Deck({ label, children }: { label: string; children: React.ReactNode }) {
  const slides = Children.toArray(children);
  const count = slides.length;
  const [at, setAt] = useState(0);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const go = useCallback((n: number) => setAt((v) => Math.min(count - 1, Math.max(0, v + n))), [count]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest("input, select, textarea, [contenteditable]")) return;
      if (e.key === " " && el?.closest("a, button, summary")) return;
      if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(e.key)) go(1);
      else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) go(-1);
      else if (e.key === "Home") setAt(0);
      else if (e.key === "End") setAt(count - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, go]);

  return (
    <section
      aria-roledescription="slide deck"
      aria-label={label}
      className="flex min-h-[calc(100dvh-8rem)] flex-col"
      onTouchStart={(e) => {
        const t = e.touches[0];
        touch.current = e.target instanceof Element && e.target.closest("input, table") ? null : { x: t.clientX, y: t.clientY };
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - touch.current.x;
        if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(t.clientY - touch.current.y)) go(dx < 0 ? 1 : -1);
        touch.current = null;
      }}
    >
      <div className="flex flex-1 flex-col justify-center">
        {slides.map((s, i) => (
          <div key={i} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${count}`} className={`${i === at ? "block" : "hidden"} max-w-4xl py-6 text-lg sm:text-xl print:block print:break-after-page`}>
            {s}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-line pt-4 print:hidden">
        <button type="button" className="btn-quiet" onClick={() => go(-1)} disabled={at === 0}>Previous</button>
        <p aria-live="polite" className="text-base">Slide {at + 1} of {count}</p>
        <button type="button" className="btn" onClick={() => go(1)} disabled={at === count - 1}>Next</button>
      </div>
    </section>
  );
}

export function Slide({ title, first, children }: { title: string; first?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-5">
      {first ? <h1 className="text-4xl sm:text-6xl">{title}</h1> : <h2 className="text-3xl sm:text-5xl">{title}</h2>}
      {children}
    </div>
  );
}
