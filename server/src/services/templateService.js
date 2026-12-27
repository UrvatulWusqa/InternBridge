const Template = require('../models/Template');
const { templates } = require('../config/documents');
const { saveFile, deleteFile } = require('./fileService');
const { notFound } = require('./errors');

/** Every form, also those that have no file yet. */
async function listTemplates() {
  const found = new Map((await Template.find()).map((t) => [t.key, t]));
  return Object.entries(templates).map(([key, title]) => {
    const { file, name, updatedAt } = found.get(key) ?? {};
    return { key, title, file, name, updatedAt };
  });
}

async function saveTemplate(key, upload) {
  if (!Object.hasOwn(templates, key)) throw notFound('Template not found');
  const file = await saveFile(upload, { kind: 'template' });
  let previous;
  try {
    // Returns the template as it was before, so its old file can go.
    previous = await Template.findOneAndUpdate({ key }, { $set: { file, name: upload.originalname } }, { upsert: true });
  } catch (err) {
    await deleteFile(file);
    throw err;
  }
  await deleteFile(previous?.file);
  return listTemplates();
}

module.exports = { listTemplates, saveTemplate };
