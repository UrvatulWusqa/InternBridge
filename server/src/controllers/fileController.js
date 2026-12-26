const { openFile } = require('../services/fileService');

const download = async (req, res, next) => {
  const { file, stream } = await openFile(req.user, req.params.id);
  res.attachment(file.filename);
  res.type('application/pdf');
  res.set('Content-Length', String(file.length));
  res.set('Cache-Control', 'private, no-store');
  stream.on('error', next);
  stream.pipe(res);
};

module.exports = { download };
