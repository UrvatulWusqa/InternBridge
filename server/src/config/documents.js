// The text fields of each document. The final report is a PDF instead.
module.exports = {
  fields: {
    proposal: ['careerGoal', 'learningObjectives', 'tasks', 'tools', 'deliverables', 'coursework', 'comments'],
    progress: ['workDone', 'problems', 'plan'],
    summary: ['evaluation', 'relevance', 'suggestions']
  },
  optional: ['comments'],
  ACTIVITIES: ['Coding', 'Testing', 'Documentation', 'Data analysis', 'Research', 'Technical support', 'Dashboards', 'Other'],
  // Who reviews what. The final report and the summary are marked, not reviewed.
  reviewer: { proposal: 'recruiter', progress: 'faculty' },
  // These two start the evaluation once both are in.
  FINAL: ['finalReport', 'summary'],
  titles: { proposal: 'Design proposal', progress: 'Progress report', summary: 'Reflective summary', finalReport: 'Final report' }
};
