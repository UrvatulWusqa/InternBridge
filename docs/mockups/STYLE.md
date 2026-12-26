# InternBridge screen style

Each .html file here is the design for one screen. Use the markup and inline styles as the exact reference for layout, spacing and wording. The files are design sources, so they show little or nothing if opened in a browser. Do not copy their script code, `x-dc` tags or `support.js`. Text in `{{ }}` is a placeholder for a value.

Desktop web only. Font: Figtree (400, 500, 600, 700).

## Colours

| Use | Value |
| --- | --- |
| Side panel and menu | #0E4A57 |
| Active menu item | #2C6B78 |
| Buttons and links | #0B6170 |
| Main action on a dark panel | #F4B740 with #14262B text |
| Page background | #F5F8F9 |
| Panels | #FFFFFF, border #D5DDE0, radius 10px |
| Text / secondary text | #14262B / #4A5D64 |
| Field border | #71838A, error #B3261E |
| Badge: good | #E3F2E8 with #1E6B3A |
| Badge: needs action | #FFF1CF with #6B4700 |
| Badge: problem | #FDECEA with #8C1D18 |
| Badge: information | #DFEEF1 with #0B4F5C |
| Badge: neutral | #E8EDEF with #3F5056 |

## Rules

- Fields are 48px high, buttons 46 to 50px, both with an 8px radius.
- Labels stay above fields. Errors sit under the field and say how to fix it.
- Each form has one filled button. Other actions are outlined or links.
- Status always uses words, never colour alone.
- Keep a visible 3px focus outline.
- Names, companies, numbers and dates are sample data. Never hard-code them.

## Screens

- Sign in: Main, StudentSignUp, StudentSignUpErrors, StudentNotOnList, RecruiterSignUp, RecruiterCompany, CheckEmail, AcceptInvite, EmailConfirmed, LinkExpired, ForgotPassword, ResetPassword
- Student: StudentDashboard, StudentVacancies, VacancyDetails, StudentApplications, SelfArranged, StudentInternship, StudentLogs, StudentDocuments, ProposalForm, StudentResult, StudentProfile
- Company: CompanyDashboard, CompanyReviewStatus, CompanyProfile, CompanyVacancies, VacancyForm, CompanyApplicants, MakeOffer, CompanyInterviews, CompanyInterns, EvaluationForm
- Faculty supervisor: FacultyInterns, InternDetails, FacultyReview, FacultyMarks
- Internship Office: OfficerDashboard, OfficerStudents, OfficerCompanies, CompanyReview, OfficerPlacements, PlacementReview, OfficerDocuments, OfficerMarks, OfficerInvitations, OfficerStatistics

Progress reports and the reflective summary have no design of their own. Follow ProposalForm.
