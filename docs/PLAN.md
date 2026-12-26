# Plan

**User.** Proposal lead at a 10-80 person software firm or NGO in Dhaka, usually also a project manager.

**Core workflow.** RFP text -> compliance matrix -> evidence matched -> grounded drafts -> critic -> human decision -> gaps become tasks, readiness rescored, export -> time saved and audit recorded.

## Data model
workspaces, profiles, rfps, addenda, requirements, evidence_items, answers, answer_versions, approvals, tasks, comments, memories, kb_documents, ai_runs, audit_logs. Every tenant table has `workspace_id`, timestamps and Row Level Security.

## Routes
`/`, `/app`, `/features`, `/demo-user`, `/demo-admin`, `/admin`, `/audit`, `/data`, `/security`, `/architecture`, `/docs`, `/presentation`, `/pitchdeck`, `/prompt`, plus `/login` for real workspaces.

## Acceptance tests
1. The sample's annex-only disqualifier is found.
2. The certificate that expires before the deadline is flagged.
3. An answer without proof contains `[GAP`.
4. An unapproved answer is absent from the export.
5. An approved edit is reused on a second, similar RFP.
6. Readiness stays at or below 49 while a disqualifier is open.
7. A user is refused an admin action and another workspace's data.
8. The audit chain verifies, and detects tampering.
9. No secret value is in the client bundle or git history.
