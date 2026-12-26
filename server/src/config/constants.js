module.exports = {
  ROLES: ['student', 'recruiter', 'faculty', 'officer'],
  TOKEN_PURPOSES: ['verify-email', 'invitation'],
  REGISTRATION_TYPES: ['SECP', 'NTN'],
  TIME_ZONE: 'Asia/Karachi',
  eligibility: { minSemesters: 4, minCgpa: 2.0 },
  // Accepted for recruiters, but the officer sees a warning.
  FREE_EMAIL_DOMAINS: [
    'gmail.com', 'googlemail.com', 'yahoo.com', 'ymail.com', 'hotmail.com', 'outlook.com',
    'live.com', 'msn.com', 'icloud.com', 'aol.com', 'proton.me', 'protonmail.com', 'zoho.com', 'gmx.com'
  ]
};
