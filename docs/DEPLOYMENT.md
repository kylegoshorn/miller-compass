# Deployment

## Current destinations

Miller Compass uses the separate Vercel project `miller-compass` and the school-owned [Miller Compass Supabase project](https://supabase.com/dashboard/project/mbuuaomsztjauhcujawf). The verified Free organization is `xukmtpgdhttbpktngjor`. The project reference is `mbuuaomsztjauhcujawf`, in Canada Central. The GitHub repository is [kylegoshorn/miller-compass](https://github.com/kylegoshorn/miller-compass). Only the new school Supabase connection is authorized here.

## Dedicated Supabase development project

1. Verify the project reference and compare its migration history with the repository. The tracked SQL files were installed on an empty project. Apply pending migrations only. The admission trigger applies to all Auth users in this dedicated project.
2. Use the tracked order on a fresh development database. The scripts create the private `compass` schema, role-restricted public RPCs, Auth admission triggers and a Realtime receive policy. Leave `compass` out of the exposed Data API schemas. Verify that hosted default privileges on all routines match the grants in these migrations. Run Supabase database advisors.
3. Use verified email/password. For optional Google access follow [the provider setup](GOOGLE-SIGN-IN.md). Disable anonymous sign-ins and unused providers. Set the Site URL and exact app redirects in [the setup guide](GOOGLE-SIGN-IN.md). The default PKCE links work in the requesting browser. For cross-device confirmation and recovery, configure email templates with `{{ .SiteURL }}/confirm?token_hash={{ .TokenHash }}&type=signup` and `{{ .SiteURL }}/confirm?token_hash={{ .TokenHash }}&type=recovery`. Approval and the database invitation trigger protect admission even if someone goes directly to the Auth API. Configure approved SMTP before sending real invitations.
4. An authorized database operator adds the approved staff domain and exact invited administrator email in a single transaction, then records that exact invitation in `compass.first_admin`. The database completes this one-time grant after the mailbox is verified and the profile is complete, and writes an audit event. The designated school address is held in the private database only. Subsequent teachers require individual invitations and manual approval.
5. In Vercel set the variables listed in `.env.example` for the exact environment. `COMPASS_GATEWAY_KEY` and `COMPASS_RATE_SECRET` are server secrets. Generate independent random 32-byte gateway and rate-limit secrets. Encode each in hex. Register only the SHA-256 digest of the gateway hex string in compass.gateway_keys. Use the project URL and publishable key for the two public variables. Use distinct development and production credentials. The single-browser simulation requires no credentials. The cross-device faculty room uses the server gateway.
6. Verify a hosted confirmation email, recovery, two-teacher isolation, student reconnect, closed session access and private channel delivery. Keep all pilot records fictional until school approval.

## Vercel

Use Node 24, Next.js framework detection, the repository root, the lockfile and default build command. The site can serve the fictional demo at the preferred domain without any database configuration. A protected development deployment must use its own canonical HTTPS `COMPASS_ORIGIN`. A production deployment containing identifiable records requires explicit approval.

## Cost and capacity

Supabase Free currently allows two active free projects across organizations in which the account is an owner or administrator. Free includes 500 MB of database space. Its default Realtime connection limit is 200. Five 30-student classes plus teacher and projector tabs already use about 160 connections. Seven such classes could need roughly 224. Measure concurrent connections, messages, egress, database growth and response time before a schoolwide pilot. Supabase Pro starts at $25/month and includes seven days of daily backups. Vercel Hobby is for eligible personal, noncommercial use. Review plan eligibility, usage and team requirements with the school before a pilot. Any paid change requires approval.

[Supabase billing](https://supabase.com/docs/guides/platform/billing-on-supabase) · [Supabase pricing](https://supabase.com/pricing) · [Realtime quotas](https://supabase.com/docs/guides/realtime/limits) · [Vercel Hobby](https://vercel.com/docs/plans/hobby)

## Backup, retention and restoration

Public faculty rooms contain fixed fictional aliases and expire after 45 minutes. The local rehearsal persists in `.practice/` on its host. Stop the rehearsal before copying its directory. For an approved hosted pilot, choose a school-approved encrypted backup destination and retention interval, restrict access, document how exports and provider backups expire, and restore a backup into an isolated project. Verify counts, teacher permissions, retained versions and representative reports after restore. Allowlist only approved recipients. Managed backup availability depends on the Supabase plan. Hosted backup automation, restore drills and retention policy enforcement are release work.
