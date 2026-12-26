const { INTERNSHIP_MODES } = require('../config/constants');

// The details that an offer and an internship share. Days are kept as "YYYY-MM-DD".
module.exports = {
  mode: { type: String, enum: INTERNSHIP_MODES },
  startDate: String,
  endDate: String,
  hoursPerWeek: Number,
  siteSupervisor: { name: String, designation: String, email: String }
};
