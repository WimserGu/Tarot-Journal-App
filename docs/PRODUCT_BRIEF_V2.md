# Tarot Journal App Product Brief V2

> Status: **APPROVED**
> Role: **Product Constitution**
> Governed by: [`docs/PROJECT_GOVERNANCE.md`](./PROJECT_GOVERNANCE.md)
> Decision authority: approved PD-001, PD-002, PD-003, PD-004, PD-019, and PD-021 in [`docs/PRODUCT_DECISIONS.md`](./PRODUCT_DECISIONS.md)
> Supersedes: [`docs/PRODUCT_BRIEF.md`](./PRODUCT_BRIEF.md)
> Approved by: **Product Owner**
> Approval date: **2026-07-16**

## 1. Vision

Tarot Journal App is a reflection system that uses tarot as a language for long-term self-understanding.

It gives people a private long-term journal in which they can understand how their questions, interpretations, experiences, and perspectives change over time.

The product turns isolated tarot interactions into a personal body of evidence. It helps users preserve context, return to earlier interpretations, add what happened later, compare repeated themes, and form their own understanding from accumulated records.

It is not primarily a draw app. It is not a prediction engine, an AI oracle, or a social platform.

Its central promise is:

> **The Journal is the product.**
>
> **Every meaningful reflective interaction should contribute to the user's long-term understanding through their journal.**

## 2. Product Philosophy

### 2.1 The Journal is the center

A Reading becomes valuable not because a card was drawn, but because the user can place that moment in context, preserve their interpretation, revisit it later, and compare it with other moments in their life.

Every current or future module must therefore answer one question:

> How does this help the user enrich, revisit, or understand their long-term Journal?

A feature that cannot answer this question is not part of the product core, regardless of how engaging or technically impressive it may be.

### 2.2 Drawing is a way into the Journal

Users may draw physical cards and enter them manually, or draw cards inside the App. These paths have equal product status. Neither is more authentic, accurate, or important than the other.

The immersive draw experience exists to support attention, intention, and capture. It does not replace the Journal, and a visually compelling draw must not become an isolated endpoint when the user intends to reflect on it.

### 2.3 Questions provide context without becoming a barrier

A user may begin with a question or a broader intention. A question may be temporary or saved as a reusable fixed question.

Fixed questions are long-term tracking tools. They make repeated observations easier to organize and compare, but they are not required for every Reading. The product should encourage reusable structure when it creates value without forcing users to formalize every reflective moment.

### 2.4 Reflection matters more than prediction

The App helps users record what they thought, what they noticed, what happened later, and how their understanding changed. It does not claim that tarot establishes objective facts about the future, hidden causes, or another person's private thoughts.

The product may organize evidence and show factual patterns in the user's own history. It must not turn those patterns into certainty, authority, or fate.

### 2.5 Personal understanding is the outcome

The intended outcome is not a larger number of draws, a perfect interpretation, or agreement with a standardized meaning. It is a richer and more traceable personal understanding built through journaling over time.

Follow-Up, periodic Review, Insights, future progression, and any future AI capability are valuable only when they support this outcome.

## 3. Core Principles

### 3.1 Journal over feature

The Journal is the source of lasting value. Other modules capture, organize, revisit, or deepen it.

### 3.2 Reflection over prediction

The product supports observation and interpretation without presenting speculation as certainty.

### 3.3 Long-term evidence over isolated Readings

One Reading may be meaningful, but the product's distinctive value comes from preserving context and making change visible across time.

### 3.4 Personal understanding over authoritative interpretation

The user remains the author of meaning. The App may provide structure, factual summaries, prompts, and traceability, but it does not declare one correct interpretation.

### 3.5 Privacy before virality

Journal content is private by default. Sharing, if offered, must be deliberate, limited, and understandable. Public reach, engagement, or growth must never silently override privacy.

### 3.6 Growth through reflection, not repetition

The product must not reward repeated drawing, compulsive checking, or chance outcomes as signs of insight or ability. Any future growth system must value meaningful recording, reflection, Follow-Up, and revision.

### 3.7 Equal capture paths

Physical-card entry and in-app drawing are equal ways to contribute to the Journal. Product language and rewards must not imply that one path is more legitimate.

### 3.8 Traceability over unexplained conclusions

Statistics, summaries, Reviews, and future assistance should remain traceable to the user's source Readings and selected scope.

## 4. Target Users

### 4.1 Primary users

Tarot Journal App is designed for people who:

- use tarot for recurring personal reflection rather than only one-off entertainment;
- want to preserve questions, cards, interpretations, and later observations in one private place;
- use physical cards, digital drawing, or both;
- revisit similar life themes over weeks, months, or years;
- want to compare their own history without being told that a pattern proves a prediction;
- value personal language and changing interpretations over fixed authoritative answers;
- are willing to write briefly now and return later when more context exists.

### 4.2 Secondary users

The product may also serve users who begin with occasional or spontaneous Readings but gradually discover value in Topics, reusable questions, Follow-Up, or periodic Review.

The product should allow this gradual adoption. It must not require a fully organized journal system before the user can record a meaningful Reading.

### 4.3 Users the product is not primarily designed for

The current product is not primarily designed for people seeking:

- a fast authoritative answer with no interest in keeping history;
- deterministic prediction or certainty about another person's thoughts;
- gambling-style collection, rarity, or chance-based rewards;
- public popularity, competitive rankings, or expert status;
- a professional client-management and commercial-reader workspace;
- an AI system that replaces personal interpretation.

## 5. Core Product Loop

The approved primary reflection loop is:

```text
Question or Intention
        ↓
Choose an equal capture path
        ├── In-app Draw
        └── Physical Draw + Manual Entry
        ↓
Save a Reading as a Journal record
        ↓
Reflect now or later
        ↓
Optionally add Follow-Up
        ↓
Optionally review across time
        ↓
Build personal understanding from accumulated records
```

### 5.1 What is required

- A meaningful context expressed as a question or intention.
- A Reading that preserves the cards, their orientation and position context, and the time of the record.
- A clear place in the private Journal.

### 5.2 What is optional

- Using a reusable fixed question instead of a temporary question.
- Drawing inside the App instead of using physical cards.
- Writing a full interpretation at the moment of capture.
- Scheduling or completing a Follow-Up.
- Creating a weekly or monthly Review.

Optional does not mean unimportant. These modules deepen the Journal without becoming completion gates that pressure the user.

### 5.3 What does not need to become a Reading

Abandoned drafts, discarded DrawSessions, tutorials, previews, and future research tools do not automatically create Journal records. The product principle applies to meaningful reflective interactions, not every tap or temporary state.

## 6. Core Modules

The modules form a journal-centered reflection system rather than a linear feature hierarchy. Capture, Reflection, and Organization all contribute to the same outcome: personal understanding built through the Journal.

```mermaid
flowchart TD
    J["Journal"]
    C["Capture<br/>In-app Draw · Physical Entry"]
    R["Reflection<br/>Interpretation · Follow-Up · Review"]
    O["Organization<br/>Topics · Questions"]
    U["Personal Understanding"]

    J --> C
    J --> R
    J --> O
    C --> U
    R --> U
    O --> U
```

Insights is a supporting capability across this system. It helps users notice factual, scoped, and traceable patterns in the Journal; it is not the final product outcome. The outcome is the user's own understanding.

### 6.1 Journal and Readings

The Journal is the product center. A Reading is its canonical record of a reflective tarot moment. It preserves context, cards, orientation, positions, interpretation, and links to later reflection.

### 6.2 Draw

Draw provides an intentional digital capture experience. It may preserve its own DrawSession history and provenance, but its product purpose is to help a user create or revisit a meaningful Journal record.

### 6.3 Physical-card entry

Manual entry gives physical-card users an equal route into the same Journal. It should not feel like a reduced or secondary version of the product.

### 6.4 Topics

Topics organize Readings around longer areas of life or inquiry. They provide durable context without requiring every user to design a complex taxonomy.

Topic archive and permanent-deletion behavior remain governed by pending Product Decisions and are not resolved in this Brief.

### 6.5 Questions

Temporary questions support spontaneous reflection. Reusable fixed questions support repeated tracking and comparison. The App must keep the distinction visible without automatically merging similar text or forcing every Reading into a template.

The complete fixed-question management lifecycle remains a pending Product Decision.

### 6.6 Follow-Up

Follow-Up lets the user add later observations and record whether their understanding changed. It supports the Journal's long-term value and remains optional. This Brief does not decide its future navigation priority, notification behavior, or progression rewards.

### 6.7 Review

Weekly and monthly Reviews help users revisit a period, see traceable factual summaries, and add a personal synthesis. Reviews enrich the Journal but are not mandatory completion gates. Their future prominence remains a pending Product Decision.

### 6.8 Insights

Insights describes patterns in existing records. It must show scope, denominators, and links back to source Readings. It may support broad exploration, but it must not detach patterns from context or present them as predictions.

The final relationship between global Insights and same-question statistics remains a pending Information Architecture decision.

## 7. Ethical Boundaries

### 7.1 No certainty about third parties

The App must not claim to know another person's private thoughts, intentions, feelings, health, or future actions. A user's question may mention another person, but product-generated language must stay grounded in the user's own record and perspective.

### 7.2 No prediction presented as fact

Cards, statistics, repeated patterns, Follow-Up outcomes, or future AI output must not be presented as proof of fate, causality, or guaranteed future events.

### 7.3 No anxiety-driven repetition

The product must not pressure users to repeat a question, maintain a streak, collect chance outcomes, or draw again to relieve uncertainty. Rest, delay, and incomplete reflection must remain acceptable.

### 7.4 No authority through levels or popularity

Future progression, titles, achievements, Community activity, or contribution metrics must not imply spiritual ability, interpretation accuracy, expertise, or personal worth.

### 7.5 No AI authority

If AI is considered in the future, it may assist with organization, questions, or summaries only under separately approved rules. It must not replace user authorship or present an interpretation as the correct answer.

### 7.6 No statistical overclaiming

Statistics must distinguish counts, ratios, filters, sample size, missing Follow-Up, and time range. Correlation, repetition, or outcome classification must not be described as accuracy or causation.

### 7.7 Neutral orientation language

Upright, ordinary reversed, reversed-left, and reversed-right are recorded states. The App must not assign left or right a universal meaning, fixed positive/negative value, or accuracy ranking.

### 7.8 Privacy by default

Journal content, interpretations, Follow-Ups, and personal patterns remain private unless the user explicitly chooses a limited sharing action. Sensitive content must not become public merely because a future social or growth feature exists.

## 8. Current Product Scope

“Current Product Scope” replaces the previous habit of describing every phase as MVP. It describes the product capabilities currently represented in the repository; it is not a claim that every local migration has been deployed or remotely verified.

### 8.1 Private Journal foundation

- Private user access and user-owned journal data.
- Local-first development support and Supabase-backed repository architecture.
- Readings with dates, question or intention context, cards, positions, orientation, per-card notes, overall interpretation, and later feedback.
- Reading history, detail, editing, deletion protection, favorites, and source traceability.

### 8.2 Equal capture paths

- Manual recording of physical tarot cards.
- In-app Single Card, Three Card, and Free Table experiences.
- User-owned custom spreads with reusable structured positions, layout, deck scope, and reversal settings.
- Persistent DrawSessions, draft continuation, draw history, and links between original draws and resulting Readings.
- Standard upright/reversed and optional neutral dual-reversal recording.

### 8.3 Long-term organization

- Topics for ongoing areas of reflection.
- Temporary questions and reusable fixed questions.
- Same-question history.
- Topic-scoped question tags.
- Topic timelines and filters.

### 8.4 Reflection and review

- Immediate and later interpretation.
- Optional scheduled Follow-Up with later observations and outcome categories.
- Weekly and monthly Review snapshots with personal summaries and source links.

### 8.5 Factual exploration

- Traceable Insights across selected Topics, questions, tags, dates, cards, suits, and orientation states.
- Explicit sample scope and navigation back to source Readings.
- Local, user-reviewed pasted-text import for historical records as a supported secondary feature.

Import is limited to user-initiated pasted text, and parsing remains local. Every imported Reading must be reviewable and editable before saving, and partial failures must remain visible and recoverable. Automatic chat scraping, image or OCR import, third-party account migration, built-in AI interpretation, and AI providers are outside this approved boundary. Imported content is not treated as verified truth or as natural draw provenance.

### 8.6 Experience and accessibility

- Moonlight visual system centered on calm, reflective journaling.
- Rider–Waite–Smith artwork with recorded attribution.
- Visible and spoken orientation labels.
- Reduced Motion support and non-color-only state communication.

### 8.7 Current limitations

- A persisted Reading currently supports no more than ten cards, pending a final product decision on the long-term limit.
- Custom spread creation is approved and entering implementation; availability depends on the corresponding local migration and client release.
- Push notifications are not part of the current scheduling behavior.
- Supabase migration and remote-verification status varies by feature and remains an operational concern outside this Product Brief.
- Progression, Direction Lab, in-app Community, and AI assistance are not current product capabilities.

## 9. Future Roadmap

This section records areas of possible future exploration. It is not an approved delivery sequence, implementation commitment, or migration authority. Each area requires its own Product Decision, privacy review, technical design, and approval.

| Area                                               | Current authority status                | Required before implementation                                                     |
| -------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------- |
| Reflective progression                             | **PROPOSED / not approved**             | Product direction, ethical rules, event model, reward scope, anti-abuse review     |
| Direction Lab and personal orientation definitions | **Future dependency / not approved**    | Dual Reversal product approval, privacy model, conceptual schema, UX review        |
| Community                                          | **Research / not approved**             | Explicit sharing model, moderation, consent, redaction, safety and legal review    |
| AI assistance                                      | **Future consideration / not approved** | Allowed-use boundary, privacy and data-flow design, traceability, evaluation rules |
| Custom spread creation                             | **Approved / in implementation**        | Deliver the approved lifecycle, editing UX, atomic persistence, and immutable historical snapshots |
| Optional notifications                             | **Future consideration / not approved** | Permission strategy, timezone behavior, quiet design, opt-in and platform review   |

Future work must extend the Journal rather than compete with it. No future module should become a separate product center without an explicit revision to this Brief.

## 10. Explicitly Out of Scope

The following are outside the product direction unless a future approved Product Brief explicitly changes that boundary:

- deterministic fortune-telling or guaranteed predictions;
- claims about another person's hidden thoughts or intentions as fact;
- AI-generated answers presented as authoritative interpretation;
- accuracy scores for users, readers, cards, orientations, or methods;
- spiritual ability rankings, expert status derived from app activity, or authority badges;
- public leaderboards based on draws, streaks, XP, popularity, or interpretation agreement;
- gambling-style card rarity, paid draw advantages, loot boxes, or chance-based progression;
- mechanics that reward repeated drawing, compulsive checking, or collecting random outcomes;
- social virality that overrides privacy, consent, or contextual redaction;
- community consensus presented as a universal tarot meaning;
- statistics presented as proof of prediction, causality, or personal diagnosis;
- an AI chatbot, Community feed, or reward system that becomes more important than the Journal;
- professional client management, commercial reading operations, or a reader marketplace in the current product scope.

The governing test for future scope remains:

> **The Journal is the product. Every other feature exists to enrich it.**
