# InternBridge implementation plan

Dec 26, 2026

Build InternBridge in six phases, and finish each phase’s tests before starting the next. This plan covers how to build it; `InternBridge_Development_Guide.md` covers what it must do.

## Setup

Prepare the accounts first, because an email or database problem can block Phase 1.

- [ ] Install Node.js, Git and the Angular CLI
- [ ] Create a private GitHub repository
- [ ] Create a MongoDB Atlas cluster and a database user
- [ ] In Atlas, allow connections from your laptop and from Render
- [ ] Create a Brevo account, verify the sender address and create an API key
- [ ] Send one test email through Brevo to a university address
- [ ] Create a Render account and connect the repository

### Environment variables

Keep the real values in `server/.env` locally and in Render’s settings online. Commit only `.env.example`.

| Variable | Purpose | Starting value |
| --- | --- | --- |
| NODE\_ENV | Development or production | development |
| PORT | API port | 3000 locally; Render sets its own |
| MONGODB\_URI | Atlas connection string | From Atlas |
| JWT\_SECRET | Signs login tokens | A long random string |
| JWT\_EXPIRES\_IN | Login length | 8h |
| APP\_URL | Address used in email links and CORS | http://localhost:4200 |
| BREVO\_API\_KEY | Sends email | From Brevo |
| EMAIL\_FROM | Verified sender address | Your verified sender |
| EMAIL\_TOKEN\_HOURS | Life of email links | 24 |
| MAX\_UPLOAD\_MB | Upload size limit | 10 |
| FIRST\_OFFICER\_EMAIL | Used once by the setup script | Your choice |
| FIRST\_OFFICER\_PASSWORD | Used once by the setup script | Your choice |

The login length, link life and upload limit are starting values. Change them here without touching the code.

## Project structure

The Angular client and the Express server live in one repository, so they can be deployed together.

```
internbridge/
  client/src/app/
    core/          auth service, guards, HTTP interceptor, API services
    shared/        layout, status badge, file upload, confirm dialog
    auth/          sign-up, login, email verification, invitations
    student/       student screens
    recruiter/     recruiter screens
    faculty/       faculty supervisor screens
    officer/       placement officer screens
  server/
    src/
      config/      database, environment, status changes, marks, evaluation criteria
      models/      one Mongoose model per collection
      routes/      one router per module
      controllers/ read the request, call a service, send the response
      services/    business rules, email, files, dates, marks
      middleware/  authentication, roles, validation, uploads, errors
      validators/  request rules
    scripts/       create first officer, load demo data
    tests/
  docs/            guide, this plan, policy, templates, DECISIONS.md
```

Keep business rules in `services`. Controllers stay short, and the rules can be tested without the browser.

## Shared code rules

Every module follows these rules, so build them once in Phase 1.

### API responses

- Success: `{ "data": ... }`
- Error: `{ "error": { "code": "INVALID_STATUS", "message": "...", "fields": {} } }`

| Code | Use |
| --- | --- |
| 400 | Invalid input |
| 401 | Not signed in, or the login has expired |
| 403 | Signed in, but the role is not allowed |
| 404 | Not found, or the record belongs to someone else |
| 409 | Duplicate record, or a status change that is not allowed |

### Permission checks

Each protected request passes three checks, in this order:

1. **Authentication:** the login token is valid and the account is active.
2. **Role:** the user’s role may use this endpoint.
3. **Ownership:** the record belongs to this student, company or assigned supervisor.

### Status changes

Store the allowed changes in `config/transitions.js`, and send every change through one service.

```
const application = {
  Applied:     ['Shortlisted', 'Rejected', 'Withdrawn'],
  Shortlisted: ['Interview', 'Offered', 'Rejected', 'Withdrawn'],
  Interview:   ['Offered', 'Rejected', 'Withdrawn'],
  Offered:     ['Accepted', 'Declined', 'Withdrawn']
};
```

The service also checks who is making the change. For example, only the student can accept an offer.

### Dates

Calculate dates in one service, using the Asia/Karachi time zone.

| Item | Due |
| --- | --- |
| Design proposal | Start date + 7 days |
| Weekly log *n* | Start date + 7 × *n* days |
| Progress report *n* | Start date + 21 × *n* days, up to the end date |
| Mid-internship evaluation | Halfway between start and end |
| Final report, reflective summary, final evaluation | End date + 7 days |

Reject an internship shorter than 42 days.

### Marks

```
const marks = {
  passMark: 60,
  company: { max: 40, method: 'average of site-mid and site-final' },
  faculty: { finalReport: 20, logsAndProgress: 20 },
  office:  { proposal: 5, weeklyLogs: 5, finalReport: 10 }
};
```

The server calculates every total and ignores totals sent by the browser.

## Screens

Each role gets its own menu and routes, protected by an Angular route guard.

| Area | Screens |
| --- | --- |
| Public | Login, student sign-up, recruiter sign-up, verify email, accept invitation |
| Student | Dashboard, profile, vacancies, vacancy details, my applications, self-arranged request, my internship, weekly logs, documents, result |
| Recruiter | Dashboard, company profile, vacancies, vacancy form, applicants, interviews, my interns, intern details, evaluation form |
| Faculty supervisor | Dashboard, assigned interns, intern details, log and report review, marks form |
| Placement officer | Dashboard, student list import, companies, company review, placements, supervisor assignment, invitations, document checks, marks form, statistics |

The intern details screen is one shared component. It shows the timeline, documents, logs and evaluations, and displays only the actions that the signed-in role may take.

Every list needs a loading, empty and error message. Every form shows errors beside the field and disables its button while saving.

## Phase 1: Foundation

At the end of this phase, all four roles can sign in on the live site.

**Backend**

- [ ] Create the Express app with database connection, error handler and health check
- [ ] Add models: users, eligibleStudents, studentProfiles, facultyProfiles, companies, recruiterProfiles, verificationTokens
- [ ] Add login, JWT, role and ownership middleware
- [ ] Write the script that creates the first officer
- [ ] Import the student CSV and report invalid or duplicate rows
- [ ] Add student sign-up: match registration number and email, then check semesters and CGPA
- [ ] Add recruiter sign-up with company details, SECP or NTN number and a PDF document
- [ ] Add email verification, resend and faculty invitations through Brevo
- [ ] Add company review: approve, reject, ask for more information, suspend
- [ ] Store uploads in GridFS with permission checks on download

**Frontend**

- [ ] Create the layout, role menus, route guards and token interceptor
- [ ] Build the public screens
- [ ] Build the officer’s student import, company review and invitation screens

**Tests**

- [ ] A student who is not on the list cannot sign up
- [ ] A used or expired email link is rejected
- [ ] A recruiter cannot open an officer endpoint

**Deploy**

- [ ] Put the first version on Render and test login and email there

## Phase 2: Placement

At the end of this phase, both routes produce an approved internship with a faculty supervisor.

**Backend**

- [ ] Add models: vacancies, applications, internships
- [ ] Add student profile, skills and CV upload
- [ ] Add vacancy create, edit, close and search
- [ ] Add applications with a unique student and vacancy index
- [ ] Add shortlist, reject, offer, accept, decline and withdraw
- [ ] Add self-arranged placement requests
- [ ] Add placement approval and faculty supervisor assignment
- [ ] For self-arranged placements, approve the host company and invite its contact

**Accepting an offer** runs in one MongoDB transaction. If any step fails, nothing is saved.

1. Check that the offer is still open, a seat is free and the student has no internship in progress.
2. Mark the application as Accepted.
3. Withdraw the student’s other open applications.
4. Create the internship as Pending approval.
5. Close the vacancy if that was the last seat.

**Frontend**

- [ ] Build the student profile, vacancy, application and self-arranged screens
- [ ] Build the recruiter company, vacancy and applicant screens
- [ ] Build the officer placement and supervisor assignment screens

**Tests**

- [ ] An unapproved company cannot post a vacancy
- [ ] A student cannot apply twice or after the deadline
- [ ] Accepting an offer withdraws the other applications
- [ ] Two students cannot take the last seat
- [ ] A status change that is not listed is rejected

## Phase 3: Internship

At the end of this phase, an intern can submit every document and supervisors can review them.

**Backend**

- [ ] Add models: documents, weeklyLogs
- [ ] Add the agreement with acceptance by student, faculty supervisor and officer
- [ ] Add the officer’s received checks for the paper consent and registration forms
- [ ] Add the date service and work out statuses when an internship is loaded
- [ ] Add the design proposal, with acceptance by the site supervisor
- [ ] Add weekly logs with separate site and faculty reviews
- [ ] Add progress reports and the reflective summary
- [ ] Add the final report upload, PDF only
- [ ] Mark late submissions, and let the officer decide whether they count
- [ ] Let the officer start evaluation when documents are missing

**Frontend**

- [ ] Build the shared intern details screen with a timeline
- [ ] Build one form for each document, using the fields in the guide
- [ ] Build the weekly log screen for students and the review screens for supervisors
- [ ] Show each document as Not submitted, Submitted, Late or Reviewed

**Tests**

- [ ] An internship does not start until the agreement and paper form checks are complete
- [ ] A supervisor cannot open an intern who is not assigned to them
- [ ] A second log for the same week is rejected
- [ ] Due dates are correct for 6-week and 8-week internships

## Phase 4: Evaluation

At the end of this phase, a test internship shows the correct total and result.

**Backend**

- [ ] Add the evaluations model with one record per internship and type
- [ ] Add the 10-criterion company form for the mid-internship and final evaluations
- [ ] Add the faculty supervisor’s and officer’s marks
- [ ] Calculate the total, and lock each evaluation once submitted
- [ ] Hide the result from the student until all marks are in

**Frontend**

- [ ] Build the recruiter’s rating form with a running total
- [ ] Build the faculty and officer marks forms beside a list of submitted, late and missing work
- [ ] Build the student’s result screen

**Tests**

| Mid | Final | Company | Faculty | Office | Total | Result |
| --- | --- | --- | --- | --- | --- | --- |
| 32 | 36 | 34 | 33 | 17 | 84 | Pass |
| 25 | 26 | 25.5 | 24 | 10.5 | 60 | Pass |
| 25 | 26 | 25.5 | 24 | 10 | 59.5 | Fail |

- [ ] The three examples above give the listed results
- [ ] A mark above its limit is rejected
- [ ] A submitted evaluation cannot be changed
- [ ] A recruiter cannot enter faculty or office marks

## Phase 5: Extra features

Build these in order and stop when time runs out. The first two are used in the demo.

1. **Match score and missing skills:** compare skills in lower case. If a vacancy lists no skills, show no score.
2. **Interviews:** schedule, move and cancel. Two interviews clash when each one starts before the other ends.
3. **Statistics:** count placements by company, mode and status with MongoDB aggregation, and show them in Chart.js.
4. **Notifications:** create one when an application, placement, document review or result changes.
5. **At-risk alerts:** show interns who missed two weekly logs in a row.
6. **Supervisor suggestion:** list supervisors whose expertise matches first, then those with the fewest interns. Leave out anyone who is full.
7. **Password reset:** reuse the email token code, and show the same message whether or not the email exists.

**Tests**

- [ ] 4 of 5 required skills gives 80%
- [ ] Overlapping interviews are rejected, and back-to-back interviews are allowed
- [ ] Two missed logs in a row trigger the alert; one does not

## Phase 6: Final check and deployment

At the end of this phase, the demo script in the guide runs on the live site without errors.

### Demo data

The script that loads demo data can be run again safely, and it touches only records marked as demo data.

- [ ] One officer, two faculty supervisors, two companies and four students, all invented and already verified
- [ ] One company waiting for approval
- [ ] One student who matches 4 of 5 skills for the demo vacancy
- [ ] One internship near completion, with one weekly log left and no final marks

### Render

1. Build the Angular app, then install the server packages.
2. Start the Express server, which serves the built Angular files.
3. Send every address outside `/api` to Angular’s `index.html`, so that refreshing a page works.
4. Add the environment variables, and set `APP_URL` to the live address.

⚠️ A free Render service [sleeps after 15 minutes without traffic](https://render.com/docs/free) and takes about a minute to wake. Open the site shortly before the demo.

Render’s free service also loses local files when it restarts, which is why uploads go to GridFS.

### Final checks

- [ ] All automated tests pass
- [ ] Each role has been tested by hand on the live site
- [ ] Opening another user’s record by changing the address is refused
- [ ] Refreshing any page works
- [ ] No passwords or keys are in Git
- [ ] The README explains setup, demo accounts and how to run the tests
- [ ] The demo script has been rehearsed once from start to finish
