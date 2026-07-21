# Tarot Journal App Product Decision Register

> Status: **ACTIVE — individual decision status governs**
> Governed by: [`docs/PROJECT_GOVERNANCE.md`](./PROJECT_GOVERNANCE.md)
> Audit basis: repository implementation and design documents inspected on 2026-07-16
> Purpose: resolve product conflicts and record the authority used to prepare Product Brief V2 and future Information Architecture V2 work.

## 1. Authority and usage

This document is a decision register, not an approved product specification.

- A decision remains **PENDING** until the Product Owner explicitly approves an option. Approved decisions are recorded individually below; approval of one decision does not approve any other decision.
- A recommended option is a recommendation only. It must not be treated as approval or implementation authority.
- Existing approved documents, Frozen Decisions, application behavior, or database behavior must not be silently changed to match a recommendation in this file.
- When a decision is approved, record the selected option, approval date, and affected documents before preparing replacement documentation.
- If the Product Owner selects an option other than the recommendation, that selection becomes the decision; this document must preserve the alternatives and reasoning for traceability.

## 2. Decision summary

Priority describes product importance. Decision wave describes when the Product Owner intends to review the item. These are separate dimensions: a Medium-priority item may still be intentionally deferred to a later decision wave.

| ID     | Decision                                                    | Priority   | Decision wave | Status                  | Blocks                                    |
| ------ | ----------------------------------------------------------- | ---------- | ------------- | ----------------------- | ----------------------------------------- |
| PD-001 | Current product phase and primary value loop                | Critical   | Now           | **APPROVED — Option 3** | Product Brief V2, roadmap                 |
| PD-002 | Role of the immersive in-app draw experience                | Critical   | Now           | **APPROVED — Option 3** | Product Brief V2, IA V2                   |
| PD-003 | Relationship between in-app drawing and physical-card entry | Critical   | Now           | **APPROVED — Option 2** | Product Brief V2, IA V2                   |
| PD-004 | Whether a fixed question is required for every Reading      | Critical   | Now           | **APPROVED — Option 3** | Product model, IA V2, database wording    |
| PD-005 | Fixed-question management lifecycle                         | Unassigned | Unassigned    | PENDING                 | IA V2, UX consistency                     |
| PD-006 | Topic lifecycle: archive, permanent deletion, or both       | High       | Second        | PENDING                 | IA V2, deletion UX                        |
| PD-007 | Maximum number of cards in a persisted Reading              | High       | Second        | PENDING                 | Product scope, IA V2                      |
| PD-008 | Official top-level navigation model                         | High       | Second        | PENDING                 | IA V2                                     |
| PD-009 | Role of Home in the product hierarchy                       | High       | Second        | PENDING                 | IA V2                                     |
| PD-010 | Scope of Insights and same-question statistics              | High       | Second        | PENDING                 | Product Brief V2, IA V2                   |
| PD-011 | Follow-Up as part of the core product loop                  | Medium     | Later         | PENDING                 | Product Brief V2, IA V2                   |
| PD-012 | Weekly and monthly Reviews as a core or secondary feature   | Medium     | Later         | PENDING                 | Product Brief V2, IA V2                   |
| PD-013 | Meaning of Follow-Up scheduling without notifications       | Low        | Later         | PENDING                 | UX copy, roadmap                          |
| PD-014 | Status and product meaning of dual reversal                 | Future     | Later         | PENDING                 | Product Brief V2, progression review      |
| PD-015 | Whether the progression system enters the approved roadmap  | Future     | Later         | PENDING                 | Product Brief V2, progression documents   |
| PD-016 | Boundary between private summary sharing and Community      | Future     | Later         | PENDING                 | Product Brief V2, privacy design          |
| PD-017 | AI product boundary and roadmap status                      | Future     | Later         | PENDING                 | Product Brief V2                          |
| PD-018 | Community roadmap status                                    | Future     | Later         | PENDING                 | Product Brief V2, future community design |
| PD-019 | Import Assistant status in the product scope                | Medium     | Later         | **APPROVED — Option 2** | Product Brief V2, IA V2                   |
| PD-020 | First-use onboarding requirements and allowed skips         | Medium     | Later         | PENDING                 | IA V2, activation definition              |
| PD-021 | Primary reflection loop                                     | Critical   | Now           | **APPROVED — Option 3** | Product Brief V2, IA V2                   |

## 3. Pending product decisions

### PD-001 — Current product phase and primary value loop

**Decision status:** **APPROVED — Option 3**

**Current situation**

`PRODUCT_BRIEF.md` describes a demand-validation MVP centered on creating a Topic, reusing a fixed question, manually recording physical cards, adding later feedback, and viewing same-question history and basic statistics. The repository now also contains in-app drawing, persistent DrawSessions, Follow-Ups, weekly/monthly Reviews, global Insights, imports, question tags, and a complete visual draw experience.

**Why it is now inconsistent**

The implemented product is no longer accurately described as a minimal physical-card recording experiment, but no approved document defines the expanded product loop or its current phase.

**Available options**

1. Keep the original validation MVP as the official product scope and classify the additional implemented capabilities as experiments.
2. Approve an expanded core loop that includes drawing, recording, Follow-Up, Review, and Insights.
3. Define a layered product: a small mandatory journal core plus optional draw and reflection modules.

**Advantages**

- Option 1 preserves the original hypothesis and makes scope evaluation simple.
- Option 2 matches the breadth of the current implementation.
- Option 3 preserves a clear journal identity while acknowledging multiple valid user paths.

**Disadvantages**

- Option 1 leaves much of the repository outside the approved product direction.
- Option 2 risks making the product promise too broad and obscuring the shortest value path.
- Option 3 requires explicit rules about which capabilities are core, optional, and future.

**Recommended option**

Recommend **Option 3**: retain a compact journal-and-reflection core, with physical entry and in-app drawing as optional ways to create evidence for the same long-term record. The exact core loop must still be approved.

**Approval record**

- Selected option: **Option 3 — layered product with a journal core and optional draw/reflection modules**
- Approved by: **Product Owner**
- Approval date: **2026-07-16**
- Affected documents: `PRODUCT_BRIEF.md`, `INFORMATION_ARCHITECTURE.md`

### PD-002 — Role of the immersive in-app draw experience

**Decision status:** **APPROVED — Option 3**

**Current situation**

The Product Brief explicitly excludes app-based random draws, draw animation, and an immersive table. The repository contains mode selection, question preparation, hidden-deck interaction, single-card and three-card draws, a free table, reveal behavior, table placement, pinch zoom, DrawSession history, and original-draw traceability.

**Why it is now inconsistent**

The implementation treats drawing as a substantial product surface, while the approved product baseline says it is outside MVP scope.

**Available options**

1. Treat immersive drawing as an experimental secondary feature.
2. Promote immersive drawing to a core product pillar equal to journaling and reflection.
3. Keep journaling as the product pillar and define drawing as one optional capture method feeding the journal.

**Advantages**

- Option 1 protects the original validation scope.
- Option 2 gives the implemented experience strong product visibility.
- Option 3 keeps the app differentiated as a long-term journal rather than a single-draw app.

**Disadvantages**

- Option 1 may understate a large, polished part of the product.
- Option 2 may shift the product toward the crowded one-off tarot app category.
- Option 3 requires UX discipline so the draw experience does not dominate Home or onboarding.

**Recommended option**

Recommend **Option 3**: approve immersive drawing as an optional input path that produces a traceable DrawSession and may lead to a Reading, without replacing long-term journaling as the primary product identity.

**Approval record**

- Selected option: **Option 3 — journaling remains the product pillar; immersive drawing is an optional capture method feeding the journal**
- Approved by: **Product Owner**
- Approval date: **2026-07-16**
- Affected documents: `PRODUCT_BRIEF.md`, `INFORMATION_ARCHITECTURE.md`

### PD-003 — Relationship between in-app drawing and physical-card entry

**Decision status:** **APPROVED — Option 2**

**Current situation**

The original product is centered on physical-card entry. The application now supports both manually entered cards and app-drawn cards through the same Reading model, with `source` and DrawSession provenance distinguishing them.

**Why it is now inconsistent**

No approved product document defines whether these paths are equal, whether one is preferred, or how they should be presented without creating two competing products.

**Available options**

1. Keep physical-card entry primary and app drawing secondary.
2. Give both paths equal status everywhere.
3. Let users choose a preferred path during onboarding or Settings.

**Advantages**

- Option 1 preserves the original target-user focus.
- Option 2 avoids implying that one source is more legitimate.
- Option 3 can reduce repeated choice friction for established users.

**Disadvantages**

- Option 1 may make the immersive draw investment difficult to discover.
- Option 2 creates more competing calls to action.
- Option 3 adds preference and onboarding complexity before the core behavior is fully validated.

**Recommended option**

The original recommendation was **Option 1** for product positioning. The Product Owner explicitly rejected that recommendation and approved **Option 2**, because physical-card entry and the substantially developed digital draw experience should have equal product status. Neither path receives stronger truth or accuracy claims.

**Approval record**

- Selected option: **Option 2 — physical-card entry and in-app drawing have equal product status**
- Approved by: **Product Owner**
- Approval date: **2026-07-16**
- Affected documents: `PRODUCT_BRIEF.md`, `INFORMATION_ARCHITECTURE.md`

### PD-004 — Whether a fixed question is required for every Reading

**Decision status:** **APPROVED — Option 3**

**Current situation**

The original product hierarchy requires `Topic → fixed question → repeated Readings`. The current Reading model allows a Topic with either a fixed question template or a temporary question. Draw and manual-entry flows can therefore create Readings without a fixed template.

**Why it is now inconsistent**

The fixed-question structure is described as the foundation of comparison, but current behavior treats it as optional. This changes both the product model and what statistics can reliably compare.

**Available options**

1. Require a fixed question for every completed Reading.
2. Keep fixed questions optional and allow temporary questions.
3. Allow temporary questions, but explicitly distinguish reusable tracking Readings from one-off Readings.

**Advantages**

- Option 1 maximizes same-question comparability.
- Option 2 reduces setup friction and supports spontaneous journaling.
- Option 3 preserves flexible capture while making the long-term tracking value visible.

**Disadvantages**

- Option 1 adds friction and blocks spontaneous use.
- Option 2 weakens the original differentiator and can produce fragmented history.
- Option 3 introduces an additional user-visible distinction that must remain simple.

**Recommended option**

Recommend **Option 3**: allow temporary questions but present conversion or reuse as an optional path into long-term tracking. Do not silently classify similar question text as the same fixed question.

**Approval record**

- Selected option: **Option 3 — temporary questions remain available and are explicitly distinguished from reusable fixed-question tracking**
- Approved by: **Product Owner**
- Approval date: **2026-07-16**
- Affected documents: `PRODUCT_BRIEF.md`, `INFORMATION_ARCHITECTURE.md`, `DATABASE_DESIGN.md`

### PD-005 — Fixed-question management lifecycle

**Decision status:** PENDING — waiting for Product Owner approval

**Current situation**

The Information Architecture specifies full create, edit, deactivate, reactivate, and history behavior, with no permanent deletion. Repository contracts support create, update, active-state changes, ordering, and deletion. The dedicated new-question route is currently a placeholder, while a Home modal supports a narrower Today Question workflow.

**Why it is now inconsistent**

The product requires fixed questions for its strongest comparison use case, but the approved lifecycle, current repository capabilities, and visible management UX do not match.

**Available options**

1. Implement the originally documented lifecycle: create, edit, deactivate/reactivate, no permanent deletion.
2. Allow permanent deletion when no Reading history depends on the question.
3. Allow permanent deletion at any time while preserving historical question snapshots.

**Advantages**

- Option 1 minimizes accidental loss and keeps history understandable.
- Option 2 permits cleanup without damaging history.
- Option 3 gives users maximum control over their templates.

**Disadvantages**

- Option 1 can leave unwanted inactive templates in the account.
- Option 2 needs a clear dependency check and different behavior for used versus unused questions.
- Option 3 can make historical grouping and same-question statistics confusing even when snapshots survive.

**Recommended option**

Recommend **Option 2**: allow permanent deletion only for unused templates; used templates should be deactivated while their history remains traceable. This is not approved behavior until the Product Owner decides.

**Approval record**

- Selected option: _Not approved_
- Approved by: _Pending Product Owner_
- Approval date: _Pending_
- Affected documents: `INFORMATION_ARCHITECTURE.md`, future fixed-question UX specification

### PD-006 — Topic lifecycle: archive, permanent deletion, or both

**Decision status:** PENDING — waiting for Product Owner approval

**Current situation**

The Information Architecture says Topics cannot be permanently deleted and should instead be archived and restored. The current Topic detail screen supports permanent deletion with a destructive confirmation and cascades through questions, Readings, cards, Follow-Ups, and other dependent data. No complete archived-Topic route is currently present.

**Why it is now inconsistent**

The intended safety model and actual destructive behavior are opposites. This affects privacy, recovery expectations, statistics, and the meaning of historical records.

**Available options**

1. Archive and restore only; no permanent deletion in normal product UI.
2. Archive by default, with permanent deletion available through a separate high-friction flow.
3. Keep direct permanent deletion as the primary removal behavior.

**Advantages**

- Option 1 provides the strongest protection against accidental loss.
- Option 2 balances recoverability with user control and privacy deletion needs.
- Option 3 is simple and matches current implementation.

**Disadvantages**

- Option 1 may not satisfy users who want selective permanent erasure.
- Option 2 requires an archive surface and carefully specified cascade messaging.
- Option 3 conflicts with the long-term journal model and carries the highest accidental-loss risk.

**Recommended option**

Recommend **Option 2**: archive as the normal lifecycle action, with permanent deletion separated into an explicit privacy/destructive flow. The exact retention and cascade rules require approval.

**Approval record**

- Selected option: _Not approved_
- Approved by: _Pending Product Owner_
- Approval date: _Pending_
- Affected documents: `PRODUCT_BRIEF.md`, `INFORMATION_ARCHITECTURE.md`, privacy documentation

### PD-007 — Maximum number of cards in a persisted Reading

**Decision status:** PENDING — waiting for Product Owner approval

**Current situation**

The Information Architecture states that a Reading can contain any number of cards with no hard limit. Current Reading validation, Open Spread resolution, DrawEngine, editor behavior, and Supabase validation use a 1–10 card boundary. The free-table interaction can visually suggest a less constrained space.

**Why it is now inconsistent**

The documented promise, interaction affordance, and persistence boundary do not express one product rule.

**Available options**

1. Approve a maximum of 10 cards for all persisted Readings.
2. Remove the product-level limit and support up to the full 78-card deck.
3. Use different limits for structured spreads and the free table.

**Advantages**

- Option 1 matches most current validation and keeps mobile editing manageable.
- Option 2 supports advanced users and complex spreads.
- Option 3 allows a controlled default while preserving an advanced workspace.

**Disadvantages**

- Option 1 excludes larger traditional spreads.
- Option 2 materially increases interaction, validation, performance, and review complexity.
- Option 3 introduces different persistence rules that users must understand.

**Recommended option**

Recommend **Option 1** for the current product phase, with larger spreads treated as a separately approved future requirement rather than an implied promise.

**Approval record**

- Selected option: _Not approved_
- Approved by: _Pending Product Owner_
- Approval date: _Pending_
- Affected documents: `PRODUCT_BRIEF.md`, `INFORMATION_ARCHITECTURE.md`

### PD-008 — Official top-level navigation model

**Decision status:** PENDING — waiting for Product Owner approval

**Current situation**

The Information Architecture specifies three top-level entries: Topics, a central Record action, and Review; Settings is reached from a header. The current application uses four tabs: Home, Topics, Insights, and Settings. Drawing and manual entry are opened from Home or contextual routes.

**Why it is now inconsistent**

There is no approved source explaining whether the four-tab implementation is the intended product navigation or an implementation-stage arrangement.

**Available options**

1. Restore the documented three-entry navigation.
2. Approve the current four-tab navigation.
3. Design a new navigation model after the core loop decisions are approved.

**Advantages**

- Option 1 preserves the original IA and emphasizes Topics.
- Option 2 documents what users currently see and avoids unnecessary navigation change.
- Option 3 allows navigation to follow the approved product hierarchy rather than precedent alone.

**Disadvantages**

- Option 1 would demote implemented Home and Insights behavior.
- Option 2 may preserve navigation that was never product-reviewed.
- Option 3 delays IA V2 and may eventually require implementation change.

**Recommended option**

Recommend **Option 3**. Do not redesign navigation in this decision register; approve the core product roles first, then evaluate whether the current four-tab model expresses them correctly.

**Approval record**

- Selected option: _Not approved_
- Approved by: _Pending Product Owner_
- Approval date: _Pending_
- Affected documents: `INFORMATION_ARCHITECTURE.md`

### PD-009 — Role of Home in the product hierarchy

**Decision status:** PENDING — waiting for Product Owner approval

**Current situation**

The original IA explicitly avoids a separate Home because it considers Topics the product center. The current Home aggregates today's Reading, draw and manual-entry actions, recent Reading, due Follow-Ups, today's fixed questions, and Topic summaries.

**Why it is now inconsistent**

Home has become a major orchestration surface without an approved product definition. It can either shorten the daily loop or weaken the Topic-centered mental model.

**Available options**

1. Remove Home as a top-level destination and return to Topics as the default.
2. Approve Home as the daily action and continuation dashboard.
3. Keep Home but limit it to a small set of resumable actions rather than a complete product overview.

**Advantages**

- Option 1 reinforces long-term organization.
- Option 2 supports quick daily use and surfaces due work.
- Option 3 reduces competition while retaining a useful landing page.

**Disadvantages**

- Option 1 makes daily actions less immediate.
- Option 2 can become crowded and make Topics secondary.
- Option 3 requires strict prioritization and omission rules.

**Recommended option**

Recommend **Option 3**: Home should support today's next action and recent continuation while Topics remains the long-term organizational source of truth.

**Approval record**

- Selected option: _Not approved_
- Approved by: _Pending Product Owner_
- Approval date: _Pending_
- Affected documents: `PRODUCT_BRIEF.md`, `INFORMATION_ARCHITECTURE.md`

### PD-010 — Scope of Insights and same-question statistics

**Decision status:** PENDING — waiting for Product Owner approval

**Current situation**

The Product Brief and IA emphasize statistics scoped to one fixed question. The current Insights surface supports global and Topic-level filtering, question tags, time ranges, orientation details, card interpretations, and period comparisons, while Question History provides a narrower same-question view.

**Why it is now inconsistent**

The documented analytical promise is narrower than the implementation, and the relationship between same-question evidence and broader pattern exploration is not approved.

**Available options**

1. Keep same-question statistics as the only core analytical product.
2. Promote global Insights to an equal core pillar.
3. Treat same-question comparison as the primary evidence model and global Insights as a secondary exploratory layer.

**Advantages**

- Option 1 is closest to the original differentiator and easiest to interpret responsibly.
- Option 2 recognizes the full implemented analytical capability.
- Option 3 preserves a strong evidence hierarchy while allowing broader exploration.

**Disadvantages**

- Option 1 underuses implemented Insights functionality.
- Option 2 increases the risk of weak or decontextualized pattern claims.
- Option 3 requires clear labels and trace links so users understand the difference.

**Recommended option**

Recommend **Option 3**: same-question and source-traceable comparison remains primary; broader Insights remains secondary and must retain explicit filters, denominators, and links to source Readings.

**Approval record**

- Selected option: _Not approved_
- Approved by: _Pending Product Owner_
- Approval date: _Pending_
- Affected documents: `PRODUCT_BRIEF.md`, `INFORMATION_ARCHITECTURE.md`

### PD-011 — Follow-Up as part of the core product loop

**Decision status:** PENDING — waiting for Product Owner approval

**Current situation**

The initial Product Brief includes a simple later-feedback field on a Reading. The repository now has independent scheduled Follow-Up records, outcome categories, reflection text, due states, rescheduling, lists, details, statistics, and source-Reading navigation.

**Why it is now inconsistent**

Follow-Up has evolved from an optional field into a distinct product domain, but its importance in the product promise has not been approved.

**Available options**

1. Keep Follow-Up as an optional secondary tool.
2. Make Follow-Up a required or strongly prompted step for every Reading.
3. Make Follow-Up a core value proposition but keep its use voluntary and non-punitive.

**Advantages**

- Option 1 minimizes pressure and complexity.
- Option 2 maximizes later evidence coverage.
- Option 3 strengthens reflection without turning journaling into an obligation.

**Disadvantages**

- Option 1 may hide one of the product's strongest differentiators.
- Option 2 can create anxiety, backlog pressure, and misleading completion incentives.
- Option 3 requires careful prompts and empty states that avoid guilt or accuracy framing.

**Recommended option**

Recommend **Option 3**: Follow-Up should be part of the core reflection proposition, always optional, and explicitly framed as recording later observation rather than verifying prediction accuracy.

**Approval record**

- Selected option: _Not approved_
- Approved by: _Pending Product Owner_
- Approval date: _Pending_
- Affected documents: `PRODUCT_BRIEF.md`, `INFORMATION_ARCHITECTURE.md`

### PD-012 — Weekly and monthly Reviews as a core or secondary feature

**Decision status:** PENDING — waiting for Product Owner approval

**Current situation**

Weekly and monthly Review snapshots, comparisons, summaries, and source links are implemented, but the Product Brief does not define them as part of the product.

**Why it is now inconsistent**

The product has a substantial periodic reflection workflow without an approved place in the core loop or navigation hierarchy.

**Available options**

1. Treat Reviews as an advanced secondary feature accessed through Settings.
2. Promote Reviews into the core reflection loop and top-level navigation.
3. Keep Reviews secondary until retention evidence shows that users return for periodic summaries.

**Advantages**

- Option 1 matches current discoverability and limits complexity.
- Option 2 reinforces the long-term-journal differentiation.
- Option 3 keeps the decision evidence-driven without removing the feature.

**Disadvantages**

- Option 1 may make valuable reflection difficult to discover.
- Option 2 may over-prioritize a behavior not yet validated.
- Option 3 leaves the feature in a provisional product position.

**Recommended option**

Recommend **Option 3**: retain Reviews as a secondary but supported feature until user behavior validates promotion into the core loop.

**Approval record**

- Selected option: _Not approved_
- Approved by: _Pending Product Owner_
- Approval date: _Pending_
- Affected documents: `PRODUCT_BRIEF.md`, `INFORMATION_ARCHITECTURE.md`

### PD-013 — Meaning of Follow-Up scheduling without notifications

**Decision status:** PENDING — waiting for Product Owner approval

**Current situation**

Users can schedule a Follow-Up for a later date, and some UI copy refers to a future reminder. The current product does not implement push notifications or a background notification scheduler; due Follow-Ups are surfaced when the user opens the app.

**Why it is now inconsistent**

“Reminder” can imply an external notification that the product does not currently provide.

**Available options**

1. Rename the behavior as a review date and promise only in-app surfacing.
2. Keep reminder language and add notifications to the approved roadmap.
3. Offer both an in-app review date and an optional notification after notifications are separately approved.

**Advantages**

- Option 1 is accurate now and avoids permission pressure.
- Option 2 matches common user expectations for reminders.
- Option 3 creates a clear conceptual separation and future extension path.

**Disadvantages**

- Option 1 may be less noticeable to users who do not reopen the app.
- Option 2 creates an unimplemented product promise.
- Option 3 requires additional settings, permissions, timezone rules, and platform behavior.

**Recommended option**

Recommend **Option 1** for the current product. Notifications should remain a separately approved future dependency rather than being implied by scheduling copy.

**Approval record**

- Selected option: _Not approved_
- Approved by: _Pending Product Owner_
- Approval date: _Pending_
- Affected documents: `PRODUCT_BRIEF.md`, `INFORMATION_ARCHITECTURE.md`, UX copy guidelines

### PD-014 — Status and product meaning of dual reversal

**Decision status:** PENDING — waiting for Product Owner approval

**Current situation**

The application implements standard and dual reversal modes, persists neutral left/right variants through a compatibility mapper, displays four orientation states, and includes dual-side statistical refinement. The original Product Brief does not mention this capability. The broader exploration track, personal definitions, Direction Lab, and progression integration exist only in a PROPOSED document.

**Why it is now inconsistent**

Basic dual reversal is implemented but not positioned in approved product documentation, while the much larger Dual Track proposal must not be mistaken for implemented or approved behavior.

**Available options**

1. Keep dual reversal as an experimental advanced setting.
2. Approve only the neutral draw-and-record mode as a current feature.
3. Approve the full Dual Reversal Exploration Track roadmap.

**Advantages**

- Option 1 limits product commitment.
- Option 2 accurately separates current facts from future proposals.
- Option 3 creates a distinctive long-term research system.

**Disadvantages**

- Option 1 leaves implemented behavior weakly documented.
- Option 2 requires a clear boundary around what is not yet part of Dual.
- Option 3 introduces substantial progression, data, privacy, UX, and moderation scope.

**Recommended option**

Recommend **Option 2**: approve or reject the existing neutral mode separately from any decision about Direction Lab, personal definitions, XP, or Community. Left and right must remain free of official fixed meaning or accuracy claims.

**Approval record**

- Selected option: _Not approved_
- Approved by: _Pending Product Owner_
- Approval date: _Pending_
- Affected documents: `PRODUCT_BRIEF.md`, `INFORMATION_ARCHITECTURE.md`, `USER_PROGRESSION_SYSTEM_V1_2.md`

### PD-015 — Whether the progression system enters the approved roadmap

**Decision status:** PENDING — waiting for Product Owner approval

**Current situation**

Three progression documents propose levels, XP, missions, achievements, rewards, privacy rules, event architecture, and a Dual Track. All are marked PROPOSED. No progression implementation or progression database tables exist.

**Why it is now inconsistent**

The progression proposal is extensive enough to affect product identity, retention ethics, UI, database design, and future Community, but the current Product Brief explicitly excludes gameification.

**Available options**

1. Reject progression and keep the product non-gamified.
2. Approve a restrained reflective progression roadmap without committing to the current values and catalog.
3. Approve V1.2 as the basis for phased implementation, subject to its listed decision gates.

**Advantages**

- Option 1 keeps the product calm and minimizes pressure mechanics.
- Option 2 allows visible long-term growth while preserving a separate approval process for numbers and rewards.
- Option 3 provides a detailed implementation-ready direction after remaining approvals.

**Disadvantages**

- Option 1 removes a potential long-term motivation system.
- Option 2 requires substantial redesign or narrowing of the current proposal.
- Option 3 creates major scope, anti-abuse, asset, privacy, and server-authority requirements.

**Recommended option**

Recommend **Option 2**: decide first whether reflective progression belongs in the roadmap. Do not approve XP values, levels, missions, Dual stages, or schema merely by approving the high-level direction.

**Approval record**

- Selected option: _Not approved_
- Approved by: _Pending Product Owner_
- Approval date: _Pending_
- Affected documents: `PRODUCT_BRIEF.md`, progression document family

### PD-016 — Boundary between private summary sharing and Community

**Decision status:** PENDING — waiting for Product Owner approval

**Current situation**

Reading Detail can generate a text summary through the operating system share sheet. The Product Brief excludes public sharing and Community. The progression proposal describes a future moderated Community with explicit share snapshots and redaction.

**Why it is now inconsistent**

“Sharing” can refer either to a user-controlled export action or to publishing inside a social product. The approved documents do not distinguish them.

**Available options**

1. Keep private outbound summary sharing and explicitly exclude in-app publishing.
2. Remove sharing until a complete privacy model exists.
3. Treat current sharing as the first phase of a future Community roadmap.

**Advantages**

- Option 1 preserves a useful user-controlled action without creating a social graph.
- Option 2 maximizes privacy caution.
- Option 3 creates a staged path toward Community.

**Disadvantages**

- Option 1 still requires careful control of sensitive fields and clear user intent.
- Option 2 removes a currently implemented capability.
- Option 3 risks allowing a simple share utility to imply approval of a much larger Community direction.

**Recommended option**

Recommend **Option 1**: define OS-level text sharing as user-initiated export, not Community or public publication. Any in-app Community remains a separate decision.

**Approval record**

- Selected option: _Not approved_
- Approved by: _Pending Product Owner_
- Approval date: _Pending_
- Affected documents: `PRODUCT_BRIEF.md`, privacy documentation

### PD-017 — AI product boundary and roadmap status

**Decision status:** PENDING — waiting for Product Owner approval

**Current situation**

The Product Brief excludes AI interpretation and AI-generated trends. The application does not call an AI service. The Import Assistant provides a template users may copy to an external AI, but parsing and import remain local.

**Why it is now inconsistent**

The long-term product positioning mentions AI as a later possibility, while no approved document defines what AI may do, what data it may receive, or whether external-AI-assisted import is part of the official experience.

**Available options**

1. Keep AI completely outside the approved roadmap.
2. Approve AI only for user-invoked organization and summarization of existing records.
3. Approve future AI interpretation and conversational features with separate safeguards.

**Advantages**

- Option 1 provides the clearest privacy and epistemic boundary.
- Option 2 supports organization while preserving user authorship and factual traceability.
- Option 3 offers broader assistance and market familiarity.

**Disadvantages**

- Option 1 limits future automation.
- Option 2 still requires consent, data minimization, provenance, and non-authoritative language.
- Option 3 carries the greatest risk of prediction framing, sensitive-data exposure, and product drift.

**Recommended option**

Recommend **Option 2** as a future boundary only: AI may assist with user-requested organization or summarization of existing evidence, but no AI feature is approved for implementation by this recommendation.

**Approval record**

- Selected option: _Not approved_
- Approved by: _Pending Product Owner_
- Approval date: _Pending_
- Affected documents: `PRODUCT_BRIEF.md`, future AI/privacy specification

### PD-018 — Community roadmap status

**Decision status:** PENDING — waiting for Product Owner approval

**Current situation**

The original Product Brief excludes Community and public sharing. `USER_PROGRESSION_SYSTEM_V1_2.md` proposes a Phase 3 Community with redacted snapshots, non-authority interactions, moderation, and separate contribution points. No Community implementation or schema exists.

**Why it is now inconsistent**

Community is simultaneously outside the approved product boundary and described in detail inside a large future proposal. Its roadmap status is unclear.

**Available options**

1. Keep Community explicitly out of the roadmap.
2. Keep Community as an uncommitted research topic.
3. Approve Community as a future phase after privacy, moderation, and consent prerequisites.

**Advantages**

- Option 1 protects the private-journal identity.
- Option 2 preserves exploration without creating a delivery promise.
- Option 3 creates a clear long-term expansion path.

**Disadvantages**

- Option 1 removes potential peer-learning value.
- Option 2 leaves detailed Community design without implementation authority.
- Option 3 introduces substantial privacy, safety, moderation, legal, and operational obligations.

**Recommended option**

Recommend **Option 2**: keep Community as research, not an approved roadmap commitment, until the private journal and reflection loop is validated.

**Approval record**

- Selected option: _Not approved_
- Approved by: _Pending Product Owner_
- Approval date: _Pending_
- Affected documents: `PRODUCT_BRIEF.md`, `USER_PROGRESSION_SYSTEM_V1_2.md`

### PD-019 — Import Assistant status in the product scope

**Decision status:** **APPROVED — Option 2**

**Current situation**

The Product Brief explicitly excludes automatic migration from chats, notes, or paper history. The repository contains a six-step Import Assistant that parses pasted text locally, lets the user edit candidates, and imports selected Readings with partial-failure recovery.

**Why it is now inconsistent**

Import is implemented but remains outside the documented product scope. Although it is not fully automatic, it addresses the same migration use case the Product Brief deferred.

**Available options**

1. Keep Import Assistant as an experimental utility.
2. Approve local, user-reviewed text import as a supported secondary feature.
3. Expand import into automatic chat, image, or account migration.

**Advantages**

- Option 1 avoids adding import to the core promise.
- Option 2 helps users establish useful history while retaining local privacy and explicit review.
- Option 3 lowers migration effort for more source types.

**Disadvantages**

- Option 1 leaves a polished feature weakly documented.
- Option 2 requires supported-format and data-quality expectations.
- Option 3 introduces AI/OCR, privacy, provenance, and error-correction complexity.

**Recommended option**

Recommend **Option 2**: support local pasted-text import with mandatory user review, while keeping automatic AI, image, and third-party account migration outside the current scope.

**Approved boundary**

- Import is initiated only when the user pastes text.
- Parsing remains local.
- Every imported Reading is reviewable and editable before saving.
- Partial failures remain visible and recoverable.
- Automatic chat scraping is excluded.
- Image and OCR import are excluded.
- Third-party account migration is excluded.
- Built-in AI interpretation and AI providers are excluded.
- Imported content is not treated as verified truth or as natural draw provenance.

**Approval record**

- Selected option: **Option 2 — local, user-reviewed pasted-text import as a supported secondary feature**
- Approved by: **Product Owner**
- Approval date: **2026-07-16**
- Affected documents: `PRODUCT_BRIEF_V2.md`, `INFORMATION_ARCHITECTURE.md`

### PD-020 — First-use onboarding requirements and allowed skips

**Decision status:** PENDING — waiting for Product Owner approval

**Current situation**

The Information Architecture defines a short explanation followed by creation of a Topic and fixed question before the main workflow. The current three-step onboarding allows users to skip Topic creation and skip fixed-question creation.

**Why it is now inconsistent**

The original activation model assumes users learn the long-term structure by creating it. The implemented flow prioritizes low friction and permits entry without establishing that structure.

**Available options**

1. Require both a Topic and fixed question during onboarding.
2. Allow all setup steps to be skipped.
3. Require understanding of the model but allow setup to be deferred, with a focused continuation prompt later.

**Advantages**

- Option 1 creates a consistent activation state and teaches the differentiator.
- Option 2 minimizes abandonment during onboarding.
- Option 3 separates education from forced data creation and preserves user autonomy.

**Disadvantages**

- Option 1 can force users to invent content before they are ready.
- Option 2 may send users into the app without understanding Topics or reusable questions.
- Option 3 requires a clearly defined deferred state and later prompt behavior.

**Recommended option**

Recommend **Option 3**: users should understand the long-term structure, but should not be forced to create personal journal content during onboarding. Activation metrics must distinguish completed education from completed setup.

**Approval record**

- Selected option: _Not approved_
- Approved by: _Pending Product Owner_
- Approval date: _Pending_
- Affected documents: `PRODUCT_BRIEF.md`, `INFORMATION_ARCHITECTURE.md`

### PD-021 — Primary reflection loop

**Decision status:** **APPROVED — Option 3**

**Current situation**

PD-001 through PD-004 establish a journal-centered product, make immersive drawing an optional way to enter the Journal, give physical-card entry and in-app drawing equal product status, and make reusable fixed questions optional rather than mandatory. The repository also contains immediate Reading reflection, scheduled Follow-Up, periodic Review, and Insights. However, no approved product principle defines the canonical order and relationship between these activities.

**Why it is now inconsistent**

Without an approved primary reflection loop, Product Brief V2 cannot clearly explain whether the product begins with drawing, begins with a question, begins with an empty Reading, or treats Follow-Up and Review as mandatory stages. The ambiguity would later affect Home priorities, entry flows, empty states, analytics, progression, and whether a completed draw can remain isolated from the long-term journal.

**Available options**

1. **Draw-first loop**

   ```text
   In-app Draw / Physical Draw
   → Reading
   → Immediate Reflection
   → Optional Follow-Up
   → Optional Review
   → Long-term Understanding
   ```

   The card experience is the starting point. A question may be added before or during Reading creation, but it is not the organizing first step.

2. **Question-first mandatory loop**

   ```text
   Question
   → In-app Draw / Physical Draw
   → Reading
   → Immediate Reflection
   → Follow-Up
   → Review
   → Long-term Understanding
   ```

   Every completed journal cycle starts with an explicit question. The question may be temporary or reusable, consistent with PD-004.

3. **Journal-centered flexible reflection loop**

   ```text
   Question or Intention
   → Choose an equal capture path:
       ├── In-app Draw
       └── Physical Draw + Manual Entry
   → Save a Reading as the journal record
   → Reflect now or later
   → Optionally add Follow-Up
   → Optionally review across time
   → Build personal understanding from accumulated records
   ```

   A question or intention gives context, but a reusable fixed question is not required. The two capture paths are equal. Reading is the canonical long-term journal artifact. Follow-Up and Review deepen the loop but are not mandatory completion gates.

**Advantages**

- Option 1 offers the shortest route into the immersive card experience and matches familiar tarot-app behavior.
- Option 2 creates the strongest analytical context and makes every Reading easier to compare and interpret later.
- Option 3 directly expresses PD-001 through PD-004, supports both spontaneous and structured use, and keeps every completed capture path oriented toward the long-term Journal.

**Disadvantages**

- Option 1 risks making the product feel like a draw app with journaling added afterward.
- Option 2 can make spontaneous reflection feel formal and may turn question entry into friction.
- Option 3 requires clear UX language for the difference between a question, an intention, a temporary question, and a reusable fixed question. It also requires explicit exceptions for drafts, discarded DrawSessions, tutorials, and future non-Reading research tools.

**Recommended option**

Recommend **Option 3 — Journal-centered flexible reflection loop**.

The Product Owner approved Option 3 and replaced the originally recommended wording with the following governing product principles:

> **The Journal is the product.**
>
> **Every meaningful reflective interaction should contribute to the user's long-term understanding through their journal.**

These principles keep the emphasis on forming personal understanding rather than on drawing cards. They do not force abandoned drafts, discarded DrawSessions, tutorials, previews, or future research tools to create a Reading. They do require every approved feature to explain how it enriches the Journal or helps the user build understanding from it.

**Approval record**

- Selected option: **Option 3 — Journal-centered flexible reflection loop**
- Approved Product Principle: **The Journal is the product. Every meaningful reflective interaction should contribute to the user's long-term understanding through their journal.**
- Approved by: **Product Owner**
- Approval date: **2026-07-16**
- Affected documents: `PRODUCT_BRIEF_V2.md`, `INFORMATION_ARCHITECTURE.md`

## 4. Implementation gaps that are not product decisions

The following findings require later technical or documentation alignment, but they should not be resolved as new product direction in this register:

- The dedicated fixed-question creation route is a placeholder rather than the complete documented form.
- Migration files exist in several different deployment states; remote state requires separate verification.
- The per-card interpretation migration has no clearly recorded remote deployment status.
- Two-user Supabase RLS verification remains pending in project status records.
- Documentation status metadata and governance references are missing from older design documents.
- Moonlight migration status wording is behind the current implementation.
- Repository and worktree state may change independently while this decision review is in progress.

These gaps must be addressed only after the relevant product decisions and implementation authority are clear.

## 5. Decision waves

### 5.1 Now — Product Core Decisions

The following decisions form the currently approved Product Brief foundation:

1. PD-001 — **APPROVED: Option 3**.
2. PD-002 — **APPROVED: Option 3**.
3. PD-003 — **APPROVED: Option 2**.
4. PD-004 — **APPROVED: Option 3**.
5. PD-021 — **APPROVED: Option 3**.

These five approvals freeze the following product skeleton:

```text
Journal Core
├── Physical-card entry
└── In-app drawing

Both entry paths have equal product status.
Both paths feed the Journal.
Reusable fixed questions support long-term tracking but are not required for every Reading.
```

No other Product Decision is approved by this product-core approval group. The Critical/Now product-core decision wave is complete, and Product Brief V2 may now be drafted from these five approved core decisions without resolving later decision waves.

PD-019 is separately approved as **Option 2**. It authorizes local, user-reviewed pasted-text import as a supported secondary feature and is the sixth approved decision that Product Brief V2 may rely on.

### 5.2 Second — Information Architecture Decisions

The next decision wave is expected to cover PD-006 through PD-010: Topic lifecycle, card-count boundary, navigation, Home, and Insights. These decisions should be reviewed as a group before Information Architecture V2 is prepared.

PD-005 remains unassigned because the Product Owner has not yet assigned it a priority or decision wave.

### 5.3 Later — Deferred Decisions

PD-011 through PD-018 and PD-020 are intentionally deferred. Their presence in this register does not make them current scope or an approved roadmap commitment. PD-019 is approved separately and is not part of this pending set.

Product Brief V2 may rely on PD-001, PD-002, PD-003, PD-004, PD-019, and PD-021 as approved product authority. It must not silently resolve or encode any remaining PENDING decision. Information Architecture V2 should wait for the relevant second-wave decisions. Database Design V2 may document verified implementation facts, but it must not encode unresolved product behavior as approved design.
