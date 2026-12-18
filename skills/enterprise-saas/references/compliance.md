# Compliance packs and control mapping

Load this file for compliance questions, security questionnaires, trust-center work, audits targeting the
Enterprise tier, or whenever discovery switches on a pack (D3/D4 in `discovery.md`).

**Ground rules**
- Nothing here is legal advice. Every regulatory section ends with *confirm with counsel / your auditor*.
- SOC 2 is an attestation **report** from a CPA firm, so never say "SOC 2 compliant". ISO 27001 is a
  **certification** of an ISMS. GDPR is a **law** you comply with. Use the right verb for each.
- A control "exists" only with evidence (CORE-12). Each mapping below names the evidence an auditor will ask for.
- Dates and statuses are tagged `(as of YYYY-MM)`. Re-verify them before putting them in customer-facing text.

## Contents
1. Which packs are on · 2. SOC 2 · 3. GDPR baseline · 4. ISO/IEC 27001 / 27701 · 5. EU pack ·
6. Sector packs · 7. Questionnaires & trust center · 8. Continuous evidence · 9. Dated facts

## 1. Which packs are on

| Pack | On when | Tier it starts to bite |
|---|---|---|
| SOC 2 + GDPR baseline | Always | Controls run from MVP; report at Growth (`modules/security.md`, SOC 2 timing) |
| ISO/IEC 27001 (+ 27701) | EU/APAC enterprise buyers ask for it, or procurement requires certification | Enterprise |
| EU pack | Any EU customer or EU end users (D3) | MVP for Data Act switching and GDPR; AI Act per feature |
| HIPAA | PHI processed (D4) | MVP (BAA before first PHI) |
| PCI DSS | Card data touches your systems (D4) | MVP; design scope out |
| US public sector (FedRAMP, state-level programs) | Federal or state government buyers (D2/D4) | Enterprise; plan a year or more ahead |

## 2. SOC 2 (AICPA Trust Services Criteria)

Scope the **Security** common criteria (CC1–CC9) first. Add **Availability** (A1) when you sell an SLA, and
**Confidentiality** (C1) when buyers send confidential data, which is almost always for B2B. Add Processing Integrity
and Privacy only when buyers ask for them.

| Skill control | TSC (2017 criteria, revised points of focus 2022) | Evidence the auditor asks for |
|---|---|---|
| HG-1 tenant isolation, cross-tenant tests | CC6.1, C1.1 | Isolation test suite results in CI; tenancy ADR |
| HG-2 server-side authz, RBAC | CC6.1, CC6.2, CC6.3 | Permission matrix; authz test results; access-review records |
| HG-3 backups + restore drills | A1.2, A1.3 | Backup config; restore-test logs with measured RPO/RTO |
| HG-4 audit events | CC7.2, CC7.3 | Event catalog; sample events; retention config |
| SSO/MFA for staff, least privilege, quarterly access reviews | CC6.1–CC6.3, CC6.6 | IdP config, MFA enforcement, review sign-offs |
| SCIM / offboarding revokes sessions and keys | CC6.2, CC6.3 | Deprovisioning test; HR-to-IdP offboarding tickets |
| Encryption in transit and at rest, key management | CC6.1, CC6.7 | TLS config, KMS policies, key-rotation records |
| Change management: peer review, CI gates, IaC | CC8.1 | Branch protection, PR approvals, pipeline logs |
| Vulnerability management, SCA, pentest, fix deadlines | CC7.1, CC4.1 | Scanner reports, tickets closed within deadline, pentest report |
| Monitoring, alerting, incident response, postmortems | CC7.2–CC7.5 | Alert catalog, on-call schedule, incident records |
| Risk assessment, threat models, risk register | CC3.1–CC3.4 | `threat-model.md`, `risk-register.md` with review dates |
| Vendor and subprocessor management | CC9.2 | Vendor inventory, DPAs, vendor reviews |
| Business continuity, DR plan and drills | CC9.1, A1.2, A1.3 | `dr-plan.md`, drill logs |
| SLOs, capacity, availability monitoring | A1.1 | SLO dashboards, capacity reviews |
| Data retention and disposal, erasure | C1.1, C1.2 | Retention schedule; deletion ledger; deletion certificates |
| Policies, training, background checks | CC1.x, CC2.x | Policy set, training records |

TSC references are from the 2017 criteria. Confirm the mapping with your auditor before you rely on it.

## 3. GDPR baseline (you are usually a processor for tenant data)

| Duty | Article | What the product and organisation must have |
|---|---|---|
| Processor contract (DPA) | Art. 28 | A standard DPA; a subprocessor list with change notice; audit-cooperation terms |
| Security of processing | Art. 32 | The hard gates plus encryption, access control and tested restores; evidence as in §2 |
| Breach notification | Art. 33 | Processor tells the controller *without undue delay*. Controllers have 72h to tell the authority, so set your contractual notice well inside that |
| Records of processing | Art. 30 | A RoPA / data map (`modules/resilience-data.md`) |
| Data protection by design and default | Art. 25 | Data classification, minimisation, sensible defaults (e.g. AI training off) |
| Erasure and portability support | Art. 17, 20 | Tenant-level and user-level delete and export (CORE-07) |
| DPIA support | Art. 35 | Help controllers' DPIAs: a data-flow description and a security summary |
| International transfers | Ch. V | SCCs (2021) and/or the EU-US Data Privacy Framework, plus a transfer impact assessment. The DPF survived a challenge in the EU General Court in Sept 2025 (as of 2025-09). Re-verify its status. |

*Confirm with counsel.*

## 4. ISO/IEC 27001 / 27701

- ISO/IEC 27001:2022 is the only valid edition; the 2013 transition closed 2025-10-31 (as of 2025-11). Its Annex A
  has 93 controls in four themes: organizational, people, physical, technological.
- Controls with direct product mappings:

| Annex A control | Skill coverage |
|---|---|
| 5.23 Information security for use of cloud services | `modules/devops-sre-orr.md` (landing zone, IaC) |
| 5.19–5.22 Supplier relationships | Subprocessor management (`modules/security.md`) |
| 5.24–5.28 Incident management | `modules/devops-sre-orr.md` (incidents) |
| 5.30 ICT readiness for business continuity | HG-3, `templates/dr-plan.md` |
| 5.34 Privacy and protection of PII | GDPR baseline (§3) |
| 8.2 / 8.3 Privileged access / information access restriction | HG-2, staff console rules |
| 8.5 Secure authentication | `modules/security.md` |
| 8.8 Management of technical vulnerabilities | Fix deadlines, SCA, pentest |
| 8.9 Configuration management | CORE-06, IaC |
| 8.10 Information deletion | Erasure (`modules/resilience-data.md`) |
| 8.12 Data leakage prevention | HG-1, export controls |
| 8.13 Information backup | HG-3 |
| 8.15 / 8.16 Logging / monitoring activities | HG-4, `modules/devops-sre-orr.md` |
| 8.24 Use of cryptography | Key hierarchy |
| 8.25 / 8.28 Secure development life cycle / secure coding | Supply chain, threat modeling, CI gates |
| 8.32 Change management | Peer review, pipelines |

- ISO/IEC 27701 extends 27001 with privacy. Research could not confirm whether a standalone 2025 edition now
  replaces the 2019 extension model **[unverified as of 2026-12]**; check with your certification body.
- ISO/IEC 42001 (AI management system) is increasingly referenced in AI questionnaires. Consider it at Enterprise
  only if buyers ask.

## 5. EU pack

| Law | What it means for a B2B SaaS | Status |
|---|---|---|
| **Data Act, Chapter VI (cloud switching)** | Applies to SaaS since 2025-09-12. The contract must state the switching rights. Customer notice of ≤2 months. A transition period of 30 days, extendable to ≤7 months if technically unfeasible (with notice within 14 working days). ≥30 days for the customer to retrieve data, then deletion. Export in structured, commonly used, machine-readable formats. Open interfaces free of charge. Switching charges only at cost until **2027-01-12** and **banned** after that, including egress tied to switching. | As of 2026-07 (law-firm sources). Exact article numbering and the 30-day text are **[unverified]**. A Digital Omnibus proposal would exempt some providers but is not adopted. |
| **GDPR** | §3 | In force. Digital Omnibus amendments are proposed, not final (as of 2026-12). |
| **AI Act** | Art. 4 AI literacy since 2025-02-02. General-purpose AI obligations since 2025-08-02. **Art. 50 transparency since 2026-08-02**: tell users they are interacting with AI, and mark synthetic content in machine-readable form. Systems placed on the market before that date had until 2026-12-02 for the marking. High-risk duties: **Annex III moved to 2027-12-02, Annex I to 2028-08-02** by the AI Omnibus. | As of 2026-12. The Omnibus regulation number (2026/1744) is from a law-firm source; check it against the Official Journal. |
| **NIS2** | Mostly reaches you through customers' supply-chain clauses: security measures, incident notice, audit rights. If you are directly in scope (e.g. cloud or managed service provider in an in-scope member state): early warning within 24h, notification within 72h, final report within one month. | Transposition is uneven across member states (as of 2026-10). Counts **[unverified]**. |
| **Cyber Resilience Act** | Pure SaaS is generally out of scope. A backend that a product with digital elements needs to work ("remote data processing") is in scope. Reporting of actively exploited vulnerabilities applies from 2026-09-11; most duties from 2027-12-11. | Scope for pure SaaS needs legal review **[unverified]**. |
| **European Accessibility Act** | Applies to consumer-facing services since 2025-06-28. Account-only B2B SaaS is mostly out of scope, unless individuals can sign up without identifying as a business. Public procurement can impose EN 301 549 regardless. | As of 2025-06. |

*Confirm with counsel.*

## 6. Sector packs

- **HIPAA (PHI)**
  - Sign a BAA before the first PHI arrives, and BAAs with every subprocessor that touches PHI (including LLM
    providers).
  - Encryption at rest and in transit, MFA, audit logs with access history, a minimum-necessary access model.
  - The Security Rule overhaul (mandatory encryption and MFA) is still a **proposed** rule. The final rule is
    projected for 2027 (as of 2026-12) — do not describe it as final.
  - Per-tenant keys from Growth.
- **PCI DSS (cards)**
  - Keep card data out of scope with hosted payment pages or iframes and tokenization from your payment provider,
    aiming for the lightest self-assessment questionnaire.
  - Never log a PAN.
  - v4.0.1 is the current standard, and its future-dated requirements became mandatory 2025-03-31 (as of 2025-04).
    Re-verify.
- **US public sector**
  - FedRAMP (including its "20x" modernization started in 2025) and state-level programs require FIPS-validated
    cryptography, US-person support constraints, a separate authorization boundary and continuous monitoring. In
    practice this means a dedicated stamp.
  - Program names and paths are changing (e.g. StateRAMP rebranding) **[unverified as of 2026-12]**.
  - Plan 12 months or more ahead.

*Confirm with counsel / your assessor.*

## 7. Security questionnaires and trust center

- **Questionnaires buyers send:**
  - SIG Lite / SIG Core. The 2026 edition reportedly adds an AI domain and maps to NIST AI RMF and ISO 42001
    **[unverified]**.
  - CSA CAIQ v4.1.
  - CSA AI-CAIQ (AI Controls Matrix v1, 2025-07).
  - Custom spreadsheets.
- **Answer bank** `[Growth]`: keep one maintained answer per control, each with a link to evidence. Pre-fill SIG Lite
  and CAIQ (+ AI-CAIQ if the product has AI features) at `[Enterprise]`.
- **AI questions buyers now ask:**
  - Is customer data used to train models: general models, tenant fine-tunes, or analytics?
  - Model-provider retention and human access.
  - AI subprocessors.
  - An admin kill switch per AI feature.
  - Human-in-the-loop for high-stakes actions.
  - Evidence, not reassurance.
- **Trust center contents:**
  - `[MVP]` A public security page: summary, `security.txt`, disclosure policy.
  - `[Growth]` The SOC 2 report behind an NDA, subprocessor list, DPA, pentest summary, status page link, AI
    data-use statement.
  - `[Enterprise]` ISO certificate if held, accessibility conformance report (ACR), shared-responsibility matrix,
    questionnaire answers, data-residency statement.

## 8. Continuous evidence (start at MVP; it costs little early and a lot later)

Collect these automatically wherever possible. A compliance-automation platform helps at `[Growth]`.

- PR approvals and branch protection.
- CI gate results.
- Infra changes via IaC.
- Access reviews (quarterly).
- MFA coverage.
- Backup and restore logs.
- Vulnerability scan results and fix-deadline adherence.
- Incident records and postmortems.
- Vendor reviews.
- Training completion.
- Onboarding and offboarding records.
- Audit-log retention config.

## 9. Dated facts

- ISO/IEC 27001:2013 certificates invalid after 2025-10-31 (as of 2025-11).
- SOC 2: the AICPA sets no minimum Type II window; about 3 months is the practical floor, and a first report takes
  about 5–12 months end to end (as of 2026-12).
- EU AI Act dates as in §5 (as of 2026-12, after the AI Omnibus).
- EU Data Act Chapter VI applies to SaaS since 2025-09-12; switching charges banned after 2027-01-12 (as of 2026-07).
- CRA reporting from 2026-09-11; full obligations from 2027-12-11 (as of 2026-12).
- HIPAA Security Rule overhaul still proposed; final projected 2027 (as of 2026-12).
- SIG 2026 domain list and AICM v1.1 counts **[unverified]**.
