// The file name of somebody's portrait in src/Photos/team/: their name in small letters, and nothing else.
export const portraitFile = name => name.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '');
