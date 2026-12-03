# Miller Compass

**Guiding instruction. Growing students.**

Miller Compass is an independent formative assessment workspace designed for Noblesville East Middle School. Teachers can prepare a check once, run it across periods and use response evidence to choose the next instructional step.

## Try it

Open the [interactive demo](https://miller-compass.vercel.app/demo) to explore Robin Ellis’s fictional seventh-grade mathematics classes. There are three periods of 24, four curriculum units and 17 five-question checks. The August–December history includes absences, unfinished work and a matched distributive-property follow-up.

- **Simulated Classroom** plays five selectable scenarios without participants. Choose a scenario, approve the arriving class, launch the question, then release the anonymous distribution.
- **Interactive Classroom** opens a temporary QR lobby for staff meetings. Participants use fixed fictional identities. Run a check, finish it and open the returning-student lobby. Rooms expire after 45 minutes.
- **Student Analytics**, **Interventions**, **My PLCs** and **Parent Reports** use the same interface as the teacher workspace. The optional guided tour covers ten steps. Browser-only edits stay with the visitor and can be reset.

The local practice workspace runs real classroom database procedures against embedded PostgreSQL. It uses a local account and email simulator. Each browser or private window can act as a different teacher, student or projector on the same computer.

```sh
npm ci
npm run practice
```

Open `http://127.0.0.1:3000`. Register the invited address `teacher@school.test` with a password of at least 12 characters. Open the fictional email link and verify the address. In another browser profile, sign in as `admin@school.test` with `Compass-Practice-26!` and approve that teacher under **Administrator**. These fixture credentials work only in the local rehearsal.

Create a school year and class, open **My Curriculum → Create assessment**, and choose **Use the five-question example** or write your own. Publish, choose **Launch CFU**, and open the lobby. On the same computer, open the student join link in a separate private window. Scanning a loopback URL on a separate device requires a connected hosted environment. Use fictional names.

## Stack

Next.js App Router, TypeScript, React, Supabase Auth, PostgreSQL and private Realtime Broadcast. The database owns deadlines, scoring, immutable versions and access decisions. The projector reads a separate anonymous projection. An unconfigured deployment serves a public fictional rehearsal. Account registration and classroom writes require an explicitly configured, invitation-only backend.

## Project documentation

- [Development roadmap](docs/ROADMAP.md)
- [Feature status](docs/FEATURES.md)
- [Database design](docs/DATABASE.md)
- [Security and student privacy](docs/SECURITY.md)
- [Google sign-in setup](docs/GOOGLE-SIGN-IN.md)
- [Known issues](docs/KNOWN_ISSUES.md)
- [Testing checklist](docs/TESTING.md)
- [Deployment and backup instructions](docs/DEPLOYMENT.md)
- [Change log](CHANGELOG.md)
