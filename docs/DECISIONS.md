# Decisions

Answers given after the development guide was written. Where this file and the guide differ, follow this file.

## Gaps settled on 26 December 2026

| # | Topic | Decision |
| --- | --- | --- |
| 1 | Second recruiter from the same company | Rejected. One account per company registration number |
| 2 | CSV contains a student already in the system | Update their details, but never the email of a claimed account |
| 3 | Recruiter uses a free email address (Gmail etc.) | Accepted, with a warning shown to the officer |
| 4 | Company suspended | Hide its vacancies and block new offers; current internships can finish, and the recruiter can still sign in |
| 5 | Dates, weekly hours and site supervisor for platform placements | The recruiter enters them in the offer |
| 6 | SECP/NTN number of a self-arranged host company | Optional for the student; the officer must add it before approval |
| 7 | Officer rejects or cancels a platform placement | The seat is freed and the vacancy reopens if its deadline has not passed. Withdrawn applications stay withdrawn |
| 8 | Technical vacancies only | A fixed list of technical categories, plus a recruiter declaration |
| 9 | Summer internships | The officer marks the internship as summer at approval, which needs the student's declaration |
| 10 | Agreement finished after the start date | The internship becomes Active at once, with its original dates |
| 11 | Documents that start Under evaluation | Final report and reflective summary |
| 12 | Company never submits an evaluation | The internship stays open and the company can submit late. The officer sees which company evaluations are overdue |

## Additions

- **Render build:** the root build command installs the client packages including dev dependencies, because the website build needs them and `NODE_ENV=production` makes npm skip them. The server is installed without dev dependencies, because they are only for tests and one of them downloads a whole MongoDB server.
- **Time zone:** all dates use Asia/Karachi in code and tests, never the time zone of the computer.
- **Company rejection is permanent:** the officer must confirm it, and the screen suggests "More info needed" for mistakes that can be fixed.

## Smaller choices

- Six weeks means 42 days, counting both the start and the end date. A 6-week internship has 6 weekly logs and 2 progress reports.
- Late documents and logs carry a "counts / does not count" field set by the officer. It informs the markers and never changes marks.
- A rejected company cannot reapply.
- The complaints form in the Student Guide is not part of the system.

## Versions

- Node.js 24.12.0 with Angular 21, because Angular 22 needs Node.js 24.15 or later.
- Development uses the Atlas database `internbridge_dev`; the live site uses `internbridge`. Tests use a temporary local replica set, because transactions need one.

## Phase 1 details

- `GET /api/invitations` was added, so that the officer can see who has accepted. Only officers can use it.
- After approval a recruiter can change only the website, because the officer checked the other details.
- A recruiter sign-up that was never verified is removed when someone signs up again with the same email or company number, once its email link has expired. Otherwise a mistyped email would block the company forever.
- The login is kept in the browser tab's session storage. Closing the tab signs the person out, and four roles can be open in four tabs.

## Screen design

- Every screen follows `docs/mockups/`, using the shared styles in `client/src/styles.scss` and the components in `client/src/app/shared/`. Desktop only.
- Names and numbers in the mockups are sample data. If a mockup conflicts with the guide or this file, the guide and this file win.
- Menu items, dashboard cards and "Forgot your password?" appear only in the phase that builds them, so no link leads nowhere.
- The company website stays optional.
- The officer still confirms a permanent rejection in a dialog, which the mockups do not show.

## Phase 2 details

**Decisions**

- **Self-arranged host that already has an account:** the officer links the placement to that company, and its existing account evaluates the student.
- **Invited host contact:** can do everything an approved company can, including posting vacancies, because the officer checked the company.
- **Summer internship:** the officer marks it at approval. The student declares "not enrolled in other courses" in the agreement, and the internship cannot start without it.
- **Open applications during a self-arranged request:** they stay open, but the student cannot accept an offer while the request is waiting. Approval withdraws them.
- **Offers** must include the start and end dates, weekly hours, mode and site supervisor, and last at least 42 days.
- **Seats** can never be reduced below the number already filled.
- **More offers than free seats:** allowed. The company is warned first that the first student to accept gets the seat, and must confirm.

**Smaller choices**

- A student needs a contact number and a CV before applying. Companies do not see the CGPA.
- Once someone has applied to a vacancy, only its description, deadline and seats can change. Only drafts can be deleted.
- An offer from a suspended company cannot be accepted until the company is approved again.
- "Approve and assign" does both steps at once. A faculty supervisor who is full cannot be chosen.
- The host company of a self-arranged request is created only when the officer approves the placement, so refused requests leave nothing behind.
- The officer can mark the paper forms as received from the placement screen.
- Match scores, interviews and supervisor suggestions belong to Phase 5. Until then, a shortlisted student can get an offer directly.

## Phase 3 details

- **Agreement:** the student, the faculty supervisor and the officer accept in any order. The name, date and time are recorded as the signature. If the supervisor is replaced before the start, the new one has to accept again.
- **Status changes that depend on a date** happen when an internship is loaded. An internship becomes Active on its start date when everything is complete, and Documents due on the day after its end date.
