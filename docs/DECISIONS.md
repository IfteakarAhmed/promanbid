# Decisions

- Any `.env*` file except `.env.example` is git-ignored, because a stray `.env.local.save` sits in the folder. It was left untouched.
- The `DATABASE_URL` password contains `@`, so scripts split the URL at the last `@` instead of using a strict URL parser.
- This network times out on the default `*.vercel.app` addresses, for other projects too. Checks run from here send the same hostname through Vercel's address 76.76.21.21.
- Demo visitors never receive a Supabase token. The server signs in as a shared demo account per role and keeps each visitor's cases apart by a signed session cookie.
- Emails, phone numbers and ID patterns are removed at intake, before storage, so the stored RFP is exactly what models see and quotes always verify against it.
- Addenda are compared by code, not a model, so they never use the four-call budget.
- Demo cases older than 24 hours are deleted when a new demo session starts.
- Real workspaces have one login in this build. Teammates are named owners, not separate accounts.
- With both AI providers down, the rule-based drafter cites an item only when it covers at least 60% of the distinctive words in the requirement. An early test let a trade licence stand in for a radio licence.
- `/prompt` is stored in a public repository as the brief asks. It holds variable names but no values.
