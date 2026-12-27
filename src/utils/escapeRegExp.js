// Makes a piece of text safe to put in a regular expression, so "(" only means "(".
export const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
