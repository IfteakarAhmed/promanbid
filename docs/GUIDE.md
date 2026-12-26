# Documentation

## Finish a bid check in 60 seconds

1. Open the [demo workspace](/app?try=sample) and press **Try sample RFP**. Obligation words are highlighted before any AI runs.
2. Wait for the three stages: requirements, drafts and critic. Each result appears when its stage finishes.
3. Read the red banner. It shows what would disqualify you and quotes the sentence it comes from.
4. Select a row in the matrix to see its source sentence in the RFP.
5. Open an answer. Check the cited evidence, then approve, edit or reject it.
6. Look at the readiness score and the tasks created from gaps. Record go or no-go.
7. Export the proposal. Answers that nobody approved are left out.

**Two more things to try.** Apply the sample addendum to see a moved deadline reopen approved answers. Then edit and approve the data protection answer, open the second sample RFP, and see your wording reused.

## What the labels mean

| Label | Meaning |
|---|---|
| Live AI | A model answered during this request |
| Cached AI result | The same input was answered earlier, so no new call was paid for |
| Recorded AI run | Both providers failed on a sample. You see a real result saved earlier |
| Rule-based fallback | Both providers failed on your own text. Simple rules produced the result |
| Unverified | The quote was not found in the RFP. A person has to check the row |
| Possibly missed | A sentence has an obligation word, but no requirement covers it |
| From your approved answers | The text comes from an answer you edited and approved earlier |

Drafts are AI-generated. They are not legal or procurement advice, they do not guarantee eligibility, and a person must check them against the original RFP before submission.

## Run it yourself

You need Node 20.9 or newer, an empty Supabase project and an API key for at least one supported AI provider.

1. Clone the repository and run `npm install`.
2. Copy `.env.example` to `.env.local` and fill in the values:

| Name | Use |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key |
| `SUPABASE_SECRET_KEY` | Secret key, server only |
| `DATABASE_URL` | Pooler connection string, used by the migration and seed scripts |
| `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` | Primary model |
| `AI_BACKUP_PROVIDER`, `AI_BACKUP_API_KEY`, `AI_BACKUP_MODEL` | Backup model, optional |

3. Run `npm run migrate`, then `npm run seed`.
4. Run `npm run dev` and open `http://localhost:3000`.

## API

All routes use JSON and the session cookie. Writes need the user or admin role.

| Method and path | What it does |
|---|---|
| `POST /api/session` | Starts a demo session for a role |
| `POST /api/rfps` | Creates a case, removes contact details and runs the obligation scan |
| `GET /api/rfps/[id]` | Returns the case with matrix, answers, tasks and readiness |
| `DELETE /api/rfps/[id]` | Deletes the case |
| `POST /api/rfps/[id]/analyse` | Extracts requirements and applies the guards |
| `POST /api/rfps/[id]/draft` | Drafts answers from matched evidence |
| `POST /api/rfps/[id]/critique` | Checks drafts, repairs once and creates tasks |
| `POST /api/rfps/[id]/addendum` | Applies an addendum and reopens changed answers |
| `POST /api/rfps/[id]/review` | Marks matrix rows as reviewed |
| `POST /api/rfps/[id]/baseline` | Saves how long this used to take |
| `POST /api/rfps/[id]/decision` | Records go or no-go with a reason |
| `GET /api/rfps/[id]/export?format=doc` | Downloads the proposal and matrix. Use `csv` for the matrix alone |
| `POST /api/answers/[id]` | `approve`, `edit`, `reject`, `assign`, `comment`, `check` or `proof` |
| `POST /api/tasks/[id]` | Updates a task |
| `GET`, `DELETE /api/memories` | Lists or removes approved answers kept for reuse |
| `GET /api/audit` | Lists audit entries and verifies the chain |
| `POST /api/admin` | Admin actions on the knowledge base and demo |
| `GET`, `DELETE /api/workspace` | Exports or deletes workspace data |
