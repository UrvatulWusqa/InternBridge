module.exports = {
  ROLES: ['student', 'recruiter', 'faculty', 'officer'],
  TOKEN_PURPOSES: ['verify-email', 'invitation', 'reset-password'],
  STUDENT_EMAIL_DOMAIN: 'isbstudent.comsats.edu.pk',
  REGISTRATION_TYPES: ['SECP', 'NTN'],
  // The officer ticks these while reviewing a company. The review page shows the same list.
  COMPANY_CHECKS: [
    'Number found in the official register', 'Document matches the company name',
    'Called a number not taken from this form', 'Website is real and active'
  ],
  TIME_ZONE: 'Asia/Karachi',
  // Cloudflare and Render's own routers stand between the visitor and this server.
  // With a smaller number, the login limits would count a router's address instead of the visitor's.
  PROXY_HOPS: 3,
  INTERNSHIP_MODES: ['On-site', 'Virtual', 'Hybrid'],
  // Only technical work is allowed, so a vacancy must belong to one of these.
  CATEGORIES: [
    'Software testing', 'Web development', 'Mobile development', 'Data science and AI',
    'Cyber security', 'DevOps and cloud', 'Databases'
  ],
  MIN_INTERNSHIP_DAYS: 42, // six weeks, counting the first and the last day
  eligibility: { minSemesters: 4, minCgpa: 2.0 },
  // Accepted for recruiters, but the officer sees a warning.
  FREE_EMAIL_DOMAINS: [
    'gmail.com', 'googlemail.com', 'yahoo.com', 'ymail.com', 'hotmail.com', 'outlook.com',
    'live.com', 'msn.com', 'icloud.com', 'aol.com', 'proton.me', 'protonmail.com', 'zoho.com', 'gmx.com'
  ]
};
