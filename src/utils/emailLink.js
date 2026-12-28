// The confirm and unsubscribe links in our emails: /emails.html#a=confirm&e=<address>&s=<signature>
// They are made by emailLink() in apps-script.gs. The details come after the # so they never reach a server log.
// They open our own page, not the script: on a phone signed in to two Google accounts, Google answers a link to the
// script with "unable to open the file".

export function readEmailLink(hash) {
  const params = new URLSearchParams(String(hash).replace(/^#/, ''));
  const [action, email, signature] = ['a', 'e', 's'].map(name => params.get(name) || '');
  if (!['confirm', 'unsubscribe'].includes(action) || !email || !signature) return null;
  return { action, email, signature };
}
