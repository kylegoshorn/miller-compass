# Testing checklist

## Verified on December 3, 2026

The production build and type check passed. Fifteen database tests and six Chromium browser tests cover the invitation gate, one-time administrator setup, classroom workflows, demo isolation, countdown visibility, report exports, PLC permissions and suppression. An additional live test on the canonical Vercel site ran a faculty lobby with three independent cookie jars. It verified the eligible roster, duplicate prevention, submitted answers, withholding and release, session analysis, a second lobby and reset. The security advisor reported informational findings for private tables that deliberately have RLS with no direct-read policies. All 28 application tables have RLS enabled.

Supabase’s live Auth settings have email/password enabled, email confirmation required, anonymous Auth disabled and Google disabled pending configuration. Hosted Google consent, identity linking, confirmation email delivery and password recovery require a school mailbox and provider setup. Use fictional participant identities until pilot approval.

## Repeatable local checks

Run `npm ci`, `npm run typecheck`, `npm test` and `npm run build` with Node 24. Install Chromium for Playwright, then run `npm run test:browser`. To use an installed browser, set `CHROMIUM_PATH` to its executable. Browser tests start the production build on loopback port 3198 with a fresh temporary database. They exercise fictional credentials and records only.

- Teacher registration, mailbox verification, administrator approval, private dashboard and arbitrary periods.
- Five timed questions, QR decoding, supervised first registration, returning-name lookup, expiration, reconnection and saved results.
- Server deadlines, pause, skip, repeat, duplicate claims, answer release and anonymous projector views.
- Unrounded 70% and 85% thresholds, missing responses, absence and limited evidence.
- Student countdown visibility while scrolling, projector sizing, pause, extension across a minute, final-ten-second text, dark mode and expiry.
- Two-teacher isolation, PLC role checks, independent CFU copies, intervention notes and single-student reports.
- The example workspace, five live simulation scenarios, the optional tour, response-based charts and individual CSV export.
- Faculty room isolation, pending and returning seats, duplicate decisions, timer controls, question release and reset.

Embedded PostgreSQL exercises the application migrations and database roles. Mail, Google, and Realtime transport have separate hosted acceptance checks.

## Hosted acceptance and release

| Check | Evidence required |
| --- | --- |
| Migration history and permissions | Verify the dedicated project reference, exact migration names and versions, RLS, grants, security advisors, and zero production seed records. |
| Vercel and faculty room | Confirm the canonical URL, homepage and private room expiry. Join from a second browser context and compare persisted responses. |
| School Google OAuth | Complete consent, PKCE return, email verification, linking an existing verified account, approved teacher return and rejection of an uninvited account. Requires school-provided provider credentials. |
| First teacher | Approve the verified administrator out of band, assign an exact invitation, test actual mail delivery and password recovery. |
| Realtime | Test private broadcast delivery, reconnect, mobile suspend and polling fallback on a school network. |
| Privacy and capacity | Perform physical Chromebook, projector, keyboard/screen-reader and multi-classroom load testing. Document school approval, storage region, backup restore, deletion and retention before using identifiable student information. |
