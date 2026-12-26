# PromanBid

PromanBid turns a long RFP into a compliance matrix, grounded draft answers and a submission-ready proposal. Every sentence is traced to a requirement and to proof. It is built for the proposal lead at a small software firm or NGO, who usually also has another full-time job.

**Live:** https://promanbid.vercel.app (no sign-up; start with "Try a sample RFP")

## What it does

1. Scans the text for obligation words at once, without AI.
2. Extracts requirements with their exact source sentence, and puts disqualifiers first.
3. Drafts answers only from the evidence library. Missing proof becomes `[GAP: what is needed, from whom]`.
4. Checks every draft with a second agent and with rules in code.
5. Leaves approval, go or no-go, and submission to a person. It never submits a bid.

The eight feature claims and their last test result are at [/features](https://promanbid.vercel.app/features).

## Set up

Requires Node 20 or newer, a Supabase project and at least one AI provider key.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run migrate
npm run seed
npm run dev
```

| Command | Purpose |
|---|---|
| `npm run verify` | Runs every check against `BASE_URL` (production by default) |
| `node scripts/evals.mjs` | Runs the six AI evaluation cases |
| `node scripts/record.mjs` | Saves the latest real sample outputs for the labelled fallback |

If your network cannot reach `*.vercel.app`, set `VERIFY_IP=76.76.21.21` for the two scripts that call the website.

## Where things are

- `lib/guards.ts`, `lib/text.ts`, `lib/readiness.ts`: rules decided by code
- `lib/ai/`: versioned prompts, output schemas and the single `callModel()` function
- `lib/pipeline.ts`: the agent loop
- `db/`: schema, Row Level Security, audit chain and plan limit
- `docs/`: source of the public pages, evaluation results and test evidence

## Limitations

It reads text only, up to 20,000 characters. It can miss a requirement, so read the original RFP. Real workspaces have one login. There is no payment and no pilot customer yet. See [docs/LIMITATIONS.md](docs/LIMITATIONS.md).

The demo company, buyers and evidence are fictional. AI drafts are not legal or procurement advice.
