// Builds the San Francisco site on its own, for runninghackathon.com.
//
//   node scripts/build_site.mjs        (run from the repository root; needs nothing but Node)
//
// Publish the journey site with its referenced assets and the existing waitlist API.
// Keep draft pages out of the public sitemap.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SRC = 'creative/28 Journey Website II';
const OUT = 'dist';
const SITE = 'https://www.runninghackathon.com';
const PAGES_HOST = 'https://lukebala4.github.io/runhack-sf/';
const PUBLIC_PAGES = ['index.html', 'mechanics.html', 'blog.html'];
const canonical = name => SITE + '/' + (name === 'index.html' ? '' : name);
const FILES = [
  ...PUBLIC_PAGES, 'privacy.html', 'sign-up.html', 'type/lettering.css', 'site.css',
  'blend.css', 'blend-cover.css', 'leaderboard.css', 'finish.css', 'globe.css',
  'invitation.css', 'relay.css', 'story.css', 'directory.css', 'chapter.css', 'edition.css', 'studies.css',
  'site.js', 'dialogs.js', 'directory.js', 'chapters.js', 'globe.js', 'globe-land.js', 'mechanics.js',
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
  // Share images may already have an absolute production URL and appear nowhere else.
  text = text.replaceAll(PAGES_HOST + 'assets/', SITE + '/assets/');
  for (const part of text.split(SITE + '/assets/').slice(1)) {
    const m = /^[A-Za-z0-9_\-./%]+/.exec(part);
    if (m) asset('assets/' + m[0]);
  }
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
          '@id': `${SITE}/#website`,
          publisher: { '@id': `${SITE}/#organizer` },
          name: 'Running Hackathon',
          alternateName: 'Run Hack',
          url: `${SITE}/`,
        },
        {
          '@type': 'Organization',
          '@id': `${SITE}/#organizer`,
          sameAs: ['https://www.linkedin.com/company/running-hackathon/'],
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
  }
  if (PUBLIC_PAGES.includes(name)) {
    if (!text.includes(`<link rel="canonical" href="${canonical(name)}">`)) fail(`${name}: missing canonical URL`);
    const hidden = '<meta name="robots" content="noindex">';
    if (!text.includes(hidden)) fail(`${name}: missing draft robots marker`);
    text = text.replace(hidden, '<meta name="robots" content="max-image-preview:large">');
    if (/noindex/i.test(text) || text.split('name="robots"').length !== 2) fail(`${name}: unexpected robots metadata`);
  }
  if (text.includes('../../')) fail(`${name}: a path that climbs out of the site is left after rewriting`);
  if (text.includes(PAGES_HOST)) fail(`${name}: a github.io address is left after rewriting`);
  fs.mkdirSync(path.join(OUT, directory), { recursive: true });
  fs.writeFileSync(path.join(OUT, name), text);
}

// Resolve every URL against the stylesheet that originally declared it.
const output = name => path.join(OUT, name);
const built = name => fs.readFileSync(output(name), 'utf8');
function bundleStyles(name) {
  const dir = path.posix.dirname(name);
  return built(name).replace(/url\((['"]?)([^'")]+)\1\)/g, (match, quote, url) => {
    if (/^(?:[a-z]+:|\/|#)/i.test(url)) return match;
    return 'url(' + quote + path.posix.join(dir, url) + quote + ')';
  });
}
const versioned = name => name + '?v=' + createHash('sha256').update(built(name)).digest('hex').slice(0, 12);
const styles = /<link rel="stylesheet" href="([^"]+\.css)">/g;
const home = built('index.html');
// Keep one menu across the three pages. The standalone article sources retain
// their simple link bar when opened outside the site build.
function withNavigation(name) {
  const mast = home.match(/<header class="mast">[\s\S]*?<\/header>/)?.[0];
  const dialog = home.match(/<dialog id="directory"[\s\S]*?<\/dialog>/)?.[0];
  const waitlist = home.match(/<dialog id="waitlist"[\s\S]*?<\/dialog>/)?.[0];
  const article = built(name);
  const fallback = /<header class="sitebar">[\s\S]*?<\/header>/;
  if (!mast || !dialog || !waitlist || !fallback.test(article)) fail(`${name}: missing navigation markup`);
  const label = name === 'mechanics.html' ? 'Rules &amp; judging' : 'Race stories';
  const nav = [mast, dialog, waitlist].join('\n')
    .replace('<span class="where" hidden></span>', `<span class="where">${label}</span>`)
    .replaceAll('href="#cities"', 'href="./"')
    .replaceAll('href="#', 'href="./#')
    .replaceAll(`href="${name}#`, 'href="#')
    .replaceAll('href="mechanics.html"', name === 'mechanics.html' ? 'href="#relay"' : 'href="mechanics.html"');
  return article.replace(fallback, `<div class="tour-ui">${nav}</div>`);
}
const links = [...home.matchAll(styles)];
if (!links.length) fail('no homepage stylesheets found');
// Keep the existing cascade, including the scoped cover and footer styles.
fs.writeFileSync(output('home.css'), links.map(m => bundleStyles(m[1])).join('\n'));
const land = versioned('globe-land.js');
fs.writeFileSync(output('globe.js'), built('globe.js').replace("'./globe-land.js'", "'./" + land + "'"));
const bundledHome = home.replace(styles, (tag, name, offset) => offset === links[0].index
  ? '<link rel="stylesheet" href="home.css">\n<link rel="modulepreload" href="globe-land.js">' : '');
// Version the final CSS and JS after all source paths and globe imports have been rewritten.
const localResource = /(<(?:link|script)\b[^>]*?\s(?:href|src)="\/?)([\w./-]+\.(?:css|js))(?:\?[^"]*)?"/g;
for (const name of PUBLIC_PAGES) {
  const page = name === 'index.html' ? bundledHome : withNavigation(name);
  const html = page.replace(localResource, (_, prefix, file) => prefix + versioned(file) + '"');
  fs.writeFileSync(output(name), html);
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

// Only public pages belong in the sitemap. Privacy and sign-up stay noindex.
fs.writeFileSync(
  path.join(OUT, 'robots.txt'),
  `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`
);
// Use the last content commit, never the build date. Omit the date outside a Git checkout.
const entries = PUBLIC_PAGES.map(name => {
  const lastEdit = spawnSync('git', ['log', '-1', '--format=%cs', '--', path.join(SRC, name)], { encoding: 'utf8' });
  const date = lastEdit.stdout?.trim();
  const lastmod = /^\d{4}-\d{2}-\d{2}$/.test(date) ? `\n    <lastmod>${date}</lastmod>` : '';
  return `  <url>\n    <loc>${canonical(name)}</loc>${lastmod}\n  </url>`;
});
fs.writeFileSync(
  path.join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`
);

console.log(`build_site: ${FILES.length + STATIC_FILES.length} site files and ${used.size} shared assets (${(bytes / 1048576).toFixed(1)} MB) written to ${OUT}/`);
