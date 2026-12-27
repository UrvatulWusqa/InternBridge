const service = require('../services/templateService');

const list = async (req, res) => res.json({ data: await service.listTemplates() });
const save = async (req, res) => res.json({ data: await service.saveTemplate(req.params.key, req.file) });

module.exports = { list, save };
