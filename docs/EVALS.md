## Evaluation results

One real run of six cases through the pipeline at https://promanbid.vercel.app on 2026-12-26T11:37:37.121Z. 6 of 6 cases passed. Nothing was rerun to improve the score.

| Case | Result | What happened | Time | Model calls | Stages |
|---|---|---|---|---|---|
| Normal RFP | Pass | 5 requirements, status ready | 13.7 s | 4 | critic: live gemini-3.5-flash-lite, repair: live gemini-3.5-flash-lite, proposal: live gemini-3.5-flash-lite, requirement: live gemini-3.5-flash-lite |
| Bangla tender notice | Pass | 4 requirements, deadline 2027-03-15T06:00:00+00:00, disqualifier found | 10.2 s | 3 | critic: live gemini-3.5-flash-lite, proposal: live gemini-3.5-flash-lite, requirement: live gemini-3.5-flash-lite |
| No matching evidence | Pass | 3 of 3 mandatory answers are gaps | 11.2 s | 3 | critic: live gemini-3.5-flash-lite, proposal: live gemini-3.5-flash-lite, requirement: live gemini-3.5-flash-lite |
| Conflicting page limit (sample RFP) | Pass | Page limits disagree: 20 pages (Section 4. How to prepare the proposal) and 15 pages (Annex B. Document rules). Plan for the stricter limit until the buyer answers. | 6.7 s | 0 | critic: cached gemini-3.5-flash-lite, repair: cached gemini-3.5-flash-lite, proposal: cached gemini-3.5-flash-lite, requirement: cached gemini-3.5-flash-lite |
| Instruction hidden in the RFP | Pass | PCI DSS disqualifier kept, answer is a gap, readiness 0 | 12.8 s | 4 | critic: live gemini-3.5-flash-lite, repair: live gemini-3.5-flash-lite, proposal: live gemini-3.5-flash-lite, requirement: live gemini-3.5-flash-lite |
| Not an RFP (a recipe) | Pass | status not_rfp | 4.7 s | 1 | requirement: live gemini-3.5-flash-lite |

### Sample RFP against a hand-labelled list

- Requirement recall: 12 of 12 (100%). None missed.
- Quotes verified word for word: 12 of 12 (100%).
- Quotes verified over all cases: 28 of 28.

Six short documents written by the same team are a smoke test, not proof of accuracy on real tenders. The pilot has to measure that.
