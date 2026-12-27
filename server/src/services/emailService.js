const { env } = require('../config/env');

const outbox = []; // Read by the tests instead of sending real email.

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Returns true when the email was handed over. A failure must not undo a sign-up,
// because the person can ask for the email again.
async function sendEmail({ to, subject, text, list = [], link, linkLabel }) {
  if (env.isTest) {
    outbox.push({ to, subject, text, list, link });
    return true;
  }
  // Demo accounts use ".example", which can never receive email. Failed deliveries would harm the sender address.
  if (to.endsWith('.example')) return true;
  if (!env.brevoApiKey) {
    console.log(`[email not sent: no BREVO_API_KEY]\n  To: ${to}\n  ${subject}\n  ${[text, ...list].join('\n  - ')}\n  ${link || ''}`);
    return true;
  }

  // Written like a plain letter. Buttons and pictures make mail apps treat a message as advertising.
  const linkLine = link
    ? `<p>${escapeHtml(linkLabel)}:<br><a href="${escapeHtml(link)}">${escapeHtml(link)}</a></p>`
    : '';
  const listLines = list.length ? `<ul>${list.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul>` : '';
  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': env.brevoApiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: 'InternBridge', email: env.emailFrom },
        to: [{ email: to }],
        subject,
        htmlContent: `<html><body><p>${escapeHtml(text)}</p>${listLines}${linkLine}<p>Internship Office<br>COMSATS Department of Computer Science</p></body></html>`
      }),
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) {
      console.error('Brevo refused the email:', response.status, await response.text());
      return false;
    }
    return true;
  } catch (err) {
    console.error('Email failed:', err.message);
    return false;
  }
}

const sendVerification = (to, token) =>
  sendEmail({
    to,
    subject: 'Confirm your InternBridge email',
    text: `Confirm your email address to finish signing up. The link works once and expires in ${env.emailTokenHours} hours.`,
    link: `${env.appUrl}/verify-email?token=${token}`,
    linkLabel: 'Confirm my email'
  });

const sendPasswordReset = (to, token) =>
  sendEmail({
    to,
    subject: 'Reset your InternBridge password',
    text: `Choose a new password with this link. It works once and expires in ${env.emailTokenHours} hours. If you did not ask for it, ignore this email.`,
    link: `${env.appUrl}/reset-password?token=${token}`,
    linkLabel: 'Choose a new password'
  });

const sendInvitation = (to, name, token, companyName) =>
  sendEmail({
    to,
    subject: 'You are invited to InternBridge',
    text: `Hello ${name}, the Internship Office invites you to InternBridge ${companyName ? `as the contact of ${companyName}, to review and evaluate your intern` : 'as a faculty supervisor'}. The link works once and expires in ${env.emailTokenHours} hours.`,
    link: `${env.appUrl}/accept-invite?token=${token}${companyName ? '&for=company' : ''}`,
    linkLabel: 'Accept the invitation'
  });

const sendCompanyDecision = (to, companyName, status, comment, list) =>
  sendEmail({
    to,
    subject: `${companyName}: ${status}`,
    text: `The Internship Office changed the status of ${companyName} to "${status}".${comment ? ` Comment: ${comment}` : ''}${list ? ' Please sign in and send:' : ''}`,
    list,
    link: `${env.appUrl}/login`,
    linkLabel: 'Open InternBridge'
  });

// A short notice about an application or a placement.
const sendUpdate = (to, subject, text) =>
  sendEmail({ to, subject, text, link: `${env.appUrl}/login`, linkLabel: 'Open InternBridge' });

module.exports = { sendVerification, sendPasswordReset, sendInvitation, sendCompanyDecision, sendUpdate, outbox };
