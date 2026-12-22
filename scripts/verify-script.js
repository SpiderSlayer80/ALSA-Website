// verify-script.js — is the Apps Script that is live the same version as apps-script.gs in this repo?
//
// Run from the project root:  npm run verify-script
//
// It opens the public web-app URL (a plain GET, nothing is sent or changed) and compares the version it
// prints with SCRIPT_VERSION in apps-script.gs. If they differ, paste apps-script.gs into script.google.com
// and redeploy (Deploy -> Manage deployments -> edit -> New version).

import { readFileSync } from 'node:fs';
import { SITE } from '../src/data/site.js';

const repoVersion = readFileSync(new URL('../apps-script.gs', import.meta.url), 'utf8')
  .match(/SCRIPT_VERSION\s*=\s*'([^']+)'/)?.[1];
if (!repoVersion) {
  console.error('Could not find SCRIPT_VERSION in apps-script.gs.');
  process.exit(1);
}

let text = '';
try {
  const res = await fetch(SITE.sheetsUrl, { redirect: 'follow' });
  text = (await res.text()).trim();
} catch (err) {
  console.error('Could not reach the live script: ' + err.message);
  process.exit(1);
}

const liveVersion = text.match(/Version\s+(\S+)/)?.[1];
console.log('Repo copy   : ' + repoVersion);
console.log('Live script : ' + (liveVersion || '(no version printed: this is an older copy)'));

if (liveVersion === repoVersion) {
  console.log('\nIn step. Nothing to redeploy.');
} else {
  console.log('\nOut of step. Paste apps-script.gs into script.google.com and redeploy a new version.');
  process.exit(2);
}
