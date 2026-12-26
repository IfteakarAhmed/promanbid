import Link from "next/link";

const main = [["/app", "Demo"], ["/features", "Features"], ["/admin", "Admin"], ["/audit", "Audit"], ["/docs", "Docs"]];
const rest = [["/demo-user", "Try as user"], ["/demo-admin", "Try as admin"], ["/data", "Data"], ["/security", "Security"], ["/architecture", "Architecture"], ["/presentation", "Presentation"], ["/pitchdeck", "Pitch deck"], ["/prompt", "Build prompt"], ["/login", "Sign in"]];

export function Header() {
  return (
    <header className="border-b border-line bg-card print:hidden">
      <a href="#main" className="sr-only focus:not-sr-only focus:p-3">Skip to content</a>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 py-2">
        <Link href="/" className="py-2 font-serif text-xl font-bold text-accent">PromanBid</Link>
        <nav aria-label="Main" className="flex flex-wrap gap-x-1">
          {main.map(([h, t]) => <Link key={h} href={h} prefetch={false} className="rounded px-2 py-2.5 font-medium hover:underline">{t}</Link>)}
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-card print:hidden">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <nav aria-label="More pages" className="flex flex-wrap gap-x-4">
          {rest.map(([h, t]) => <Link key={h} href={h} prefetch={false} className="py-2 underline">{t}</Link>)}
        </nav>
        <p className="mt-3 max-w-3xl text-sm text-muted">Drafts are AI-generated. They are not legal or procurement advice, do not guarantee eligibility, and must be checked by a person against the original RFP. The demo workspace uses fictional data.</p>
      </div>
    </footer>
  );
}
