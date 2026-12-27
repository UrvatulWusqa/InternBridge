const { openFile } = require('../services/fileService');

const WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const download = async (req, res, next) => {
  const { file, stream } = await openFile(req.user, req.params.id);
  res.attachment(file.filename);
  res.type(file.metadata.kind === 'template' ? WORD : 'application/pdf');
  res.set('Content-Length', String(file.length));
  res.set('Cache-Control', 'private, no-store');
  stream.on('error', next);
  stream.pipe(res);
};

module.exports = { download };
