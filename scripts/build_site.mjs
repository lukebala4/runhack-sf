// Builds the San Francisco site on its own, for runninghackathon.com.
//
//   node scripts/build_site.mjs        (run from the repository root; needs nothing but Node)
//
// runninghackathon.com serves only the
// journey site: this script copies creative/28 Journey Website II into dist/ with its pages at the root, and with
// them only the files under assets/ that those pages, stylesheets and script actually use. The deploy script
// publishes dist/ to the domain.
//
// What changes on the way:
//   - "../../assets/..." becomes "assets/..." (the pages now sit at the root);
//   - the picture used when the link is shared is taken from the new address, not from github.io;
//   - the home page says which address is the real one (rel=canonical, og:url);
//   - the home page loses its "do not list me" marker (robots noindex), so Google may show runninghackathon.com in
//     its results. The marker dates from when this site was one draft among many in the workspace, and it stays on
//     the GitHub Pages copy, which is a second copy of the same page, and on the privacy and sign-up pages.
// Nothing else is touched: same HTML, same stylesheet, same script.
import fs from 'node:fs';
import path from 'node:path';

const SRC = 'creative/28 Journey Website II';
const OUT = 'dist';
const SITE = 'https://www.runninghackathon.com';
const PAGES_HOST = 'https://lukebala4.github.io/runhack-sf/';
const FILES = [
  'index.html', 'privacy.html', 'sign-up.html', 'type/lettering.css', 'site.css',
  'blend.css', 'blend-cover.css', 'leaderboard.css', 'finish.css', 'globe.css',
  'invitation.css', 'relay.css', 'story.css', 'directory.css',
  'site.js', 'chapters.js', 'globe.js', 'globe-land.js',
];
const STATIC_FILES = ['atlas.svg', 'type/run-hack-display.woff2', 'type/run-hack-display-italic.woff2', 'favicon.ico', 'favicon-96x96.png', 'favicon-192x192.png', 'apple-touch-icon.png'];

const fail = (why) => { console.error('build_site: ' + why); process.exit(1); };
if (!fs.existsSync(path.join(SRC, 'index.html'))) fail(`run me from the repository root (no ${SRC}/index.html here)`);

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const used = new Set();
const asset = (p) => { const clean = decodeURIComponent(p); used.add(clean); return p; };

for (const name of FILES) {
  let text = fs.readFileSync(path.join(SRC, name), 'utf8');
  // Assets move to the root in dist. Nested stylesheets need one more directory step than the pages.
  const directory = path.posix.dirname(name);
  text = text.replace(/(?:\.\.\/)+(assets\/[A-Za-z0-9_\-./%]+)/g, (_, p) => path.posix.relative(directory, asset(p)));
  // absolute links to this site's own files on GitHub Pages (the share picture)
  text = text.split(PAGES_HOST + 'assets/').map((part, i) => {
    if (i === 0) return part;
    const m = /^[A-Za-z0-9_\-./%]+/.exec(part);
    if (m) asset('assets/' + m[0]);
    return SITE + '/assets/' + part;
  }).join('');
  if (name.endsWith('.html')) {
    text = text.replace(/(<link\s+rel="(?:icon|apple-touch-icon)"\s+href=")(?!\/|https?:)/g, '$1/');
  }
  if (name === 'index.html') {
    const at = '  <meta property="og:type" content="website">';
    if (text.split(at).length !== 2) fail('index.html: the og:type line this script anchors on has changed');
    const jsonLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          name: 'Running Hackathon',
          alternateName: 'Run Hack',
          url: `${SITE}/`,
        },
        {
          '@type': 'Organization',
          name: 'The Running Hackathon',
          alternateName: 'Running Hackathon',
          url: `${SITE}/`,
          logo: `${SITE}/favicon-192x192.png`,
          email: 'runninghackathon@gmail.com',
        },
      ],
    });
    text = text.replace(at, `  <link rel="canonical" href="${SITE}/">\n${at}\n  <meta property="og:url" content="${SITE}/">`);
    text = text.replace('</head>', `  <script type="application/ld+json">${jsonLd}</script>\n</head>`);
    const hidden = /^[ \t]*<meta name="robots" content="noindex">\r?\n/m;
    if (!hidden.test(text)) fail('index.html: the robots line this script removes has changed');
    text = text.replace(hidden, '');
    if (/name="robots"/.test(text)) fail('index.html: a robots marker is left after removing the one this script knows');
  }
  if (text.includes('../../')) fail(`${name}: a path that climbs out of the site is left after rewriting`);
  if (text.includes(PAGES_HOST)) fail(`${name}: a github.io address is left after rewriting`);
  fs.mkdirSync(path.join(OUT, directory), { recursive: true });
  fs.writeFileSync(path.join(OUT, name), text);
}

for (const name of STATIC_FILES) fs.copyFileSync(path.join(SRC, name), path.join(OUT, name));

// Copy Vercel Serverless Functions (e.g. api/waitlist.mjs) so `vercel deploy dist` deploys them alongside the site.
if (fs.existsSync('api')) {
  fs.mkdirSync(path.join(OUT, 'api'), { recursive: true });
  for (const entry of fs.readdirSync('api')) {
    const from = path.join('api', entry);
    if (fs.statSync(from).isFile()) fs.copyFileSync(from, path.join(OUT, 'api', entry));
  }
}

let bytes = 0;
for (const rel of [...used].sort()) {
  if (!fs.existsSync(rel) || !fs.statSync(rel).isFile()) fail(`a page asks for ${rel}, which is not in the repository`);
  const to = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(rel, to);
  bytes += fs.statSync(rel).size;
}

// The rules Vercel applies when serving (redirects, how long browsers may keep pictures) travel with the folder, so
// dist/ can be published as it stands (scripts/deploy_site.mjs does that). The build settings stay behind: dist/ is
// already built.
const { $schema, framework, buildCommand, outputDirectory, installCommand, ...serving } = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
fs.writeFileSync(path.join(OUT, 'vercel.json'), JSON.stringify({ $schema, ...serving }, null, 2) + '\n');

// Crawl directives and XML sitemap for the canonical indexable page only (privacy.html and sign-up.html stay noindex).
fs.writeFileSync(
  path.join(OUT, 'robots.txt'),
  `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`
);
fs.writeFileSync(
  path.join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${SITE}/</loc>\n  </url>\n</urlset>\n`
);

console.log(`build_site: ${FILES.length + STATIC_FILES.length} site files and ${used.size} shared assets (${(bytes / 1048576).toFixed(1)} MB) written to ${OUT}/`);
