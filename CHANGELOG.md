# Change log

## December 3, 2026

- Enlarged the question countdown on student, teacher and projector screens. The timer stays in view on phones and displays “Ending soon” during the final ten seconds.
- Adopted “check for understanding (CFU)” throughout the teacher workflow, guided demo, PLC results and parent-report exports.
- Connected the dedicated free school Supabase project in the Miller Compass organization. Added the private workspace schema, approved-teacher policies, versioned assessments, supervised classroom sessions, materials, interventions, report templates, PLCs and opt-in aggregate contributions.
- Added the school password and Google PKCE sign-in paths, provider setup guide and a profile-completion step. Google registration still needs an invitation, a verified school address and administrator approval.
- Added a seventh-grade math demonstration with three periods of 24 fictional students, 17 prepared checks, four units and August–December evidence. Added five simulation scenarios, a ten-step tour, isolated multi-device faculty rooms, matched student comparisons and individual reports.
- Introduced an expiring demo state store and a restricted server gateway. The hosted app uses a publishable Supabase key and a scoped server capability. It does not need a project-wide service-role key.
- Added coverage for the full first-and-returning teacher/student flow, anonymous projection, privacy boundaries and demonstrations. Hosted provider and school-network acceptance are tracked separately.
- Configured the one-time private administrator invitation and verified the public faculty room on the canonical Vercel deployment. The verified first administrator is activated only after profile completion.
