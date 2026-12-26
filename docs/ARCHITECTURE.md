# Architecture

One Next.js application serves the pages and the API. Postgres holds all state. Models suggest text, while code and people make the decisions.

## System

<div style="overflow-x:auto" tabindex="0" role="group" aria-label="Scrollable diagram">
<svg role="img" aria-label="System diagram: the browser calls a Next.js server on Vercel, which uses Supabase Auth, Postgres and two AI providers" viewBox="0 0 760 350" style="min-width:680px;width:100%;height:auto;font-family:inherit">
<defs><marker id="m1" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#14532d"/></marker></defs>
<rect x="20" y="130" width="150" height="80" rx="6" fill="#fffdf8" stroke="#14532d" stroke-width="1.5"/>
<text x="95" y="166" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">Browser</text>
<text x="95" y="184" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">Phone or laptop</text>
<rect x="275" y="110" width="200" height="120" rx="6" fill="#e4ede2" stroke="#14532d" stroke-width="1.5"/>
<text x="375" y="148" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">Next.js on Vercel</text>
<text x="375" y="166" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">Singapore (sin1)</text>
<text x="375" y="184" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">Role checks, guards,</text>
<text x="375" y="202" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">readiness, export</text>
<rect x="580" y="20" width="160" height="80" rx="6" fill="#fffdf8" stroke="#14532d" stroke-width="1.5"/>
<text x="660" y="56" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">Supabase Auth</text>
<text x="660" y="74" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">Accounts and roles</text>
<rect x="580" y="130" width="160" height="80" rx="6" fill="#fffdf8" stroke="#14532d" stroke-width="1.5"/>
<text x="660" y="157" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">Postgres</text>
<text x="660" y="175" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">Row Level Security</text>
<text x="660" y="193" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">Singapore</text>
<rect x="580" y="240" width="160" height="80" rx="6" fill="#fffdf8" stroke="#14532d" stroke-width="1.5"/>
<text x="660" y="276" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">AI providers</text>
<text x="660" y="294" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">Gemini, then Claude</text>
<path d="M170 170H273" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m1)"/>
<text x="221" y="160" text-anchor="middle" font-size="12" fill="#1d2521">JSON, cookie</text>
<path d="M475 130H525V60H578" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m1)"/>
<text x="515" y="50" text-anchor="middle" font-size="12" fill="#1d2521">sign-in</text>
<path d="M475 170H578" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m1)"/>
<text x="527" y="162" text-anchor="middle" font-size="12" fill="#1d2521">as the user</text>
<path d="M475 210H525V280H578" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m1)"/>
<text x="515" y="300" text-anchor="middle" font-size="12" fill="#1d2521">redacted text</text>
</svg>
</div>

The secret database key is used only for seeding, demo sessions, rate limits and audit writes. All other reads and writes use the account's own permissions. Demo visitors use a shared demo account that stays on the server.

## Agents and the loop

<div style="overflow-x:auto" tabindex="0" role="group" aria-label="Scrollable diagram">
<svg role="img" aria-label="Agent loop: requirement agent, guards, proposal agent, critic, at most one repair, human decision, then answer memory" viewBox="0 0 760 430" style="min-width:700px;width:100%;height:auto;font-family:inherit">
<defs><marker id="m2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#14532d"/></marker></defs>
<rect x="20" y="30" width="150" height="70" rx="6" fill="#fffdf8" stroke="#14532d" stroke-width="1.5"/>
<text x="95" y="61" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">1. Requirement</text>
<text x="95" y="79" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">agent</text>
<rect x="215" y="30" width="150" height="70" rx="6" fill="#e4ede2" stroke="#14532d" stroke-width="1.5"/>
<text x="290" y="61" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">Guards in code</text>
<text x="290" y="79" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">quote, scan, conflicts</text>
<rect x="410" y="30" width="150" height="70" rx="6" fill="#fffdf8" stroke="#14532d" stroke-width="1.5"/>
<text x="485" y="61" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">2. Proposal agent</text>
<text x="485" y="79" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">evidence or GAP</text>
<rect x="600" y="30" width="140" height="70" rx="6" fill="#fffdf8" stroke="#14532d" stroke-width="1.5"/>
<text x="670" y="61" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">3. Critic agent</text>
<text x="670" y="79" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">pass or fail</text>
<path d="M170 65H213" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m2)"/>
<path d="M365 65H408" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m2)"/>
<path d="M560 65H598" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m2)"/>
<rect x="410" y="170" width="150" height="60" rx="6" fill="#fffdf8" stroke="#14532d" stroke-width="1.5"/>
<text x="485" y="196" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">One repair</text>
<text x="485" y="214" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">only if it fails</text>
<path d="M635 100V200H562" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m2)"/>
<text x="625" y="150" text-anchor="end" font-size="12" fill="#1d2521">fail</text>
<rect x="600" y="280" width="140" height="70" rx="6" fill="#14532d" stroke="#14532d" stroke-width="1.5"/>
<text x="670" y="311" text-anchor="middle" font-size="14" font-weight="700" fill="#ffffff">Human decision</text>
<text x="670" y="329" text-anchor="middle" font-size="12" font-weight="400" fill="#ffffff">approve, edit, reject</text>
<path d="M705 100V278" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m2)"/>
<text x="713" y="195" text-anchor="start" font-size="12" fill="#1d2521">pass</text>
<path d="M485 230V300H598" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m2)"/>
<text x="540" y="290" text-anchor="middle" font-size="12" fill="#1d2521">rechecked</text>
<rect x="215" y="280" width="150" height="70" rx="6" fill="#fffdf8" stroke="#14532d" stroke-width="1.5"/>
<text x="290" y="311" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">Answer memory</text>
<text x="290" y="329" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">approved edits</text>
<path d="M670 350V395H290V352" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m2)"/>
<text x="480" y="387" text-anchor="middle" font-size="12" fill="#1d2521">edited and approved</text>
<path d="M290 280V135H450V102" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m2)"/>
<text x="370" y="127" text-anchor="middle" font-size="12" fill="#1d2521">next similar RFP</text>
</svg>
</div>

- **Budget.** A case uses at most four model responses: requirements, drafts, critic and one repair. A provider error that returns no result is not counted.
- **Stop conditions.** The critic passes, one repair has been used, or the budget is reached. After that a person decides, with the reason shown.
- **What code decides.** Whether the quote exists in the RFP, whether cited evidence exists, whether it is valid on the deadline, which obligation sentences were missed, and the readiness score.
- **Failure.** Gemini is tried first, then Claude. If both fail, a sample shows a labelled recorded run and other text gets a labelled rule-based result.
- **Memory.** Only a person's approved edits are kept. They stay in the workspace, and a user can view and delete them.

## Data flow

<div style="overflow-x:auto" tabindex="0" role="group" aria-label="Scrollable diagram">
<svg role="img" aria-label="Data flow: RFP text becomes a matrix, evidence becomes drafts, a person approves, and an open disqualifier caps readiness before export" viewBox="0 0 760 440" style="min-width:700px;width:100%;height:auto;font-family:inherit">
<defs><marker id="m3" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#14532d"/></marker></defs>
<rect x="20" y="30" width="150" height="70" rx="6" fill="#fffdf8" stroke="#14532d" stroke-width="1.5"/>
<text x="95" y="61" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">RFP text</text>
<text x="95" y="79" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">pasted or .txt</text>
<rect x="215" y="30" width="150" height="70" rx="6" fill="#e4ede2" stroke="#14532d" stroke-width="1.5"/>
<text x="290" y="61" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">Redact</text>
<text x="290" y="79" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">email, phone, ID</text>
<rect x="410" y="30" width="150" height="70" rx="6" fill="#e4ede2" stroke="#14532d" stroke-width="1.5"/>
<text x="485" y="61" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">Obligation scan</text>
<text x="485" y="79" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">before any AI</text>
<rect x="600" y="30" width="140" height="70" rx="6" fill="#fffdf8" stroke="#14532d" stroke-width="1.5"/>
<text x="670" y="61" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">Matrix</text>
<text x="670" y="79" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">quote and location</text>
<path d="M170 65H213" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m3)"/>
<path d="M365 65H408" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m3)"/>
<path d="M560 65H598" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m3)"/>
<rect x="20" y="185" width="150" height="70" rx="6" fill="#fffdf8" stroke="#14532d" stroke-width="1.5"/>
<text x="95" y="216" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">Evidence library</text>
<text x="95" y="234" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">issuer and expiry</text>
<rect x="215" y="185" width="150" height="70" rx="6" fill="#e4ede2" stroke="#14532d" stroke-width="1.5"/>
<text x="290" y="216" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">Match</text>
<text x="290" y="234" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">top items per row</text>
<rect x="410" y="185" width="150" height="70" rx="6" fill="#fffdf8" stroke="#14532d" stroke-width="1.5"/>
<text x="485" y="216" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">Drafts</text>
<text x="485" y="234" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">cited, or a GAP</text>
<rect x="600" y="185" width="140" height="70" rx="6" fill="#14532d" stroke="#14532d" stroke-width="1.5"/>
<text x="670" y="225" text-anchor="middle" font-size="14" font-weight="700" fill="#ffffff">Human approval</text>
<path d="M170 220H213" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m3)"/>
<path d="M365 220H408" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m3)"/>
<path d="M560 220H598" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m3)"/>
<path d="M670 100V142H290V183" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m3)"/>
<text x="480" y="134" text-anchor="middle" font-size="12" fill="#1d2521">requirements</text>
<rect x="20" y="340" width="150" height="70" rx="6" fill="#fffdf8" stroke="#14532d" stroke-width="1.5"/>
<text x="95" y="371" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">Tasks</text>
<text x="95" y="389" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">owner, due date</text>
<rect x="215" y="340" width="150" height="70" rx="6" fill="#fbe9e6" stroke="#b3201d" stroke-width="1.5"/>
<text x="290" y="371" text-anchor="middle" font-size="14" font-weight="700" fill="#b3201d">Open disqualifier</text>
<text x="290" y="389" text-anchor="middle" font-size="12" font-weight="400" fill="#b3201d">caps the score at 49</text>
<rect x="410" y="340" width="150" height="70" rx="6" fill="#e4ede2" stroke="#14532d" stroke-width="1.5"/>
<text x="485" y="371" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">Readiness</text>
<text x="485" y="389" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">calculated in code</text>
<rect x="600" y="340" width="140" height="70" rx="6" fill="#fffdf8" stroke="#14532d" stroke-width="1.5"/>
<text x="670" y="371" text-anchor="middle" font-size="14" font-weight="700" fill="#1d2521">Export</text>
<text x="670" y="389" text-anchor="middle" font-size="12" font-weight="400" fill="#1d2521">approved only</text>
<path d="M430 255V297H95V338" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m3)"/>
<text x="262" y="289" text-anchor="middle" font-size="12" fill="#1d2521">gaps</text>
<path d="M630 255V297H485V338" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m3)"/>
<text x="560" y="289" text-anchor="middle" font-size="12" fill="#1d2521">approvals</text>
<path d="M700 255V338" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m3)"/>
<path d="M365 375H408" fill="none" stroke="#14532d" stroke-width="1.8" marker-end="url(#m3)"/>
</svg>
</div>

A disqualifier is open until its answer is approved, has no gap and cites no expired evidence. An addendum can reopen it.

## What changes as usage grows

| Users | What changes |
|---|---|
| 100 | Nothing in the design. One function region and one small database. Move to paid AI and database tiers, and set up backups and alerts |
| 10,000 | Move the AI stages to a queue. Add read replicas for lists, account invitations and per-workspace spend limits |
| 1,000,000 | Partition `requirements`, `answers`, `ai_runs` and `audit_logs` by workspace. Run regional databases for data residency, negotiate AI capacity, and archive closed bids to object storage |

## Scale path

- Every stage is a separate request keyed by RFP ID, and the database decides who may start it. A queue worker can call the same stage without a schema change.
- A long RFP can be split by section, with rows merged by reference. This build does not do that and limits a document to 20,000 characters.
- List queries are indexed by `workspace_id`.
- Buyer rules and knowledge base entries are data. A new country needs reviewed content, not new code.
