const authService = require('../services/authService');

const registerStudent = async (req, res) =>
  res.status(201).json({ data: await authService.registerStudent(req.body) });

const registerRecruiter = async (req, res) =>
  res.status(201).json({ data: await authService.registerRecruiter(req.body, req.file) });

const verifyEmail = async (req, res) => res.json({ data: await authService.verifyEmail(req.body.token) });

const resendVerification = async (req, res) => {
  await authService.resendVerification(req.body.email);
  res.json({ data: { message: 'If this email is waiting for confirmation, a new link is on its way' } });
};

const acceptInvite = async (req, res) => res.json({ data: await authService.acceptInvite(req.body) });
const login = async (req, res) => res.json({ data: await authService.login(req.body) });
const me = async (req, res) => res.json({ data: await authService.describeUser(req.user) });

module.exports = { registerStudent, registerRecruiter, verifyEmail, resendVerification, acceptInvite, login, me };
