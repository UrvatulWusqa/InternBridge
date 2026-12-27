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
- Late documents and logs are accepted and only marked as "Submitted late". There is no "counts / does not count" decision. "Document checks" lists them, also after the result. This replaces the guide, and an earlier version that had it.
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

- Every screen follows `docs/mockups/`, using the shared styles in `client/src/styles.scss` and the components in `client/src/app/shared/`. The mockups show the desktop; "Later changes" below covers smaller screens.
- Names and numbers in the mockups are sample data. If a mockup conflicts with the guide or this file, the guide and this file win.
- Menu items, dashboard cards and "Forgot your password?" appear only in the phase that builds them, so no link leads nowhere.
- The company website stays optional.
- The officer still confirms a permanent rejection in a dialog, which the mockups do not show.

## Phase 2 details

**Decisions**

- **Self-arranged host that already has an account:** the officer links the placement to that company, and its existing account evaluates the student.
- **Invited host contact:** can do everything an approved company can, including posting vacancies, because the officer checked the company.
- **Summer internship:** the officer marks it at approval. The student declares "not enrolled in other courses" in the agreement, and the internship cannot start without it. (The way to declare it changed later, see "Agreement and registration form".)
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
- The officer can mark the paper forms as received from the placement screen. (Replaced later, see "Agreement and registration form".)
- Match scores, interviews and supervisor suggestions belong to Phase 5. Until then, a shortlisted student can get an offer directly.

## Phase 3 details

- **Agreement:** the student, the faculty supervisor and the officer accept in any order. The name, date and time are recorded as the signature. If the supervisor is replaced before the start, the new one has to accept again. (Replaced later, see "Agreement and registration form".)
- **Status changes that depend on a date** happen when an internship is loaded. An internship becomes Active on its start date when everything is complete, and Documents due on the day after its end date.
- **Late work:** the first submission decides whether a log or document is late, so a later correction never makes it late.
- **Weekly logs** can be submitted from the first day of their week until the evaluation starts. Each is due on the day after its week. Only full weeks need a log.
- **Progress reports** follow the same rule for each full 3 weeks. The proposal is due 7 days after the start.
- **Final report and reflective summary** open in the last 7 days, are due 7 days after the end, and can be replaced until the evaluation starts. The evaluation starts after the end date once both are in, or when the officer starts it.
- **Reviews:** the site supervisor accepts the proposal, and faculty review the progress reports and the weekly logs. Approved work is locked. Work that was changed is reviewed again.
- **The company** sees the proposal, but not the weekly logs, the progress reports, the summary or the final report, because the student writes about the company there.
- **Drafts** of progress reports are visible only to the student.

## Phase 4 details

- **One company evaluation:** the company evaluates each intern once, after the internship ends, for the full 40 marks. This replaces the guide's average of a mid-internship and a final evaluation. When the internship ends the company gets an email, and the evaluation is due 7 days later. It can be late.
- **Who sees marks:** the officer sees all marks. The company and the faculty supervisor see only their own. The company sees "Completed" instead of Passed or Failed. The student sees everything, with the comments of both supervisors, once all marks are in.
- **Work that was never submitted** must get 0 marks. Late work is shown to the markers as submitted late, but never changes a mark by itself.
- **Drafts of marks** are private. Submitted marks are locked.
- **Reminders:** the officer can remind a company by email once a day.
- There is no background timer, so the email to the company goes out when someone first opens a page that loads the ended internship.
- All marks and limits are in `server/src/config/marking.js`.

## Phase 5 details

- **At-risk alerts** were left out by choice. Missing and late work is still visible on the dashboards.
- **Match score:** students and the company both see it. It never blocks an application. A vacancy without required skills has no score and comes last under "Best match".
- **Interviews are optional.** A shortlisted student can still get an offer directly. Each application has at most one coming interview.
- **Interview clash:** checked for the company and for the student. Back-to-back is allowed. When the student is busy with another company, the message does not say which one.
- **Moving on cancels:** an offer, a rejection or a withdrawal cancels an interview that has not happened yet.
- **Notifications** are shown to every role. The officer gets one when a company answers a request, and has a dashboard with everything else that waits. (More were added later, see "Notifications for the officer".) The last 50 are listed.
- **Statistics** count approved placements, so requests that wait, were rejected or were cancelled are not included. The term follows the start date: Spring is January to May, Summer June to August, Fall September to December.
- **Supervisor suggestion:** compares the expertise with the student's preferred field. Full supervisors are not listed.
- **Password reset:** the link works once and lasts 24 hours. The page gives the same answer for every email. A new password ends all older logins.

## Phase 6 details

- **Demo accounts** end in ".example", so the server never sends email to them. Their password comes from `DEMO_PASSWORD` and is not in Git.
- **The seeded internship** ended yesterday. Its last weekly log and its reflective summary are missing, because the evaluation starts and the logs lock as soon as both final documents are in.
- **A demo officer** on the live site can see real records too, like any officer. Keep `DEMO_PASSWORD` private.

## Later changes

- **Student email:** must be the student's own registration number at the university's domain, such as `FA23-BCS-101@isbstudent.comsats.edu.pk`. Capitals do not matter. This is checked at sign-up and for every row of the student list. The domain is in `server/src/config/constants.js` and in `client/src/app/shared/form-errors.ts`.
- **Demo students** keep their ".example" addresses, because an invented number at the real domain could belong to a real student. The demo script adds them directly, so the rule does not apply to them.
- **Confirming an email** needs the link and the password chosen at sign up. Opening the link changes nothing, because mail scanners such as Microsoft's open links before the person does. The link alone would also let someone sign up with a classmate's number and wait for it to be opened. Confirming signs the person in.
- **An old link** can be renewed with one click. The new one goes only to the address of its own account, so no email is typed.
- **Signing up again** is allowed while a student account is not confirmed. The new sign-up replaces the password and the link, so nobody can block a classmate.
- **A password reset** also confirms the email, because the link reached the inbox. This replaces the earlier rule for unconfirmed accounts.
- **Student addresses** cannot be used for a company, a site supervisor, a host contact or a faculty invitation.
- **Offers** cannot be accepted after their start date.
- **Documents stay visible:** starting the evaluation moves an internship to Marks and never deletes work. "Document checks" also lists all started internships, so a student does not leave that page. The confirmation shows what is submitted, late or missing. The officer and the faculty supervisor can open every submitted document and log in Marks and in the internship details, also after the result or a cancellation. Drafts stay private to the student, so they count as missing.
- **Asking a company for more information:** the officer ticks exact items, with an optional note for each. The list of items is in `server/src/config/companyRequests.js`. The company sees them on its dashboard and profile, in a notification and in the email, and answers exactly those. The API refuses a missing answer and anything that was not asked for.
- **After such a request** the company's other details are locked until the officer decides, also while the answer is being reviewed. The officer can ask again. Before a first request, a company can still correct its details as before.
- **Contact details** in a request are the name, job title and phone number. The login email cannot change.
- **Review history** keeps every request and answer, with the old value or document next to the new one. Replaced documents are therefore kept after an answer.
- **Older requests** have only a message. Those companies see it and can update all details and the document, as before.
- **Coming interview:** the student's dashboard shows the next one at the top, before any other task. The page loads again when the student returns to it.
- **Old interview times:** a notification is fixed text, so a message whose time no longer holds is crossed out and marked "Changed" or "Cancelled". This is worked out from the interview when the list is read, so older notifications are covered without changing stored data.
- **Interview place:** a video call needs a link from Google Meet, Zoom, Microsoft Teams or Webex in the form of a real meeting link, and an interview in person needs a building, a street or area, and a city. Nobody can check from outside whether a meeting or an address really exists, so the company can test the link or see the address on Google Maps before saving. The rules are in `server/src/services/interviewPlace.js`.
- **Company dashboard:** below the totals it shows the newest interns and applicants and the next interviews, after a new mockup from the project owner. The dark panel with the next task still appears when something waits.
- **Interview times** are shown with am and pm, in Pakistan time. The API still uses the 24-hour clock, because time inputs need it.
- **Templates and uploads:** students download the university's Word form, fill it in and upload it as a PDF. This replaces the online forms for the design proposal, the weekly logs and the reflective summary, which the guide describes. The final report was already an upload.
- **Progress reports** are still written online, because the university has no template for them.
- **Weekly logs:** the activity log template has one row for each week, so the student uploads the same growing file every week. Each week keeps its own due date and its own review. The company no longer sees or reviews the logs, which replaces the guide. Earlier company reviews of logs are not shown. Hours are now only inside the PDF.
- **Drafts** exist only for progress reports. An upload is submitted at once and can be replaced until a supervisor approves it or the evaluation starts.
- **Agreement and registration form:** the student downloads the template, fills it in, collects the signatures and uploads a PDF. This replaces the online acceptance by three people and the two "paper form received" ticks, which the guide and the earlier rules above describe.
  - Both uploads open once the faculty supervisor is assigned, because the agreement needs that person's signature.
  - The officer sees a form only after the student has submitted it. The officer then reads it in the page, and approves it or asks for changes with a comment.
  - The internship starts on its start date, once both forms are approved. If the last approval comes later, it starts at once with its original dates.
  - The placement shows "Documents submitted" once a form is in, "Changes asked" if one was sent back, and "Approved" once both are approved. These words come from the forms. The stored status stays "Awaiting agreement" until the start date.
  - A form can be replaced until it is approved. If the supervisor is replaced before the start, the student uploads the agreement again.
  - There is no separate consent form, because the university gave no template for one. The student's signature on the agreement is the consent.
  - For a summer internship, the student writes "not enrolled in other courses" on the agreement, and the officer checks it. This replaces the tick box.
  - The company never sees these forms, because they show the CGPA.
- **Who opens an uploaded file:** the student, their faculty supervisor and the officer. The company opens only the proposal of its own interns.
- **Template files** are uploaded by the officer and stored in the database, not in Git. Only .docx is accepted. Everyone who is signed in can download them.
- **All earlier data was deleted** from the live database on 27 December 2026 at the owner's request, after a backup outside Git. Only the officer, the student list and the templates were kept. No record with online text was left, so the code for it was removed.
- **PDF preview:** uploaded work is shown inside the page, with a link to open it in a new tab. On the Marks page the preview is below the marks, and starts with the final report. The company opens the proposal from "Interns". Its evaluation page shows only the evaluation form. The security headers allow frames only from the site itself and from memory.
- **Passwords:** a new one needs 8 characters or more with a capital letter, a small letter, a number and a symbol. Common passwords, one character repeated 4 times, and the person's own name, email or registration number are refused. A reset cannot reuse the current password. The API checks all of this for sign-up, invitations and resets, and the form shows the first five rules while typing. The rules are in `server/src/services/passwordService.js`.
- **Older passwords** that do not follow the rules still work for signing in, so nobody is locked out.
- **A tab that was open during an update** asks for files of the old version, which are gone. The app then loads the new version by itself and opens the page that was clicked. Without a connection it stays where it is and shows a message.
- **All screen sizes:** the app now works from 320px phones to large monitors. This replaces the earlier "Desktop only". The look and the content are the same everywhere.
  - Below 1200px, side columns move under the main content.
  - Below 1024px, the side menu becomes a bar at the top with a Menu button, and the notes on the sign-in and sign-up pages move below the form.
  - Below 768px, everything is in one column, and each table row becomes a block. Each cell then shows its column name, taken from its `data-label`. A new table column therefore needs both a heading and a `data-label`.
- **Browsers without a PDF viewer**, such as many on Android phones, show a message instead of an empty preview. The link to open the PDF works there too.
- **Notifications** load by themselves every 15 seconds while the tab is visible, and at once when the person returns to it. When the officer decides about a form, the notification to the student contains the comment.
- **A replaced faculty supervisor** gets a notification. Their older messages about that intern are crossed out, marked "Changed", and lead to "My interns", because they can no longer open the internship.
- **Notifications for the officer:** a company signs up or answers a request, an invited person accepts, a placement waits for approval, a student submits a form, a supervisor reviews a proposal or progress report, a company or faculty supervisor submits marks, and an intern is ready for the office marks. Reviews of weekly logs are left out, because there is one a week for every intern.
- **Checks before a company is approved:** the checklist does not block the approval. Every check is saved with the approval as done or not done, and the officer sees them on the company's page afterwards. The company does not see them. Companies approved earlier, or together with a self-arranged placement, have no saved checks, and the page says so.
- **Statistics page:** four totals (not started, running, finishing, completed), columns for the statuses in the order of the process, bars for the companies and a doughnut for the modes. Pointing at a part shows its share. With more than 8 companies, the smallest are shown together.
