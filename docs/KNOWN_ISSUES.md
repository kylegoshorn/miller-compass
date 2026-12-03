# Known issues

- School Google OAuth requires an authorized OAuth client, exact redirects, and an approved adult test identity. Account linking and Google’s hosted return require a live acceptance test. The verified-email and administrator gates remain active.
- A classroom pilot still needs approved email delivery, administrator bootstrap, retention/deletion rules, a restore drill, and a school review of the selected Canada Central database region. Supabase Realtime WebSockets and concurrent classroom capacity need testing on the school network.
- The faculty demo has a 45-minute lifetime, 24 fixed aliases and one five-question assessment. It refreshes across devices approximately every three seconds. It is designed for a staff meeting. The browser simulation supports the prepared question sets and five scenarios. The public demo issues no production accounts.
- Live registration in a real teacher workspace uses limited names with classroom supervision. Student transfers, safe merging, batch roster import and optional PINs are pending.
- For interventions the current minimum is three responses. Low participation is below 70%. In PLC reports, a question needs at least three contributing teachers, ten responses overall and five responses per participating classroom session. Repeated attempts use the earliest eligible closed attempt. A privacy review of these limits is pending.
- The PLC view shows common assessment questions separately. Institutional growth estimates, shared folder coauthoring and automated PLC intervention assignment are future work.
- Family reports currently support per-student section choices, print-to-PDF, templates and evidence CSV. Batch files, direct PDF downloads and Excel workbooks remain planned.
- The dashboard lists up to 80 recent sessions. Full-year evidence is available through class analytics. A schoolwide load test should establish pagination and aggregation limits before a broad rollout.
