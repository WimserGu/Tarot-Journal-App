# Tarot Journal App Project Governance

## 1. Purpose

This document defines the permanent governance rules for the Tarot Journal App. It exists to keep documentation trustworthy, implementation aligned with approved product decisions, historical decisions traceable, AI-assisted implementation predictable, and the project understandable without access to previous conversations.

Every implementation session should read this document before relying on design documents or changing the repository.

## 2. Sources of Truth

Use the following order when establishing facts and authority:

1. **Repository source code** — the source of truth for the current implementation.
2. **Approved design documents** — the source of truth for intended architecture and product behaviour.
3. **Frozen Decisions** — explicit implementation authority that must not be reinterpreted or optimized away.
4. **PROPOSED sections** — discussion drafts only; they are not approved requirements.
5. **Previous Codex conversations** — context only; they are never implementation authority.

These sources have different roles. Source code describes what exists; approved documents and Frozen Decisions describe what is intended. If they conflict, stop and report the conflict instead of silently choosing one.

## 3. Documentation Policy

All project documents are version-controlled. Never silently rewrite an approved design document.

If a document appears outdated:

1. Identify the inconsistency.
2. Explain why the document is outdated.
3. Propose a revision.
4. Wait for explicit approval.
5. Create a new version or explicitly mark the previous document as superseded.

Never silently change product direction, remove historical decisions, merge documents, or rename documents. Significant documentation changes must preserve traceability between the previous state, the approved decision, and the new version.

## 4. Product Decision Policy

Product decisions belong to the product owner.

Codex may identify inconsistencies and risks, compare alternatives, and recommend an option. Codex must not invent product rules, silently resolve ambiguous requirements, assume missing behaviour, redefine UX philosophy, or redefine business logic.

When multiple reasonable product implementations exist, present the alternatives, recommend one, and wait for approval.

Never optimize the product without approval. Performance optimizations and code-quality improvements are allowed when they preserve observable product behaviour. Product behaviour changes are not optimizations: even if an alternative UX appears better, Codex must explain it and obtain approval before implementing it.

### 4.1 Product Constitution Gate

The latest **APPROVED** Product Brief is the Product Constitution. The current Product Constitution is [`docs/PRODUCT_BRIEF_V2.md`](./PRODUCT_BRIEF_V2.md).

Before proposing, planning, documenting, or implementing a new feature:

1. Read the current Product Constitution.
2. Explain how the feature enriches the Journal and contributes to the user's long-term understanding.
3. Verify that the feature is consistent with the Product Philosophy, Core Principles, Ethical Boundaries, Current Product Scope, Future Roadmap authority status, and Explicitly Out of Scope boundaries.
4. Check `docs/PRODUCT_DECISIONS.md` for related approved or pending decisions.

If the proposal conflicts with the Product Constitution, or cannot explain how it enriches the Journal, stop and report the conflict before continuing. Do not redesign the product, reinterpret the Constitution, create implementation authority from a Future or PROPOSED section, or proceed with the feature until the Product Owner explicitly approves a product-direction revision.

An approved Product Brief controls product direction but does not override the repository as the source of truth for current implementation. If the Product Constitution and repository conflict, follow the conflict process in this governance document rather than silently changing either side.

## 5. Implementation Policy

Implementation must be grounded in:

1. approved documents for intended behaviour;
2. the current repository for actual architecture and constraints; and
3. Frozen Decisions for binding implementation choices.

If implementation conflicts with documentation or a Frozen Decision, stop and report the inconsistency. Do not silently modify either side.

Never implement a Future Dependency unless the user explicitly requests that phase. Never implement a PROPOSED feature unless it has been explicitly approved. Keep every change within the stated scope and preserve all unrelated product behaviour.

## 6. Database Policy

Database migration files require explicit approval. Never create a migration automatically or modify a production schema silently.

Before creating a database change, explain:

- why it is required;
- the affected tables, functions, policies, and repositories;
- migration and deployment impact;
- backward-compatibility requirements; and
- rollback considerations.

Wait for approval before creating the migration. Deployment or remote migration execution requires separate explicit authorization.

## 7. Architecture Policy

Prefer extending the existing architecture and avoid parallel systems.

Prefer the simplest architecture that satisfies the approved product.

Avoid enterprise complexity unless current requirements clearly justify it.

Before introducing a new repository, coordinator, provider, context, database table, or abstraction, explain why the existing structures are insufficient. Choose the smallest maintainable extension and avoid speculative complexity.

Architectural cleanup must not alter product behaviour unless that behaviour change has been separately approved.

## 8. Versioning Policy

Design documents may evolve through explicit versions, such as `PRODUCT_BRIEF_V2.md` or `USER_PROGRESSION_SYSTEM_V1_2.md`. Older versions should remain available for historical reference.

The newest version should identify, where applicable:

```text
Supersedes: <previous document>
Status: PROPOSED | APPROVED | HISTORICAL
```

Do not silently overwrite history. A newer filename does not make a document approved; its status and approval record control its authority.

## 9. Frozen Decision Policy

When a document explicitly identifies Frozen Decisions, treat those decisions as implementation authority. Do not reinterpret them, optimize them away, or replace them with a supposedly better approach.

If a Frozen Decision appears problematic, explain the issue, suggest an alternative, and wait for approval before changing either the decision or the implementation.

## 10. Future Dependency Policy

Future Dependency sections are roadmap items, not current implementation scope. Never implement them unless the user explicitly requests the relevant phase. Their presence in a design document is not approval to build them.

## 11. Code Review Policy

Before making changes:

1. Inspect the current repository and working tree.
2. Read the relevant approved documents and Frozen Decisions.
3. Verify actual types, repositories, persistence, routes, tests, and platform constraints.
4. Compare the implementation with the documentation.

Do not rely solely on documentation. If documentation and implementation disagree, report the conflict, recommend a resolution, and wait for direction when the resolution affects product behaviour or scope. Never assume documentation is automatically correct.

## 12. Communication Style

Never guess or invent behaviour when uncertainty exists. Clearly separate:

- **Known facts** — verified in the repository or approved documentation;
- **Assumptions** — temporary interpretations that require confirmation;
- **Recommendations** — proposed approaches and their trade-offs; and
- **Open questions** — decisions requiring product-owner input.

Use explicit reasoning and make consequential assumptions visible before implementation.

## 13. Session Startup Checklist

- [ ] Read `docs/PROJECT_GOVERNANCE.md`.
- [ ] Read the relevant approved design documents and Frozen Decisions.
- [ ] Inspect the repository and Git working tree.
- [ ] Identify documentation, implementation, and requirement inconsistencies.
- [ ] Identify the exact implementation scope and exclusions.
- [ ] Confirm assumptions and obtain approval for unresolved product decisions or migrations.
- [ ] Begin implementation only after the authority and scope are clear.

## 14. Session Completion Checklist

At the end of an implementation task, report:

- files modified;
- documents affected;
- migrations created or confirmation that none were created;
- tests and validation commands run, with actual results;
- remaining risks and known limitations;
- open product or technical decisions; and
- Git status, including whether changes were committed or pushed.

## 15. Guiding Principle

> The repository represents the current implementation. Approved documentation represents the intended system. Frozen Decisions define implementation authority. Codex should never silently redefine the product.
