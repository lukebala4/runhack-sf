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
import { filmPages } from './films.mjs';

const SRC = 'creative/28 Journey Website II';
const OUT = 'dist';
const SITE = 'https://www.runninghackathon.com';
const PAGES_HOST = 'https://lukebala4.github.io/runhack-sf/';
const ARTICLE_LABELS = { 'mechanics.html': 'Rules & judging', 'blog.html': 'Race stories' };
const FILMS = filmPages(SITE);
const ARTICLE_PAGES = [...Object.keys(ARTICLE_LABELS), ...Object.keys(FILMS)];
const PUBLIC_PAGES = ['index.html', ...ARTICLE_PAGES];
const canonical = name => SITE + '/' + (name === 'index.html' ? '' : name);
const FILES = [
  ...PUBLIC_PAGES, 'privacy.html', 'sign-up.html', 'type/lettering.css', 'site.css',
  'blend.css', 'blend-cover.css', 'leaderboard.css', 'finish.css', 'film.css',
  'invitation.css', 'relay.css', 'story.css', 'directory.css', 'chapter.css', 'edition.css', 'studies.css',
  'site.js', 'dialogs.js', 'directory.js', 'chapters.js', 'mechanics.js', 'pass.js', 'dome.css',
];
const STATIC_FILES = ['type/run-hack-display.woff2', 'type/run-hack-display-italic.woff2', 'favicon.ico', 'favicon-96x96.png', 'favicon-192x192.png', 'apple-touch-icon.png'];

const fail = (why) => { console.error('build_site: ' + why); process.exit(1); };
if (!fs.existsSync(path.join(SRC, 'index.html'))) fail(`run me from the repository root (no ${SRC}/index.html here)`);

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// Keep the React Bits notice with the homepage adaptations.
const used = new Set(['assets/licenses/react-bits-LICENSE.txt']);
const asset = (p) => { const clean = decodeURIComponent(p); used.add(clean); return p; };

function versioned(name, root = OUT) {
  const bytes = fs.readFileSync(path.join(root, name));
  return name + '?v=' + createHash('sha256').update(bytes).digest('hex').slice(0, 12);
}
// Icons are copied unchanged after the HTML is built. Hash their source bytes.
const iconUrl = file => '/' + versioned(file, file.startsWith('assets/') ? '.' : SRC);

for (const name of FILES) {
  let text = FILMS[name]?.html ?? fs.readFileSync(path.join(SRC, name), 'utf8');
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
    text = text.replace(/(<link\s+rel="(?:icon|apple-touch-icon)"\s+href=")\/?([\w./-]+)(?:\?[^"]*)?"/g,
      (_, prefix, file) => prefix + iconUrl(file) + '"');
  }
  if (name === 'sign-up.html') text = text.replaceAll('./#waitlist', '/#waitlist');
  if (ARTICLE_LABELS[name]) {
    const trail = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Running Hackathon', item: canonical('index.html') },
        { '@type': 'ListItem', position: 2, name: ARTICLE_LABELS[name], item: canonical(name) },
      ],
    };
    text = text.replace('</head>', `  <script type="application/ld+json">${JSON.stringify(trail)}</script>\n</head>`);
  }
  if (name === 'index.html') {
    // A homepage photo swap must also update the link previews.
    const hero = text.match(/<picture class="race-scene">\s*<source\b[^>]*srcset="([^"]+)"[^>]*>\s*<img\b[^>]*alt="([^"]+)"/);
    if (!hero) fail('index.html: missing hero photo or description');
    const [, photo, description] = hero;
    for (const [attribute, key] of [['property', 'og:image'], ['name', 'twitter:image']]) {
      if (!text.includes(`<meta ${attribute}="${key}" content="${SITE}/${photo}">`) ||
          !text.includes(`<meta ${attribute}="${key}:alt" content="${description}">`)) {
        fail('index.html: link preview image and description must match the hero');
      }
    }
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
          logo: SITE + iconUrl('favicon-192x192.png'),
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
  const nav = [mast, dialog, waitlist].join('\n')
    .replaceAll('href="#film"', 'href="./"')
    .replaceAll('href="#', 'href="./#')
    .replaceAll(`href="${name}#`, 'href="#')
    .replaceAll('href="blog.html"', name === 'blog.html' ? 'href="#top"' : 'href="blog.html"')
    .replaceAll('href="mechanics.html"', name === 'mechanics.html' ? 'href="#relay"' : 'href="mechanics.html"');
  return article.replace(fallback, `<div class="tour-ui">${nav}</div>`);
}
// The guide and stories share their layout. Keep the guide's cascade, including
// its scoped leaderboard and photo rules, so the second visit reuses the sheet.
function writeStyles(sheet, pages) {
  const files = new Set();
  for (const page of pages) {
    for (const [, file] of built(page).matchAll(styles)) files.add(file);
  }
  fs.writeFileSync(output(sheet), Array.from(files, bundleStyles).join('\n'));
}
writeStyles('home.css', ['index.html']);
writeStyles('articles.css', ARTICLE_PAGES);

function withStyles(name, page) {
  const first = page.search(styles);
  if (first === -1) fail(`${name}: no stylesheets found`);
  const sheet = name === 'index.html' ? 'home.css' : 'articles.css';
  return page.replace(styles, (tag, file, offset) => offset === first
    ? `<link rel="stylesheet" href="${sheet}">` : '');
}
// Version the final CSS and JS after rewriting source paths and bundling styles.
const localResource = /(<(?:link|script)\b[^>]*?\s(?:href|src)="\/?)([\w./-]+\.(?:css|js))(?:\?[^"]*)?"/g;
// Warm only the other static pages on link intent. Never speculate on forms or media.
const pageLinks = "a[href='blog.html'], a[href='mechanics.html'], .mast a[href='./']";
const rules = JSON.stringify({ prerender: [{ where: { selector_matches: pageLinks }, eagerness: 'moderate' }] });
const homeWithPrefetch = home.replace('</head>', '<link rel="prefetch" as="style" href="articles.css">\n</head>');
for (const name of PUBLIC_PAGES) {
  const page = withStyles(name, name === 'index.html' ? homeWithPrefetch : withNavigation(name));
  const html = page.replace(localResource, (_, prefix, file) => prefix + versioned(file) + '"');
  fs.writeFileSync(output(name), html.replace('</head>', `<script type="speculationrules">${rules}</script>\n</head>`));
}

for (const name of STATIC_FILES) fs.copyFileSync(path.join(SRC, name), path.join(OUT, name));
// Search engines still fetch the previous site's SVG icon URL.
fs.copyFileSync('assets/catalogue/running-hackathon-logo-float-t.svg', output('icon.svg'));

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
  const source = FILMS[name] ? 'scripts/films.mjs' : path.join(SRC, name);
  const lastEdit = spawnSync('git', ['log', '-1', '--format=%cs', '--', source], { encoding: 'utf8' });
  const date = lastEdit.stdout?.trim();
  const lastmod = /^\d{4}-\d{2}-\d{2}$/.test(date) ? `\n    <lastmod>${date}</lastmod>` : '';
  const film = FILMS[name];
  const video = film ? `
    <video:video>
      <video:thumbnail_loc>${film.video.thumbnailUrl}</video:thumbnail_loc>
      <video:title>${film.video.name}</video:title>
      <video:description>${film.video.description}</video:description>
      <video:content_loc>${film.video.contentUrl}</video:content_loc>
      <video:duration>${film.seconds}</video:duration>
      <video:publication_date>${film.video.uploadDate}</video:publication_date>
    </video:video>` : '';
  return `  <url>\n    <loc>${canonical(name)}</loc>${lastmod}${video}\n  </url>`;
});
fs.writeFileSync(
  path.join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n${entries.join('\n')}\n</urlset>\n`
);

console.log(`build_site: ${FILES.length + STATIC_FILES.length} site files and ${used.size} shared assets (${(bytes / 1048576).toFixed(1)} MB) written to ${OUT}/`);
