# Data architecture

Supabase PostgreSQL owns the assessment clock, admission decisions, versions, submissions and scoring. Next.js provides a separate interface for each audience. Supabase Auth supplies verified teacher identity. Realtime delivers refresh notifications. Each read independently authorizes the caller and selects the fields appropriate for that audience.

| Relationship | Purpose |
| --- | --- |
| Verified Auth user → teacher profile → approval decision | Only approved teachers can access their classroom. Administrative account decisions are audited. |
| Teacher → school year → class → roster student | Scope names to a teacher and period. Generate internal UUIDs. Each new year starts with fresh class rosters. |
| Teacher → assessment → immutable published version | One assessment can run in many classes. A new publication preserves the prior version and scoring key. |
| Class + version → session → question attempt → attendance opportunity → response | A repeated question has a new attempt. Membership and eligibility at question time preserve the denominator. |
| Session → device registration → approved roster identity | Enforce one device claim per identity in a session. Store only the hash of its reconnect credential. |
| Teacher → folder → child folder or assessment | Nested folders organize reusable materials. Published versions snapshot question content and teacher standards. |
| Teacher ↔ PLC membership → shared resource version | Explicit shares grant content permissions. Opt-in aggregate contributions reference an immutable share and a completed session. |
| Student + attempt → teacher decision → follow-up | Intervention notes are teacher-owned. Matching checks use the same students, comparable items and scored responses present in both checks. |
| Teacher → report template → student-scoped report | Generate each student's report from that student's authorized evidence. |

The OASIS source review covered the CFU model, its tests and the observation handoff at commit de676e4. Miller Compass adopts response-weighted accuracy, launch snapshots, rechecks and separate classroom projections. No source roster, credentials or individual results were imported.

The separate compass_demo schema holds bounded temporary faculty rooms. It has no foreign keys into teacher, student, roster, response or invitation records. Public clients have no table privileges. The server gateway can call only four named functions for demo rooms, rate limiting, guest sessions and anonymous projection. Production teacher operations require a separately verified Auth session.
