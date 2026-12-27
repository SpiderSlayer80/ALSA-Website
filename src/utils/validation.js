// One email check for every form. No comma or semicolon, so "a@b.co,c@d.co" cannot slip through to a mail
// API that accepts address lists. (The Apps Script and the payment API use the same rule.)
const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;

export const BAD_EMAIL = 'That email doesn’t look right. Check for a missing @ or dot.';
export const isValidEmail = value => typeof value === 'string' && EMAIL_RE.test(value.trim());
