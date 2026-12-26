# Data and privacy

PromanBid stores what it needs to connect a requirement to its proof, and nothing more. The public demo is for fictional data only.

## Before you paste a document

- **The AI provider sees part of it.** The primary provider is Google Gemini. On a free AI tier, Google may use submitted content to improve its models. Do not paste a real or confidential RFP into the demo.
- **Contact details are removed first.** Email addresses, phone numbers and national ID patterns are replaced at intake, before the text is stored or sent to a model. Pattern matching can miss unusual formats, and it does not remove names.
- **You give consent.** The app asks for consent before it processes a document and records the time.

## Data dictionary

| Table | What it holds | Personal or sensitive content |
|---|---|---|
| `workspaces` | Name, plan, list of teammates | Teammate names |
| `profiles` | Account ID, role, display name | Name; the email address is held by Supabase Auth |
| `rfps` | Redacted RFP text, buyer, deadline, time zone, decision | Anything a user pasted that redaction missed |
| `addenda` | Redacted addendum text and the changes found | As above |
| `requirements` | Type, exact source sentence, location, confidence | Usually none |
| `evidence_items` | Certificates, CV summaries, past projects, issuer, expiry | Staff names and client names |
| `answers`, `answer_versions` | Drafts, edits, cited evidence, critic result | Staff names if cited |
| `approvals`, `comments`, `tasks` | Who decided, what was said, who owns a gap | Names and free text |
| `memories` | Approved edits that can be reused in the same workspace | As in the answer |
| `kb_documents` | Bid practice notes, source, language, version | None |
| `ai_runs` | Agent, prompt version, tokens, time, cost, status, output | The output can repeat RFP text |
| `audit_logs` | Actor, action, target ID, time, hashes | Actor name. RFP text is never written here |

## Sources

- The demo company, Meghna Soft Ltd, its clients, its staff and both buyers are fictional.
- Knowledge base entries come from the product's own bid rules. Entries whose source reads "Sample" have not been verified.
- Model prices come from third-party price trackers and are marked as assumptions.

## What reaches each AI provider

| Sent | Not sent |
|---|---|
| Redacted RFP text, once, to find requirements | Account email, password or session |
| Requirement text and source sentence | Comments, tasks and approvals |
| Matching evidence: code, title, body, issuer, expiry | The rest of the workspace |
| Matching approved answers from the same workspace | Anything from another workspace |
| The most relevant knowledge base entries | Audit log |

Google Gemini receives these fields first. If it fails, Anthropic Claude receives the same fields as the backup. No other AI provider is used.

## Where data is stored

The database is Supabase Postgres in Singapore. The server functions run on Vercel in Singapore (`sin1`). AI requests go to the provider's own service, which may process them in another country. This means data leaves Bangladesh. An organisation that must keep bid data in the country should not use this build for that data.

## How long it is kept

| Data | Kept for |
|---|---|
| Demo case | 24 hours. Older cases are deleted when the next demo session starts, so removal can be later if nobody visits |
| Demo session cookie | 2 hours |
| Real workspace | Until an admin deletes it |
| AI output of a pasted RFP | Erased when that RFP is deleted |
| Audit entries | Kept, because the hash chain breaks if one is removed. They hold IDs, not RFP text |

## Export and delete

- **Export everything:** `GET /api/workspace` returns the workspace as JSON. In the demo it returns only what you added in your session.
- **Delete one case:** use Delete on the case. Its requirements, answers, tasks and comments go with it.
- **Delete approved answers:** open "Your data" on the workspace start page and delete any entry under "From your approved answers".
- **Delete a real workspace:** an admin can erase it. The audit entries stay.
- **Reset the demo:** the reset button removes everything you added in this session.
