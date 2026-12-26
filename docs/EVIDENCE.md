## Test evidence

Real output of `scripts/verify.mjs` against https://promanbid.vercel.app, run at 2026-12-26T11:37:54.478Z in 31 seconds. 58 of 58 checks passed.

| Check | Result | Detail |
|---|---|---|
| Route /demo-admin | Pass | HTTP 200 |
| Route /data | Pass | HTTP 200 |
| Route /features | Pass | HTTP 200 |
| Route /presentation | Pass | HTTP 200 |
| Route /security | Pass | HTTP 200 |
| Route / | Pass | HTTP 200 |
| Route /architecture | Pass | HTTP 200 |
| Route /demo-user | Pass | HTTP 200 |
| Route /docs | Pass | HTTP 200 |
| Route /prompt | Pass | HTTP 200 |
| Route /app | Pass | HTTP 200 |
| Route /admin | Pass | HTTP 200 |
| Route /audit | Pass | HTTP 200 |
| Route /pitchdeck | Pass | HTTP 200 |
| A user is refused an admin action | Pass | HTTP 403 |
| A viewer cannot create a case | Pass | HTTP 403 |
| A user is refused another workspace's case | Pass | HTTP 404 |
| No session, no tenant data | Pass | HTTP 401 |
| A forged session cookie is refused | Pass | HTTP 401 |
| Core workflow reaches the human decision | Pass | 4.6 s, requirement stage: cached |
| Buyer, deadline and time zone detected | Pass | 26 Feb 2027 14:00 Copenhagen |
| Annex-only disqualifier is found | Pass | Annex C. Information security |
| Verified quotes really exist in the RFP | Pass | 12 of 12 rows |
| Conflicting page limits are shown with a question | Pass |  |
| Expired certificate is flagged | Pass |  |
| An answer without proof contains [GAP | Pass | [GAP: data protection training descriptions and training records for all project staff, fr |
| Every cited evidence code exists | Pass |  |
| Every draft has a critic verdict | Pass | 1 repaired |
| Critic catches a planted false certificate | Pass | Claims a certificate that the cited evidence does not prove. |
| Critic accepts the unchanged draft | Pass |  |
| Row Level Security: own rows visible, other workspace empty | Pass | asked the database directly as the demo user |
| Row Level Security: user cannot write admin tables, other workspaces or the audit log | Pass | 3 refusals |
| An answer with a gap cannot be approved | Pass |  |
| The public key alone reads nothing | Pass | 42501 |
| Row Level Security is on for every table | Pass |  |
| An unapproved answer is absent from the export | Pass |  |
| Tampering with one entry breaks the chain | Pass | tested in a transaction that was rolled back |
| The Free plan stops the third RFP of the month | Pass | tested in a transaction that was rolled back |
| Owner, comment and approval are saved | Pass |  |
| The approved answer is in the export | Pass |  |
| An edit can be approved | Pass |  |
| The approved edit is reused on a second, similar RFP | Pass | label: From your approved answers |
| Another visitor cannot see that memory or case | Pass |  |
| Readiness stays at or below 49 while a disqualifier is open | Pass | raw 81, shown 49 |
| Gaps became tasks with an owner and a date before the deadline | Pass | Tanvir Alam (Compliance), Tanvir Alam (Compliance) |
| Proof that expires too early is refused | Pass |  |
| Valid proof and approval lift the cap | Pass | now 92 |
| The matrix exports as a file | Pass |  |
| An addendum moves the deadline and reopens the changed answer | Pass | 12 Mar 2027 |
| Proof valid for the old deadline but not the new one is reopened | Pass | insurance, valid to 5 Mar 2027 |
| New audit entries exist | Pass | 56 entries |
| A double click creates one case | Pass |  |
| Pasted text works and an email address is removed | Pass |  |
| Data can be exported and deleted | Pass |  |
| The audit chain verifies | Pass | 103 entries |
| The admin console shows live AI cost | Pass |  |
| The client bundle contains no secret value | Pass | 15 files searched |
| Git history contains no secret value | Pass | 91 tracked files |
