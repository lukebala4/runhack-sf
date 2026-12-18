/* Running Hackathon San Francisco. Plain script, no dependencies, nothing that runs while the reader scrolls the page. */

/* The address can be copied with one press. */
(() => {
  for (const b of document.querySelectorAll('[data-copy]')) b.addEventListener('click', () => {
    const text = b.dataset.copy, row = b.parentNode, note = row.querySelector('.copied');
    const done = () => { if (!note) return; note.textContent = 'Copied to clipboard'; row.classList.add('done'); clearTimeout(b._t); b._t = setTimeout(() => { note.textContent = ''; row.classList.remove('done'); }, 2200); };
    const old = () => {
      const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      (b.closest('dialog') || document.body).append(t); t.select();
      try { if (document.execCommand('copy')) done(); } catch (e) {}
      t.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, old); else old();
  });
})();

/* Mark the current section and pause the films outside the viewport. */
(() => {
  'use strict';
  const io = 'IntersectionObserver' in window;

  let settled=false;
  for(const t of ["wheel","touchstart","keydown","pointerdown"]) addEventListener(t,()=>{settled=true},{passive:true,once:true});
  // A visitor who arrived at a part of the page is put back on it once the typefaces are in (they shift things a
  // line or so), unless they have already started to move about, or the browser is putting them back where they
  // were (a reload, the Back button). Links within the page glide only after that (html.arrived in site.css): a
  // glide still running when the typefaces land would carry on from the wrong place and stop short of the section.
  const arrived = () => requestAnimationFrame(() => document.documentElement.classList.add('arrived'));
  const nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
  if (location.hash.length > 1 && (!nav || nav.type === 'navigate') && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (!settled) { let t = null; try { t = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) {} if (t) t.scrollIntoView(); }
      arrived();
    }, arrived);
  } else arrived();

  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator.connection && navigator.connection.saveData);
  // The full film has native playback controls. Respect a manual pause when returning to it.
  const hero = document.querySelector('#film video');
  // The two encodes share a timeline. Follow off-centre runners in portrait,
  // and fit the entire frame for the partner titles and group photographs.
  if (window.VTTCue) {
    const framing = hero.addTextTrack('metadata');
    framing.mode = 'hidden';
    const shots = [
      [1.6,3.04,40], [4.2,4.6,61], [9.84,11.16,'wide'], [11.92,12.64,43],
      [15.88,17.72,62], [20.68,21.64,37], [25.12,25.96,59], [31.52,32.76,41],
      [37.08,38.24,60], [39.16,40,40], [44.4,45.16,61], [47.92,49,40],
      [55.56,56.64,'wide'], [59.2,60.12,42], [60.92,62.44,77],
      [64.28,65.56,35], [67.56,69.32,37], [72.8,74.32,39], [80.32,91.44,'wide']
    ];
    for (const [start,end,focus] of shots) framing.addCue(new VTTCue(start,end,String(focus)));
    framing.addEventListener('cuechange', () => {
      const focus = framing.activeCues[0]?.text;
      hero.classList.toggle('show-frame', focus === 'wide');
      hero.style.setProperty('--focus', focus && focus !== 'wide' ? focus + '%' : '50%');
    });
  }
  let visible = !io, active = false, resume = !quiet;
  function syncHero() {
    const showing = visible && !document.hidden && !document.querySelector('dialog[open]');
    if (active === showing) return;
    active = showing;
    if (active) {
      if (resume) hero.play().catch(() => {}); // The browser may require a tap.
    } else {
      resume = !hero.paused;
      hero.pause();
    }
  }
  if (io) {
    new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].intersectionRatio >= .35;
      syncHero();
    }, { threshold: .35 }).observe(hero);
  }
  document.addEventListener('visibilitychange', syncHero);
  document.addEventListener('dialog-change', syncHero);
  syncHero();

  // The Barcelona preview uses a short loop with a separate pause button.
  const tall = matchMedia('(max-width: 760px) and (orientation: portrait)').matches;
  for (const fig of document.querySelectorAll('.film')) {
    const v = fig.querySelector('video.loop'), btn = fig.querySelector('.film-pause');
    if (!v) continue;
    let want = !quiet, seen = false, loaded = false;
    v.addEventListener('loadeddata', () => fig.classList.add('rolling'), { once: true });   // until then the still shows
    const load = () => { if (loaded) return; loaded = true; v.src = tall ? v.dataset.tall : v.dataset.wide; };
    const sync = () => {
      // only a refusal to play by itself switches the loop off; a play cut short by scrolling on is not one
      if (seen && want && !document.hidden && !document.querySelector('dialog[open]')) { load(); const p = v.play(); if (p && p.catch) p.catch(err => { if (!err || err.name !== 'NotAllowedError') return; want = false; if (btn) btn.setAttribute('aria-pressed', 'true'); }); }
      else if (!v.paused) v.pause();
      if (btn) btn.setAttribute('aria-pressed', String(!want));
    };
    if (io) {
      new IntersectionObserver(es => { if (es[es.length - 1].isIntersecting && want) load(); }, { rootMargin: '60% 0px' }).observe(fig);
      new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; sync(); }, { threshold: 0.35 }).observe(fig);
    }
    if (btn) btn.addEventListener('click', () => { want = !want; sync(); });
    document.addEventListener('visibilitychange', sync);
    document.addEventListener('dialog-change',sync);
    sync();
  }

  // the highlighter on the press clipping is drawn once
  const clip = document.querySelector('.clip');
  if (clip && io) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { clip.classList.add('seen'); o.disconnect(); } }, { threshold: 0.6 }).observe(clip);
  else if (clip) clip.classList.add('seen');
})();
