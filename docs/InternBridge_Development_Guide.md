# InternBridge development guide

Dec 26, 2026

InternBridge manages COMSATS Computer Science internships from company approval to the final Pass/Fail result. The working project is due Dec 27, 2026.

## Scope and confirmed decisions

The system covers on-site, virtual and hybrid internships of at least 6 weeks. One person builds it, in phases.

| Topic | Decision |
| --- | --- |
| Stack | MongoDB, Express, Angular, Node.js |
| Roles | Student, recruiter, faculty supervisor (mentor), placement officer (Internship Office) |
| Site supervisor | The recruiter account submits the company evaluations |
| Placement | Platform vacancies, or self-arranged with officer approval |
| Documents | Online forms; the final report is uploaded |
| Student verification | Match against the officer’s CSV list, then a link to the university email |
| Company verification | Work email link and registration number (SECP or NTN in Pakistan), then officer review |
| Marks | Company 40, faculty supervisor 40, Internship Office 20; pass at 60 |
| Demo | Deployed online |

**Out of scope:** Fiverr and Upwork internships, chat, payments, video calls, a mobile app and AI résumé parsing.

## Policy decisions

All of these points are settled. They cover what the policy and templates leave out or state in two different ways.

| Topic | Decision |
| --- | --- |
| Student list columns | Registration no., name, university email, program, completed semesters, CGPA |
| Student email check | The sign-up email must match the email on the student list, so no fixed domain is needed |
| Company registration number | SECP or NTN; one is enough, and the recruiter selects which type it is |
| Hosting and email | Render, MongoDB Atlas and Brevo |
| Consent and course registration forms | Handled on paper; the officer marks each as received |
| Signatures | A tick box that records the person’s name, date and time |
| Late submissions | Accepted and marked as late; the officer decides whether they count |
| Report format | 10–15 pages, Times New Roman, 12 pt, 1.5 spacing, justified |
| Company evaluation form | The department’s Site Supervisor Evaluation Form: 10 criteria, 4 marks each |
| Company marks | Average of the mid-internship and final evaluations, each out of 40 |
| Faculty supervisor marks | Final report 20, weekly logs and progress reports 20 |
| Internship Office marks | Design proposal 5, weekly logs 5, final report 10 |

## Roles and permissions

Every permission is checked by the API, not only hidden in the interface.

| Role | Can do | Cannot do |
| --- | --- | --- |
| Student | Edit own profile, apply, answer offers, request a self-arranged placement, submit own documents | See other students’ data or change marks |
| Recruiter | Manage own company and vacancies, review own applicants, schedule interviews, make offers, review logs and evaluate own interns | Post vacancies or see students before approval |
| Faculty supervisor | View assigned interns, review their logs and reports, give feedback and marks | See unassigned interns |
| Placement officer | Upload the student list, verify companies, approve placements, assign supervisors, check documents, enter office marks, view statistics | Change marks given by the company or faculty supervisor |

**Account creation**

- Students and recruiters sign up publicly and must verify their email.
- Officers invite faculty supervisors by email.
- A setup script creates the first officer account.
- For a self-arranged placement, the officer checks and approves the host company, then invites its contact, so that someone can submit the company evaluation.

**Eligibility:** students need at least four completed semesters and a CGPA of 2.0. In a summer semester they must also declare that they are not enrolled in other courses.

## Internship workflow

Both placement routes meet at officer approval, because the policy requires it before any internship starts.

1. The officer uploads the eligible student list and approves companies.
2. The student gets a placement, by one of two routes:
   - **Platform:** apply to a vacancy, get shortlisted, interview if needed, and accept an offer.
   - **Self-arranged:** submit the host company, role, supervisor, mode and dates.
3. The officer approves the placement and assigns a faculty supervisor.
4. The student, faculty supervisor and officer accept the agreement.
5. The internship runs, with logs, progress reports and a mid-internship company evaluation.
6. The student submits the final documents, and the company submits its final evaluation.
7. The faculty supervisor and officer enter marks, and the system shows Pass or Fail.

### Statuses

The API rejects any change that is not listed here.

| Record | Main path | Other outcomes |
| --- | --- | --- |
| Company | Email unverified → Pending review → Approved | More info needed, Rejected, Suspended |
| Application | Applied → Shortlisted → Interview → Offered → Accepted | Rejected, Declined, Withdrawn |
| Internship | Pending approval → Awaiting supervisor → Awaiting agreement → Active → Documents due → Under evaluation → Passed or Failed | Rejected, Cancelled |

**Company**

- Pending review can lead to Approved, More info needed or Rejected.
- More info needed returns to Pending review when the company replies.
- The officer can suspend an approved company and approve it again later.

**Application**

- Shortlisted can go straight to Offered when no interview is needed.
- The recruiter can reject an application before making an offer.
- The student can decline an offer, or withdraw at any point before accepting one.

**Internship**

- **Active** starts on the start date, once the agreement is accepted by all three people and both paper forms are marked as received.
- **Documents due** starts after the end date.
- **Under evaluation** starts when the final documents are in. The officer can also move an internship here with documents missing, so that it does not stay open forever.
- **Passed or Failed** is set when all three sets of marks are submitted.
- The officer can reject a placement at Pending approval, or cancel an internship before Under evaluation.

Work out date-based statuses, due dates and alerts when data is requested, not with a background timer.

### Business rules

- Only approved companies can post vacancies.
- A student can apply once to each vacancy, before its deadline.
- Accepting an offer withdraws the student’s other applications and creates the internship in one database transaction.
- A student can have only one internship in progress. A vacancy closes when all its seats are filled.
- Vacancies must be technical. Content writing, data entry, customer support, translation, graphic design, video editing and clerical work are not allowed.
- Two missed weekly logs in a row mark an intern as at risk.

## Documents and deadlines

The system calculates each due date from the internship’s start and end dates.

| Document | Due | Completed by | Main fields |
| --- | --- | --- | --- |
| Agreement form | Before start | Student; accepted by faculty supervisor and officer | Student details, field, mode, office hours per week, duration, dates, supervisors, agreement statement |
| Design proposal | Week 1 | Student; accepted by site supervisor | Career goal, learning objectives, placement overview, supervisor details, scope, activities, tools, deliverables, coursework, comments |
| Activity log | Every week | Student; reviewed by both supervisors | Week number, tasks performed, hours |
| Progress report | Every 3 weeks | Student | Work done, problems faced, plan for the next period |
| Company evaluation | Midpoint and completion | Recruiter | Ten ratings, comments, supervisor name, email and date |
| Final report | Within 1 week of completion | Student | PDF upload using the university template |
| Reflective summary | Within 1 week of completion | Student | Personal evaluation, relevance to goals, suggestions for improvement |

The final report’s appendices ask for the offer letter and the completion certificate. The student includes both in the uploaded PDF. The printed, spiral-bound copy still goes to the Internship Office by hand.

## Marking

A student passes with at least 60 of 100 marks. Half marks are kept, and totals are not rounded up.

| Evaluator | Marks | Based on |
| --- | --- | --- |
| Company (site supervisor) | 40 | Average of the mid-internship and final evaluations |
| Faculty supervisor | 40 | Final report 20; weekly logs and progress reports 20 |
| Internship Office | 20 | Design proposal 5; weekly logs 5; final report 10 |

- Each evaluator enters only their own marks, and marks lock once submitted.
- The result stays hidden from the student until all three parts are complete.
- Keep the mark divisions in one configuration file, so that a policy change does not need a rewrite.

The officer and faculty supervisor type in their marks. The system shows what was submitted, missing or late, but does not mark automatically.

### Company evaluation form

The recruiter rates each criterion as Excellent (4), Very Good (3), Satisfactory (2) or Unsatisfactory (1). The system adds up the total out of 40.

1. Punctuality and attendance
2. Ability to link theory to practice
3. Demonstrated critical thinking and problem-solving skills
4. Technical knowledge
5. Creativity / conceptual ability
6. Ability to adapt to a variety of tasks
7. Time management and deadline compliance
8. Behaved in a professional manner
9. Effectively performed assignments
10. Oral and written communication skills

## Technology and deployment

The stack follows the four CSC337 lab assignments. It is deployed on Render, with MongoDB Atlas for data and Brevo for email.

| Part | Choice |
| --- | --- |
| Frontend | Angular, TypeScript, Angular Material, Chart.js |
| Backend | Node.js, Express, JavaScript |
| Database | MongoDB Atlas with Mongoose |
| Login | JWT, bcrypt and role middleware |
| Uploads | Multer, with files stored in MongoDB GridFS |
| Email | Brevo, through its HTTP API |
| Hosting | One Render web service that runs the API and serves the built Angular app |

⚠️ **Email:** Render’s free web services [block the SMTP ports](https://render.com/changelog/free-web-services-will-no-longer-allow-outbound-traffic-to-smtp-ports), so Nodemailer over SMTP will work locally and fail online. Use an email API over HTTP instead.

Brevo’s free plan [allows 300 emails a day](https://help.brevo.com/hc/en-us/articles/208580669). Set it up first, because a new account may need sender verification or approval. As a fallback, seed the demo accounts as already verified.

### Security

- Hash passwords, and store only hashes of email tokens. Tokens expire and work once.
- Validate every request, limit login attempts, and restrict CORS to the app’s own address.
- Accept only PDF files for documents and CSV for the student list, both with a size limit. Check permission on every download.
- Keep secrets in environment variables, never in Git.

## Database

The `internships` collection is the centre of the system: every document, review and mark links to it.

| Collection | Key fields |
| --- | --- |
| users | email (unique), passwordHash, role, emailVerified, active |
| eligibleStudents | registrationNo (unique), name, email, program, completedSemesters, cgpa, claimedBy |
| studentProfiles | user, registrationNo, contact, preferredField, skills\[\], cvFile |
| facultyProfiles | user, name, designation, expertise\[\], maxInterns |
| companies | name, registrationType, registrationNo, website, documentFile, status, reviewHistory\[\] |
| recruiterProfiles | user, company, name, designation, phone |
| vacancies | company, title, description, requiredSkills\[\], mode, seats, deadline, status |
| applications | student, vacancy, status, statusHistory\[\] |
| interviews | application, startTime, endTime, mode, locationOrLink, status |
| internships | student, company, application, source, role, mode, startDate, endDate, hoursPerWeek, siteSupervisor, facultySupervisor, status, agreement, consentReceived, registrationReceived |
| documents | internship, type, content, file, status, submittedAt, isLate, feedback |
| weeklyLogs | internship, weekNo, tasks, hours, submittedAt, siteReview, facultyReview |
| evaluations | internship, evaluator, type (site-mid, site-final, faculty, office), scores, total, comments, submittedAt |
| notifications | user, message, link, read |
| verificationTokens | user, tokenHash, purpose, expiresAt, usedAt |

**Unique indexes**

- `applications`: student + vacancy
- `weeklyLogs`: internship + weekNo
- `evaluations`: internship + type

## API endpoints

All paths start with `/api`. List endpoints return only the records that the signed-in user may see.

| Module | Endpoints |
| --- | --- |
| Auth | POST /auth/register/student · POST /auth/register/recruiter · POST /auth/verify-email · POST /auth/resend-verification · POST /auth/accept-invite · POST /auth/login · GET /auth/me · POST /auth/forgot-password · POST /auth/reset-password |
| Student list | POST /eligible-students/import · GET /eligible-students |
| Profiles | GET, PUT /profile · POST /profile/cv |
| Invitations | POST /invitations |
| Companies | GET /companies · GET, PUT /companies/:id · POST /companies/:id/review |
| Vacancies | GET, POST /vacancies · GET, PUT, DELETE /vacancies/:id |
| Applications | GET, POST /applications · GET /applications/:id · PATCH /applications/:id/status |
| Interviews | GET, POST /interviews · PATCH /interviews/:id |
| Internships | GET /internships · POST /internships/self-arranged · GET /internships/:id · POST /internships/:id/review · PATCH /internships/:id/supervisor · POST /internships/:id/agreement/accept · PATCH /internships/:id/office-checks · PATCH /internships/:id/status |
| Weekly logs | GET, POST /internships/:id/logs · PUT /logs/:id · POST /logs/:id/review |
| Documents | GET, POST /internships/:id/documents · POST /documents/:id/review |
| Evaluations | GET, POST /internships/:id/evaluations · GET /internships/:id/result |
| Files | GET /files/:id |
| Notifications | GET /notifications · PATCH /notifications/:id/read |
| Statistics | GET /stats/overview |

## Build phases

Phases 1 to 4 make the complete workflow, from sign-up to result. Phase 5 adds the extra features, so it is the one to shorten if time runs out.

| Phase | Build | Done when |
| --- | --- | --- |
| 1. Foundation | Project setup, first deployment, login, roles, student list import, email verification, company review, invitations | All four roles can sign in on the live site |
| 2. Placement | Profiles, vacancies, applications, offers, self-arranged requests, placement approval, supervisor assignment | Both routes produce an approved internship with a supervisor |
| 3. Internship | Agreement, proposal, weekly logs, progress reports, reflective summary, final report upload, due dates | An intern can submit every document and supervisors can review them |
| 4. Evaluation | Company evaluations, faculty marks, office marks, Pass/Fail result | A test internship shows the correct total |
| 5. Extra features | Password reset, match score, missing skills, interviews with clash detection, at-risk alerts, notifications, supervisor suggestions, statistics | Each feature works with the demo data |
| 6. Final check | Permission tests, demo data, live test, README | The demo script runs on the live site without errors |

### How the extra features work

- **Match score:** matched required skills ÷ all required skills. A student with 4 of 5 scores 80%.
- **Missing skills:** the required skills that the student does not have.
- **Interview clash:** reject a time that overlaps another interview for the same student or recruiter.
- **Supervisor suggestion:** expertise that matches the student’s preferred field first, then the fewest current interns.

## Demo script

Use invented students and companies. A second internship, seeded near completion, avoids waiting weeks for logs and evaluations.

1. The officer approves a company.
2. The recruiter posts a vacancy.
3. A student sees an 80% match and one missing skill, then applies.
4. The recruiter shortlists, schedules an interview and makes an offer.
5. The student accepts; the officer approves the placement and assigns a supervisor.
6. Switch to the seeded internship: the student submits the last weekly log.
7. The recruiter, faculty supervisor and officer enter their marks.
8. The student sees the total and the Pass result.

## Sources

- COMSATS University Islamabad, Department of Computer Science: Internship Student Guide
- Department templates: site supervisor evaluation form, agreement form, design proposal, activity log, internship report, reflective summary, course registration form
- CSC337 Web Technologies: four lab assignments
- [Render: SMTP ports on free web services](https://render.com/changelog/free-web-services-will-no-longer-allow-outbound-traffic-to-smtp-ports)
- [Brevo: Free plan limits](https://help.brevo.com/hc/en-us/articles/208580669)
