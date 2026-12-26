// Fictional documents. The buyers do not exist.
export const SAMPLE_RFP = `REQUEST FOR PROPOSALS NHAF-2027-04
Title: Clinic Appointment and Follow-up Platform
Issued by: Nordlys Health Access Fund

Section 1. Background
Nordlys Health Access Fund is a small foundation in Copenhagen. We pay for primary care in districts where people travel a long way to see a nurse. Our partner clinics book visits in paper registers. When a register is lost, the follow-up visit is lost with it, and nobody notices until the patient returns in worse health.
We want a web platform where clinic staff can book visits, send reminders and see who missed a follow-up. The first release covers 14 clinics. Most staff will use a shared laptop and an unreliable connection. We expect the work to run for nine months, followed by twelve months of support.

Section 2. Who can bid
2.1 The Bidder must be a legally registered company and shall attach a copy of its registration certificate and current trade licence.
2.2 The Bidder must demonstrate at least three comparable web platform projects completed in the last five years, naming the client and the year for each.
2.3 The Bidder shall provide audited financial statements for its last two financial years.
2.4 The Bidder must hold professional indemnity insurance that is valid on the submission deadline.
Consortium bids are welcome. Experience in the health sector is preferred, but it is not a condition of taking part.

Section 3. What we will score
Proposals that pass the eligibility check are read by three reviewers, who score them out of 100 points. Reviewers read each answer on its own, so a clear short answer helps more than a long one.
3.1 Technical approach (40 points): the proposal must explain how the platform will keep working on an unreliable connection and how data will be synchronised.
3.2 Team (25 points): the proposal must include the CV of a named project manager with at least eight years of experience and the CV of a lead engineer.
3.3 Data protection training (15 points): the proposal must describe the data protection training given to all project staff in the last twelve months and attach the training records.
3.4 Support (20 points): the proposal must set out a support plan for twelve months, with response times for critical faults.

Section 4. How to prepare the proposal
The technical proposal should open with a one-page summary written for a reader who is not an engineer. Diagrams are welcome where they save words.
4.1 The technical proposal must not exceed 20 pages, using A4 paper and a font size of at least 11 points.
Prices are discussed with the highest scoring bidder after the technical review. Please do not place prices in the technical proposal.

Section 5. Submission
5.1 Proposals must be uploaded to the Fund's tender portal no later than 26 February 2027 at 14:00 Copenhagen time (CET).
Questions can be sent through the portal until 5 February 2027. We answer every question in public, without naming the sender. If the Fund issues an addendum, the latest addendum replaces the earlier text.

Section 6. After submission
The Fund aims to tell every bidder the result within six weeks. The chosen bidder is invited to a planning meeting with two clinic managers. Bidders who are not selected can ask for a short written explanation of their score.

Annex A. Description of the partner clinics
The 14 clinics serve between 40 and 120 patients a day. Nine have a wired connection. Five depend on a mobile connection that drops several times a day. Each clinic has one manager, two to four nurses and one person at the front desk. The front desk books visits today, and the nurses write follow-up dates by hand.

Annex B. Document rules
All documents are read on screen by reviewers in two countries. The Fund prints nothing.
B.1 The technical proposal must be a single PDF file in English and shall not exceed 15 pages including diagrams.

Annex C. Information security
The platform will hold names, visit dates and phone numbers of patients. The Fund therefore checks information security before it reads any technical proposal.
C.1 The Bidder must hold an ISO/IEC 27001 certificate that is valid on the submission deadline, and failure to provide it will result in rejection without further evaluation.
The certificate can be issued by any accredited body. A letter saying that certification is in progress does not replace the certificate.

Annex D. Words used in this document
"Platform" means the software described in Section 1 together with its documentation. "Fund" means Nordlys Health Access Fund. "Follow-up" means a visit that a nurse has asked a patient to attend.`;

export const SAMPLE_ADDENDUM = `ADDENDUM No. 1 to NHAF-2027-04
Issued by: Nordlys Health Access Fund

1. The submission deadline is extended. Proposals must be uploaded to the Fund's tender portal no later than 12 March 2027 at 14:00 Copenhagen time (CET).
2. Section 2.2 is replaced by the following text. The Bidder must demonstrate at least four comparable web platform projects completed in the last five years, naming the client and the year for each.`;

export const SAMPLE_RFP_2 = `REQUEST FOR PROPOSALS KCLT-11
Title: Reading Progress Portal for Community Libraries
Issued by: Kestrel Coast Literacy Trust

Section 1. Background
Kestrel Coast Literacy Trust supports 30 community libraries. Volunteers record reading sessions on paper. We want a web portal that shows each child's progress to parents and tutors.

Section 2. Requirements
2.1 The Bidder must demonstrate at least two comparable web platform projects completed in the last five years, naming the client and the year for each.
2.2 The Bidder shall provide audited financial statements for its last two financial years, and failure to provide them will result in rejection.
2.3 Data protection training (20 points): the proposal must describe the data protection training given to all project staff in the last twelve months and attach the training records.
2.4 Support (30 points): the proposal must set out a support plan for twelve months, with response times for critical faults.

Section 3. Submission
3.1 The proposal must not exceed 10 pages and shall be a single PDF file in English.
3.2 Proposals must be received by email no later than 9 April 2027 at 17:00 London time.`;

/** Hand-labelled list for recall: a phrase that only the right source sentence contains. */
export const SAMPLE_LABELS = [
  ["2.1", "legally registered company"], ["2.2", "three comparable web platform"], ["2.3", "audited financial statements"], ["2.4", "professional indemnity insurance"],
  ["3.1", "Technical approach (40 points)"], ["3.2", "Team (25 points)"], ["3.3", "Data protection training (15 points)"], ["3.4", "Support (20 points)"],
  ["4.1", "must not exceed 20 pages"], ["5.1", "uploaded to the Fund's tender portal"], ["B.1", "shall not exceed 15 pages"], ["C.1", "ISO/IEC 27001 certificate"],
] as const;
export const SAMPLES: Record<string, string> = { sample: SAMPLE_RFP, second: SAMPLE_RFP_2 };
