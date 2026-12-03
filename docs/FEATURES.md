# Feature status

**Tested locally** means covered by the named local tests. **Implemented** means an interface or database operation exists. **Partial** identifies remaining product work. **Planned** describes future releases.

| Area | Status | Scope |
| --- | --- | --- |
| Teacher accounts and approval | Tested locally; hosted verification pending | Per-email invitations, approved domains, verification, password reset path, administrator approval, settings and sign-out. Google PKCE and profile prefill are implemented. Hosted school OAuth and actual delivery await provider setup. |
| Years and periods | Tested locally | Arbitrary class counts, batch setup, subject/grade/size, ordering and history-preserving archiving. |
| CFU builder | Tested locally | Multiple choice, true/false and multiple select, per-question time limits, notes, misconceptions, randomized options, draft/publish, immutable versions and independent copies. Image uploads are planned. |
| First and returning lobby | Tested locally | Six-digit code, local QR generation, teacher-approved registration, bulk approval, class-scoped name search, one claim per identity, reset, absence and lock/unlock. CSV roster tooling and safe merges are planned. |
| Live teaching | Tested locally | Server-timed questions, a mobile countdown and larger projector digits, pause/extend, close/skip/repeat, release, teacher overrides, anonymous projection and saved results. Automatic advancement is planned. |
| Instructional recommendations | Tested locally | Default 70%/85%, unrounded classification, weighted accuracy, separate attendance/participation, explicit insufficient evidence and authored misconceptions. |
| Curriculum and bank | Partial; core database operations tested | Nested folders, rename, move/archive, drag CFUs, keyboard-accessible filing and question copies. Folder duplication and shared folder editing are planned. |
| Analytics and interventions | Partial; privacy and evidence queries tested | Filter a teacher's classes by date, lesson, unit, standard or CFU, inspect heatmap cells, and record groups and notes. Matched before/after comparisons, individual monthly trends and same-version class comparisons are implemented. |
| PLCs and school library | Partial; authorization and copying tested | Groups, rotating private invitations, three roles, versioned instructional shares, independent private copies, meeting notes and action plans. Opt-in aggregate results suppress small groups. Shared folder coauthoring is planned. |
| Parent reports | Partial; student-scoped queries tested | Selected date range, sections, evidence counts, teaching notes, saved templates, print/PDF and CSV. Batch, direct PDF and XLSX exports are planned. |
| Administrator | Partial | Verified account approval/disable, audit of decisions, teacher/class/session counts. Monitoring, announcements, reports of issues and privileged-access workflows are planned. |
| Independent hosting | Deployed and verified | Dedicated Miller Compass project in the Degenrates Vercel team. The dedicated Free school Supabase project is connected and migrated. The public faculty demonstration is verified on the canonical site. |
| Real-student pilot | Planned | School approval, retention and deletion, backup restore, device checks, real hosted Auth/Realtime validation and multi-classroom load tests. |
| Fictional demonstration | Browser-tested; hosted faculty flow verified | Three periods, four units, 17 CFUs, independent browser workspaces, five simulated scenarios, multi-device faculty rooms, 10-step tour and report exports. |
