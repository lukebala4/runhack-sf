// uploadDate is when each MP4 first went live on this site, in UTC.
const films = [
  {
    id: 'london', city: 'London', edition: '01', date: '29 August 2026',
    uploadDate: '2026-12-18T01:03:46Z', seconds: 91, width: 1920, height: 1080,
    description: 'Watch 32 teams race around a wet track by the Olympic Stadium. Only the runner on the track could talk to the AI building their software.'
  },
  {
    id: 'barcelona', city: 'Barcelona', edition: '02', date: '24 September 2026',
    uploadDate: '2026-12-23T00:26:46Z', seconds: 64, width: 720, height: 1280,
    description: 'Follow the runners along the Barcelona seafront as they build apps by voice, then head back to Claude Community House for the demos.'
  },
];

export function filmPages(site) {
  return Object.fromEntries(films.map(film => {
    const { id, city, seconds, description, uploadDate, width, height } = film;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(uploadDate) || !Number.isFinite(Date.parse(uploadDate))) {
      throw new Error(`Include a full UTC uploadDate for the ${city} film (YYYY-MM-DDTHH:mm:ssZ)`);
    }
    const other = films.find(item => item !== film);
    const file = id + '-film.html';
    const url = site + '/' + file;
    const contentUrl = site + '/assets/journey/' + id + '-overview.mp4';
    const thumbnailUrl = site + '/assets/journey/' + id + '-film-poster.webp';
    const name = 'Running Hackathon ' + city + ' 2026 | Race film';
    const time = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    const video = {
      '@context': 'https://schema.org', '@type': 'VideoObject', name, description,
      thumbnailUrl, contentUrl, duration: 'PT' + seconds + 'S', uploadDate, width, height,
      url, mainEntityOfPage: url, inLanguage: 'en'
    };
    const html = `<!doctype html>
<html lang="en-GB">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#1311d1">
  <title>${name}</title>
  <meta name="description" content="${description}">
  <meta name="robots" content="noindex">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="video.other">
  <meta property="og:site_name" content="Running Hackathon">
  <meta property="og:title" content="${name}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${thumbnailUrl}">
  <meta property="og:video" content="${contentUrl}">
  <meta property="og:video:type" content="video/mp4">
  <meta property="og:video:width" content="${width}">
  <meta property="og:video:height" content="${height}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="favicon.ico" sizes="48x48">
  <link rel="icon" href="favicon-192x192.png" type="image/png" sizes="192x192">
  <link rel="icon" href="../../assets/catalogue/running-hackathon-logo-float-t.svg" type="image/svg+xml" sizes="any">
  <link rel="apple-touch-icon" href="apple-touch-icon.png" sizes="180x180">
  <link rel="stylesheet" href="type/lettering.css">
  <link rel="stylesheet" href="edition.css">
  <link rel="stylesheet" href="blend.css">
  <link rel="stylesheet" href="invitation.css">
  <link rel="stylesheet" href="directory.css">
  <link rel="stylesheet" href="film.css">
  <script type="application/ld+json">${JSON.stringify(video)}</script>
  <script defer src="dialogs.js"></script><script defer src="pass.js"></script><script defer src="directory.js"></script>
</head>
<body class="watch-page" id="top">
  <a class="skip" href="#content">Skip to film</a>
  <header class="sitebar"><a href="./">Running Hackathon</a></header>
  <main id="content" class="screening ${id}">
    <div class="screen">
      <video controls playsinline preload="none" width="${width}" height="${height}"
             poster="../../assets/journey/${id}-film-poster.webp" aria-label="Running Hackathon ${city} film">
        ${id === 'london' ? '<source media="(max-width:740px)" src="../../assets/journey/london-overview-mobile.mp4" type="video/mp4">' : ''}
        <source src="../../assets/journey/${id}-overview.mp4" type="video/mp4">
        <a href="../../assets/journey/${id}-overview.mp4">Play the ${city} film</a>
      </video>
      <button type="button" hidden aria-label="Play the ${city} film">
        <svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true"><path fill="currentColor" d="M2 1v28l23-14Z"/></svg>
      </button>
    </div>
    <div class="film-notes">
      <p>${film.date} <span aria-hidden="true">/</span> <time datetime="${video.duration}">${time}</time></p>
      <h1>${city}<sup>${film.edition}</sup><span class="sr"> race film</span></h1>
      <p>${description}</p>
      <a href="blog.html#${id}">Read the ${city} story <span aria-hidden="true">↗</span></a>
      <a href="${other.id}-film.html" class="other-film">
        <img src="../../assets/journey/${other.id}-film-start.webp" alt="" width="112" height="63">
        Watch the ${other.city} film <span aria-hidden="true">→</span>
      </a>
    </div>
  </main>
  <script>
    const movie = document.querySelector('.screen video');
    const play = document.querySelector('.screen button');
    movie.controls = false;
    play.hidden = false;
    play.onclick = () => {
      play.hidden = true;
      movie.controls = true;
      movie.focus();
      movie.play().catch(() => { play.hidden = false; });
    };
    document.addEventListener('dialog-change', () => { if (document.querySelector('dialog[open]')) movie.pause(); });
  </script>
</body>
</html>`;
    return [file, { html, video, seconds }];
  }));
}
