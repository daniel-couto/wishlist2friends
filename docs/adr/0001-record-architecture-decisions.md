# 0001. Record architecture decisions

Date: 2026-12-05 · Status: Accepted

**Context.** One person will maintain web, api and Android. Without written reasons, future changes re-litigate old choices or break assumptions nobody remembers.

**Decision.** Keep short ADRs in `docs/adr/NNNN-title.md` (context, decision, alternatives, consequences). Every relevant library choice gets one. Uncertain claims carry `[Certeza]`, `[Provável]` or `[Chute]`.

**Alternatives.** Wiki pages (drift away from code); long design docs (nobody updates them).

**Consequences.** Small writing cost per decision; superseded ADRs are kept and marked, not deleted.
