// Every mark division of the course is here, so a policy change needs no other edit.
module.exports = {
  PASS_MARK: 60,
  // The company rates each criterion from 1 (Unsatisfactory) to 4 (Excellent). The sum is its mark out of 40.
  company: [
    'punctuality', 'theoryToPractice', 'criticalThinking', 'technicalKnowledge', 'creativity',
    'adaptability', 'timeManagement', 'professionalism', 'assignments', 'communication'
  ].map((key) => ({ key, min: 1, max: 4, step: 1 })),
  // "from" lists the work that a mark is based on. Without any of it, the mark has to be 0.
  faculty: [
    { key: 'finalReport', min: 0, max: 20, step: 0.5, from: ['finalReport'] },
    { key: 'logsAndProgress', min: 0, max: 20, step: 0.5, from: ['log', 'progress'] }
  ],
  office: [
    { key: 'proposal', min: 0, max: 5, step: 0.5, from: ['proposal'] },
    { key: 'weeklyLogs', min: 0, max: 5, step: 0.5, from: ['log'] },
    { key: 'finalReport', min: 0, max: 10, step: 0.5, from: ['finalReport'] }
  ],
  // Each role fills in one evaluation.
  evaluationOf: { recruiter: 'company', faculty: 'faculty', officer: 'office' }
};
