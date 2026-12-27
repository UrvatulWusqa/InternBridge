// Loads invented demo data. It can run again at any time: it replaces only what belongs to the demo
// accounts, and stops before changing anything if a real person or company is involved.
//   npm run seed-demo --prefix server                    uses the database in MONGODB_URI
//   npm run seed-demo --prefix server -- internbridge    uses another database on the same cluster
const mongoose = require('mongoose');
const { env } = require('../src/config/env');
const { connectDatabase } = require('../src/config/database');
const { passwordProblem } = require('../src/services/passwordService');
const { hashPassword } = require('../src/services/authService');
const { saveFile, deleteFile } = require('../src/services/fileService');
const { schedule } = require('../src/services/scheduleService');
const { today, addDays } = require('../src/services/dateService');
const { progressFields, startForms, titles } = require('../src/config/documents');

const load = (name) => require(`../src/models/${name}`);
const [User, EligibleStudent, StudentProfile, FacultyProfile, RecruiterProfile, Company, Vacancy, Application, Interview, Internship,
  WeeklyLog, Document, Evaluation, Notification, VerificationToken] = ['User', 'EligibleStudent', 'StudentProfile', 'FacultyProfile', 'RecruiterProfile',
  'Company', 'Vacancy', 'Application', 'Interview', 'Internship', 'WeeklyLog', 'Document', 'Evaluation', 'Notification', 'VerificationToken'].map(load);

// ".example" addresses can never belong to anyone, and the server never sends email to them.
const OFFICER = 'officer@demo.example';
const FACULTY = [
  { email: 'sana.iqbal@demo.example', name: 'Dr. Sana Iqbal', designation: 'Assistant Professor', expertise: ['Web development', 'Databases'], maxInterns: 5 },
  { email: 'bilal.ahmed@demo.example', name: 'Dr. Bilal Ahmed', designation: 'Lecturer', expertise: ['Data science and AI'], maxInterns: 5 }
];
const COMPANIES = [
  { email: 'hamza@northline.example', contact: 'Hamza Raza', name: 'Northline Software', registrationNo: '9000001', status: 'Approved' },
  { email: 'maria@bluepeak.example', contact: 'Maria Aslam', name: 'Bluepeak Systems', registrationNo: '9000002', status: 'Approved' },
  { email: 'omar@greenfield.example', contact: 'Omar Siddiqui', name: 'Greenfield Apps', registrationNo: '9000003', status: 'Pending review' }
];
const STUDENTS = [
  // Has 4 of the 5 skills of the demo vacancy: Angular, TypeScript, Node.js, MongoDB, Git.
  { email: 'ayesha@demo.example', name: 'Ayesha Tariq', registrationNo: 'FA23-BCS-901', field: 'Web development', skills: ['Angular', 'TypeScript', 'Node.js', 'Git'] },
  { email: 'usman@demo.example', name: 'Usman Farooq', registrationNo: 'FA23-BCS-902', field: 'Web development', skills: ['JavaScript', 'HTML', 'CSS', 'Git'] },
  { email: 'hira@demo.example', name: 'Hira Khalid', registrationNo: 'FA23-BCS-903', field: 'Databases', skills: ['SQL', 'MongoDB'] },
  { email: 'zain@demo.example', name: 'Zain Malik', registrationNo: 'FA23-BCS-904', field: 'Software testing', skills: ['JavaScript', 'Git'] }
];

/** A small but valid one-page PDF. */
function pdf(name, text) {
  const page = `BT /F1 18 Tf 60 760 Td (${text}) Tj ET`;
  const objects = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${page.length}>>\nstream\n${page}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  let body = '%PDF-1.4\n';
  const offsets = objects.map((object, i) => {
    const at = body.length;
    body += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return `${String(at).padStart(10, '0')} 00000 n \n`;
  });
  const table = body.length;
  body += `xref\n0 6\n0000000000 65535 f \n${offsets.join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${table}\n%%EOF`;
  return { originalname: name, buffer: Buffer.from(body) };
}

/** Stops when demo data would replace, or has been mixed with, something real. */
async function checkNothingReal(users, companies) {
  const real = { demo: { $ne: true } };
  const emails = [OFFICER, ...[...FACULTY, ...COMPANIES, ...STUDENTS].map((p) => p.email)];
  const checks = [
    ['a demo email address', User, { ...real, email: { $in: emails } }],
    ['a demo registration number', EligibleStudent, { ...real, $or: [{ registrationNo: { $in: STUDENTS.map((s) => s.registrationNo) } }, { email: { $in: emails } }] }],
    ['a demo company number', Company, { ...real, registrationNo: { $in: COMPANIES.map((c) => c.registrationNo) } }],
    ['an application between a demo account and a real one', Application,
      { $or: [{ student: { $in: users }, company: { $nin: companies } }, { student: { $nin: users }, company: { $in: companies } }] }],
    ['an internship between a demo account and a real one', Internship, { $or: [
      { student: { $in: users }, company: { $exists: true, $nin: companies } }, { student: { $in: users }, facultySupervisor: { $exists: true, $nin: users } },
      { student: { $nin: users }, $or: [{ company: { $in: companies } }, { facultySupervisor: { $in: users } }] }] }]
  ];
  for (const [what, model, filter] of checks) {
    if (await model.exists(filter)) throw new Error(`Found real data that uses ${what}. Nothing was changed.`);
  }
}

/** Removes what the demo accounts did. The accounts stay, so that their ids never change. */
async function removeOld(users, companies) {
  const internships = await Internship.distinct('_id', { student: { $in: users } });
  const files = [
    ...await Document.distinct('file', { internship: { $in: internships } }),
    ...await WeeklyLog.distinct('file', { internship: { $in: internships } }),
    ...await Internship.distinct('forms.agreement.file', { _id: { $in: internships } }),
    ...await Internship.distinct('forms.registration.file', { _id: { $in: internships } }),
    ...await StudentProfile.distinct('cvFile', { user: { $in: users } }),
    ...await Company.distinct('documentFile', { _id: { $in: companies } }),
    ...await Company.distinct('reviewHistory.items.file', { _id: { $in: companies } }),
    ...await Company.distinct('reviewHistory.items.oldFile', { _id: { $in: companies } })
  ];
  const own = { user: { $in: users } };
  const ofInternship = { internship: { $in: internships } };
  for (const [model, filter] of [
    [WeeklyLog, ofInternship], [Document, ofInternship], [Evaluation, ofInternship], [Internship, { _id: { $in: internships } }],
    [Interview, { student: { $in: users } }], [Application, { student: { $in: users } }], [Vacancy, { company: { $in: companies } }],
    [Notification, own], [Notification, { link: { $in: companies.map((id) => `/officer/companies/${id}`) } }], [VerificationToken, own], [StudentProfile, own], [FacultyProfile, own], [RecruiterProfile, own],
    [EligibleStudent, { demo: true }], [Company, { demo: true }]
  ]) await model.deleteMany(filter);
  for (const file of new Set(files.filter(Boolean).map(String))) await deleteFile(file);
}

async function createAccounts(password) {
  const passwordHash = await hashPassword(password);
  const account = (email, role) => User.findOneAndUpdate({ email, demo: true },
    { $set: { role, passwordHash, emailVerified: true, active: true } }, { upsert: true, returnDocument: 'after' });

  const officer = await account(OFFICER, 'officer');
  const faculty = [];
  for (const { email, ...profile } of FACULTY) {
    const user = await account(email, 'faculty');
    await FacultyProfile.create({ user: user._id, ...profile });
    faculty.push(user);
  }
  const companies = [];
  for (const { email, contact, status, ...data } of COMPANIES) {
    const user = await account(email, 'recruiter');
    const documentFile = await saveFile(pdf('registration.pdf', `${data.name}: invented registration document`), { kind: 'company-document' });
    const company = await Company.create({ ...data, demo: true, registrationType: 'SECP', website: `https://${email.split('@')[1]}`, documentFile, status,
      reviewHistory: [{ from: 'Email unverified', to: 'Pending review' }, ...(status === 'Approved' ? [{ from: 'Pending review', to: status, by: officer._id }] : [])] });
    await RecruiterProfile.create({ user: user._id, company: company._id, name: contact, designation: 'Engineering Lead', phone: '0300 0000000' });
    companies.push({ ...company.toObject(), user, contact, email });
  }
  const students = [];
  for (const { email, name, registrationNo, field, skills } of STUDENTS) {
    const user = await account(email, 'student');
    await EligibleStudent.create({ demo: true, registrationNo, name, email, program: 'BS Computer Science', completedSemesters: 6, cgpa: 3.2, claimedBy: user._id });
    const cvFile = await saveFile(pdf('cv.pdf', `${name}: invented CV`), { kind: 'cv' });
    await StudentProfile.create({ user: user._id, registrationNo, contact: '0300 0000000', preferredField: field, skills, cvFile });
    students.push({ ...user.toObject(), name });
  }
  return { officer, faculty, companies, students };
}

/** A running internship with its vacancy and application, and the logs of the given weeks. */
async function createInternship({ officer, student, company, faculty, title, category, startDate, logs }) {
  const at = (day) => new Date(`${day}T12:00:00+05:00`);
  const placement = { mode: 'On-site', startDate, endDate: addDays(startDate, 41), hoursPerWeek: 40,
    siteSupervisor: { name: company.contact, designation: 'Engineering Lead', email: company.email } };
  const vacancy = await Vacancy.create({ company: company._id, title, category, description: 'Work with our team on a real product.',
    requiredSkills: ['JavaScript', 'Git'], mode: 'On-site', seats: 1, filledSeats: 1, deadline: addDays(startDate, -14), status: 'Closed' });
  const history = (...steps) => steps.map((to, i) => ({ from: steps[i - 1], to, at: at(addDays(startDate, i - 12)) }));
  const application = await Application.create({ student: student._id, vacancy: vacancy._id, company: company._id, status: 'Accepted', offer: placement,
    statusHistory: history('Applied', 'Shortlisted', 'Offered', 'Accepted') });
  const internship = await Internship.create({ ...placement, student: student._id, source: 'Platform', company: company._id, application: application._id,
    vacancy: vacancy._id, role: title, facultySupervisor: faculty.user._id, status: 'Active',
    statusHistory: history('Pending approval', 'Awaiting supervisor', 'Awaiting agreement', 'Active') });

  const plan = schedule(internship);
  const approved = (by, day) => ({ by, decision: 'Approved', at: at(day) });
  const upload = (name, text, kind = 'work') => saveFile(pdf(`${name}.pdf`, `${student.name}: ${text}`), { kind, internship: internship._id });
  for (const [key, title] of Object.entries(startForms)) {
    const signed = addDays(startDate, -2);
    internship.set(`forms.${key}`, { file: await upload(key, `invented ${title.toLowerCase()}`, 'form'), at: at(signed), review: approved(officer._id, signed) });
  }
  await internship.save();
  await WeeklyLog.create(await Promise.all(logs.map(async ({ tasks, reviewed }, i) => {
    const { week, end } = plan.logs[i];
    return { internship: internship._id, week, file: await upload(`week-${week}-log`, `Week ${week}. ${tasks}. 40 hours.`), status: 'Submitted', submittedAt: at(end),
      ...(reviewed && { siteReview: approved(company.user._id, end), facultyReview: approved(faculty.user._id, end) }) };
  })));
  const text = Object.fromEntries(progressFields.map((field) => [field, 'Invented demo text.']));
  const save = async (type, number, reviewedBy) => {
    const { due } = plan.documents.find((d) => d.type === type && d.number === number);
    const day = [addDays(due, -1), today()].sort()[0];
    return Document.create({ internship: internship._id, type, number, status: reviewedBy ? 'Reviewed' : 'Submitted',
      ...(type === 'progress' ? { content: text } : { file: await upload(type, `invented ${titles[type].toLowerCase()}`) }),
      submittedAt: new Date(Math.min(at(day), Date.now())), ...(reviewedBy && { review: approved(reviewedBy, day) }) });
  };
  await save('proposal', 1, company.user._id);
  return { internship, save };
}

async function seedDemo(password) {
  const problem = passwordProblem(password ?? '');
  if (problem) throw new Error(`DEMO_PASSWORD is not strong enough: ${problem}`);
  const [users, companyIds] = [await User.distinct('_id', { demo: true }), await Company.distinct('_id', { demo: true })];
  await checkNothingReal(users, companyIds);
  await removeOld(users, companyIds);

  const { officer, faculty, companies: [northline, bluepeak], students: [, usman, hira, zain] } = await createAccounts(password);
  const [sana, bilal] = faculty.map((user, i) => ({ user, name: FACULTY[i].name }));

  // Ended yesterday. The last weekly log and the summary are missing, so the evaluation has not started.
  const near = await createInternship({ officer, student: usman, company: northline, faculty: sana, title: 'Web Development Intern', category: 'Web development',
    startDate: addDays(today(), -42),
    logs: ['Set up the project and met the team', 'Built the order form', 'Connected the form to the API', 'Fixed interface bugs', 'Built the search screen']
      .map((tasks) => ({ tasks, reviewed: true })) });
  await near.save('progress', 1, sana.user._id);
  await near.save('progress', 2, sana.user._id);
  await near.save('finalReport', 1);

  // In its third week, with one log waiting for both reviews.
  await createInternship({ officer, student: zain, company: bluepeak, faculty: bilal, title: 'Software Testing Intern', category: 'Software testing',
    startDate: addDays(today(), -16), logs: [{ tasks: 'Wrote test cases for the login', reviewed: true }, { tasks: 'Tested the payment screens' }] });

  const open = await Vacancy.create({ company: bluepeak._id, title: 'Database Intern', category: 'Databases', mode: 'Hybrid', seats: 2, status: 'Open',
    description: 'Improve the queries and reports of our booking system.', requiredSkills: ['SQL', 'MongoDB', 'Git'], deadline: addDays(today(), 30) });
  await Application.create({ student: hira._id, vacancy: open._id, company: bluepeak._id, status: 'Applied', statusHistory: [{ to: 'Applied', by: hira._id }] });
  return [OFFICER, ...[...FACULTY, ...COMPANIES, ...STUDENTS].map((p) => p.email)];
}

if (require.main === module) {
  (async () => {
    if (!env.mongoUri) throw new Error('MONGODB_URI is missing');
    await connectDatabase(env.mongoUri, process.argv[2]);
    console.log(`Database: ${mongoose.connection.name}`);
    const emails = await seedDemo(process.env.DEMO_PASSWORD);
    console.log(`The demo data is ready. Every account uses DEMO_PASSWORD:\n  ${emails.join('\n  ')}`);
  })()
    .catch((err) => { console.error('Failed:', err.message); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
}

module.exports = { seedDemo };
