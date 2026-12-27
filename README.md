# InternBridge

A web app that manages the internships of COMSATS computer science students, from company approval to the Pass or Fail result. It has four roles: student, company, faculty supervisor and Internship Office.

**Live site:** https://internbridge-k10q.onrender.com (the free server sleeps after 15 minutes, so the first visit can take a minute)

Built with MongoDB, Express 5, Angular 21 and Node.js 24. Uploaded files are kept in MongoDB GridFS, and email is sent through Brevo.

## Set up

You need Node.js 24.12 or later (version 24) and a MongoDB Atlas cluster. A plain local MongoDB does not work, because transactions need a replica set.

1. Install the packages: `npm ci --prefix server` and `npm ci --prefix client`.
2. Copy `server/.env.example` to `server/.env` and fill in the values below. Never commit `.env`.
3. Create the first officer: `npm run create-officer --prefix server`.
4. Start the server with `npm run dev:server`, and in a second terminal the client with `npm run dev:client`.
5. Open http://localhost:4200.

| Value | What to enter |
|---|---|
| `MONGODB_URI` | The Atlas connection string, with the database name in it |
| `JWT_SECRET` | A random text of at least 32 characters. The command is in `.env.example` |
| `APP_URL` | The address of the site. It is used in email links |
| `BREVO_API_KEY`, `EMAIL_FROM` | Your Brevo key and verified sender. Leave the key empty on a laptop to see the links in the terminal |
| `FIRST_OFFICER_EMAIL`, `FIRST_OFFICER_PASSWORD` | The login of the first officer |
| `DEMO_PASSWORD` | The password that all demo accounts get |

The other values in `.env.example` already have a good default.

## Demo data

```
npm run seed-demo --prefix server
```

To load it into another database of the same cluster, add the name: `npm run seed-demo --prefix server -- internbridge`.

Run it again on the day of the demo. This resets the demo and moves its dates to today. It replaces only records that belong to demo accounts, and it stops without a change if a real person or company has become involved with one. All people and companies are invented, and no email is sent to them.

| Role | Email | Used for |
|---|---|---|
| Internship Office | `officer@demo.example` | Approvals and marks |
| Faculty | `sana.iqbal@demo.example` | Supervises Usman. Fits Ayesha's preferred field |
| Faculty | `bilal.ahmed@demo.example` | Supervises Zain |
| Company | `omar@greenfield.example` | Waits for approval, then posts the demo vacancy |
| Company | `hamza@northline.example` | Hosts Usman |
| Company | `maria@bluepeak.example` | Hosts Zain, and has an open vacancy with one applicant |
| Student | `ayesha@demo.example` | Has 4 of the 5 demo skills |
| Student | `usman@demo.example` | Internship ended yesterday, with the last weekly log and the reflective summary missing |
| Student | `hira@demo.example` | Has applied to a vacancy |
| Student | `zain@demo.example` | Internship in its third week |

### Demo script

Use a separate browser profile or private window for each role.

1. **Officer:** open Companies, then Greenfield Apps, and approve it.
2. **Omar:** post a vacancy with the skills `Angular, TypeScript, Node.js, MongoDB, Git`.
3. **Ayesha:** open Vacancies. The new one shows an 80% match and one missing skill, MongoDB. Apply.
4. **Omar:** open Applicants. Shortlist Ayesha, schedule an interview, then make an offer of at least 6 weeks.
5. **Ayesha:** accept the offer. **Officer:** open the placement, choose Dr. Sana Iqbal, and approve it.
6. **Usman:** upload a PDF for the week 6 log **first**. Then open Documents and upload a PDF for the reflective summary. Any PDF works. The evaluation starts at that moment, and the logs lock.
7. **Hamza:** evaluate Usman. **Dr. Sana** and the **officer:** enter their marks.
8. **Usman:** open Result to see the total and the Pass.

## Templates

The university's Word forms are not in Git. After the first deployment, sign in as the officer, open **Templates**, and upload the six files once. They are stored in the database, and a new upload replaces the old file. Loading the demo data does not remove them.

## Tests

```
npm test
```

The tests start their own temporary MongoDB, so they never touch your data. They cover permissions for every role, status changes, offer acceptance, duplicate applications, interview clashes, late work, mark calculation, password rules and reset, templates, the demo data, and that the screens use the same limits as the API.

## Deployment on Render

| Setting | Value |
|---|---|
| Build command | `npm run build` |
| Start command | `npm start` |
| Health check path | `/api/health` |
| Environment | The values above without the officer and demo ones, plus `NODE_ENV=production` |

Express serves the built Angular files and the API from one address.

## Where to find things

| Folder | Contents |
|---|---|
| `client/src/app` | Angular screens: one folder for each role, plus `shared` and `core` |
| `server/src/config` | Rules that may change: marks, statuses, documents and limits |
| `server/src/services` | The rules of the app. Routes and controllers stay thin |
| `server/tests` | Automated tests |
| `docs` | Development guide, plan, decisions and screen designs |
