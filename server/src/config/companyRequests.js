// What an officer can ask a company for. `fields` are the text answers and `file` means that a PDF is needed.
// With `describe`, the officer has to type what exactly is needed.
module.exports = {
  document: { label: 'Clearer registration document', file: true },
  additionalDocument: { label: 'Additional document', file: true, describe: true },
  registrationNo: { label: 'Correct registration number', fields: ['registrationType', 'registrationNo'] },
  name: { label: 'Correct company name', fields: ['name'] },
  website: { label: 'Working website', fields: ['website'] },
  contact: { label: 'Contact details', fields: ['contactName', 'designation', 'phone'] },
  other: { label: 'Other', fields: ['other'], describe: true }
};
