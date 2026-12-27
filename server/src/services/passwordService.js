const { badRequest } = require('./errors');

// The same five rules are in client/src/app/shared/form-errors.ts, which shows them while the person types.
const RULES = [
  [(p) => p.length >= 8, 'Use at least 8 characters'],
  [(p) => /\p{Lu}/u.test(p), 'Add a capital letter'],
  [(p) => /\p{Ll}/u.test(p), 'Add a small letter'],
  [(p) => /\p{N}/u.test(p), 'Add a number'],
  [(p) => /[^\p{L}\p{N}\s]/u.test(p), 'Add a symbol, such as ! or #'],
  [(p) => Buffer.byteLength(p) <= 72, 'The password is too long'], // bcrypt ignores everything after 72 bytes.
  [(p) => !/(.)\1{3}/u.test(p), 'Do not repeat one character 4 times or more'],
  // "P@ssw0rd1" follows every rule above, but it is one of the first that an attacker tries.
  [(p) => !COMMON.some((word) => plain(p).includes(word) || plain(unmask(p)).includes(word)), 'This password is too common. Choose another one']
];
const COMMON = ['password', 'qwerty', 'asdfgh', 'abc123', '12345', '54321', 'letmein', 'iloveyou', 'internbridge', 'comsats'];

const plain = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const MASKS = { '@': 'a', 4: 'a', 3: 'e', 1: 'i', '!': 'i', 0: 'o', $: 's', 5: 's' };
const unmask = (text) => text.replace(/[@431!0$5]/g, (c) => MASKS[c]);

/** What is wrong with a new password, or undefined. */
const passwordProblem = (password) => RULES.find(([isRight]) => !isRight(password))?.[1];

/** Other people know a person's name, email and registration number, so the password must not contain them. */
function requireNotPersonal(password, { email, name = '' }) {
  const words = [email.split('@')[0], ...name.split(/\s+/)].map(plain).filter((word) => word.length >= 4);
  if (words.some((word) => plain(password).includes(word))) {
    const message = 'Do not use your name, email or registration number';
    throw badRequest('INVALID_INPUT', 'Please check the highlighted fields', { password: message });
  }
}

module.exports = { passwordProblem, requireNotPersonal };
