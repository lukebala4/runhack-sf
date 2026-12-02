// Publishes the San Francisco site to runninghackathon.com.
//
//   node scripts/deploy_site.mjs             builds dist/ and publishes it as the live site
//   node scripts/deploy_site.mjs --preview   the same, as a preview that does not replace the live site
//
// Run it from the repository root after pushing a change to the journey site: GitHub Pages updates by itself on a
// push, runninghackathon.com does not (Vercel's GitHub app has no access to this repository, so nothing there is
// triggered by a push). It needs Vercel's command-line tool (`npm i -g vercel`), signed in (`vercel login`) as a
// member of the team that owns the domain.
import { spawnSync } from 'node:child_process';

const TEAM = 'team_xIF7McS59qJmQnzr797drhZA';        // the Vercel team "Running Hack", which owns runninghackathon.com
const PROJECT = 'prj_wwhUTZsWklqHdgAau3VgagNcEske';  // its project "runninghackathon"

const run = (command, env = {}) => {
  const r = spawnSync(command, { stdio: 'inherit', shell: true, env: { ...process.env, ...env } });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

run('node scripts/build_site.mjs');
const preview = process.argv.includes('--preview');
// dist/ is published as it stands (it carries its own vercel.json); the two ids say which project it belongs to
run('vercel deploy dist --yes' + (preview ? '' : ' --prod'), { VERCEL_ORG_ID: TEAM, VERCEL_PROJECT_ID: PROJECT });
