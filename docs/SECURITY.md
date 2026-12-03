# Security and student privacy

A verified school-domain mailbox and individual invitation identify a registration candidate. An administrator confirms NEMS employment and approves classroom access. Grant administrative authority out of band to an identified, verified account. School domains alone cannot distinguish students from teachers.

Students use a temporary six-digit code, a first name and last initial, and a teacher-supervised device claim. A name is weak identification. Teachers check who is present, approve new registrations and release incorrect claims. The browser holds an opaque, HTTP-only credential. The server verifies scope and expiry on each request. Never request lunch codes, school IDs, passwords for students, or family addresses.

Keep answer keys, rosters and explanations inside separate teacher-only projections. Share only explicitly released anonymous question results with the projector. Use database time and a unique response per student and attempt. Preserve empty, absent and skipped evidence separately. A low participation warning is independent of the instructional recommendation.

School approval must cover data access, authorized staff, communication channels, retention, access requests, deletion, incident ownership and tested backup recovery. First names and last initials linked to responses are still identifiable in a classroom. Do not send student-level data to external analytics or AI services. An independent development project does not imply district endorsement.

https://studentprivacy.ed.gov/faq/i-want-use-online-tool-or-application-part-my-course-however-i-am-worried-it-violation-ferpa


Supabase Auth owns identity linking. Protected operations verify Auth and stored approval. Google uses PKCE with the canonical HTTPS callback and basic identity scopes. New teachers must match an exact invitation and allowed school domain. User-provided metadata can supply display text only. Domain and invitation tables start empty.

The demo uses 72 generated identities in the teacher workspace. Its history and visitor edits stay in the browser tab and expire after 45 minutes. Faculty rooms accept only numbered aliases from a fixed list. The database stores hashed host and device credentials, expires access using its own clock and reclaims expired room rows on new admissions. A cap of 80 rooms and server-side rate limits bound usage. Revoking a faculty seat clears its device claim. The gateway key is a Vercel sensitive secret. Only its digest is stored in Supabase.
