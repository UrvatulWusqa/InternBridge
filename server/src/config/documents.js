const titles = { proposal: 'Design proposal', progress: 'Progress report', summary: 'Reflective summary', finalReport: 'Final report' };

module.exports = {
  titles,
  // The university has no template for a progress report, so it is the only document that is written online.
  progressFields: ['workDone', 'problems', 'plan'],
  // The student fills in the Word template and uploads it as a PDF.
  UPLOADED: ['proposal', 'summary', 'finalReport'],
  // Optional copies of the forms from before the start. They never decide whether the internship can start.
  startForms: { agreement: 'Internship agreement', registration: 'Course registration form' },
  // The Word files that the officer provides.
  templates: {
    agreement: 'Internship agreement', registration: 'Course registration form', proposal: titles.proposal,
    log: 'Activity log', summary: titles.summary, finalReport: titles.finalReport
  },
  // Who reviews what. The final report and the summary are marked, not reviewed.
  reviewer: { proposal: 'recruiter', progress: 'faculty' },
  // These two start the evaluation once both are in.
  FINAL: ['finalReport', 'summary']
};
