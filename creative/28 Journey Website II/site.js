/* Running Hackathon San Francisco. Plain script, no dependencies, nothing that runs while the reader scrolls. */

/* On a phone the sponsor buttons hand over to the phone's own mail app; on a computer they open a Gmail draft. */
(() => {
  if (!matchMedia('(pointer: coarse)').matches) return;
  for (const a of document.querySelectorAll('a[href*="mail.google.com/mail/?view=cm"]')) {
    a.href = 'mailto:runninghackathon@gmail.com?subject=' + encodeURIComponent('Sponsorship enquiry | Running Hackathon San Francisco') + '&body=' + encodeURIComponent("Hi Running Hackathon team,\n\nI'm [name] from [company]. We'd like to hear more about sponsoring Running Hackathon San Francisco in spring 2027. Could you send the sponsor deck and a few times to talk?\n\nThanks");
    a.removeAttribute('target');
    const note = a.querySelector('.sr'); if (note) note.textContent = ' (opens your mail app)';
  }
})();

/* The three lines in the top bar open the menu; a press elsewhere, Escape, or choosing a link closes it. */
(() => {
  const btn = document.querySelector('.menu-btn'), list = document.getElementById('menu-list');
  if (!btn || !list) return;
  const set = open => { list.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', e => { e.stopPropagation(); set(list.hidden); });
  document.addEventListener('click', e => { if (!list.hidden && (!list.contains(e.target) || e.target.closest('a'))) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !list.hidden) { set(false); btn.focus(); } });
  list.addEventListener('focusout', e => { if (!list.contains(e.relatedTarget) && e.relatedTarget !== btn) set(false); });
})();

/* The address can be copied with one press. */
(() => {
  for (const b of document.querySelectorAll('[data-copy]')) b.addEventListener('click', () => {
    const text = b.dataset.copy, row = b.parentNode, note = row.querySelector('.copied');
    const done = () => { if (!note) return; note.textContent = 'Copied to clipboard'; row.classList.add('done'); clearTimeout(b._t); b._t = setTimeout(() => { note.textContent = ''; row.classList.remove('done'); }, 2200); };
    const old = () => {
      const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.append(t); t.select();
      try { if (document.execCommand('copy')) done(); } catch (e) {}
      t.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, old); else old();
  });
})();

/* The London film plays on the page, in a full-screen player, instead of opening the file. */
(() => {
  const player = document.getElementById('player');
  if (!player || !player.showModal) return;
  const film = player.querySelector('video');
  let opener = null;
  for (const a of document.querySelectorAll('[data-film]')) a.addEventListener('click', e => {
    e.preventDefault();
    opener = a.closest('#menu-list') ? document.querySelector('.menu-btn') : a;
    player.showModal();
    const p = film.play(); if (p && p.catch) p.catch(() => {});
  });
  player.addEventListener('close', () => { film.pause(); if (opener) opener.focus({ preventScroll: true }); });
  player.querySelector('.player-close').addEventListener('click', () => player.close());
  player.addEventListener('click', e => { if (e.target === player) player.close(); });
})();

/* The page scrolls by itself. This file only reacts to things coming on and off screen:
   it clears the bar over the cover, marks the section you are in (in the bar, the menu and the address),
   starts a film when it is on screen and stops it when it is not, and draws the highlighter once.
   Nothing here runs while the reader scrolls. */
(() => {
  'use strict';
  const io = 'IntersectionObserver' in window;
  const bar = document.getElementById('bar');

  // the bar: clear over the cover photograph, solid from the moment the next band has risen to meet it
  // (.bar-line stands over the cover and is off the top of the screen from exactly that moment)
  const line = document.querySelector('.bar-line');
  if (bar && line && io) new IntersectionObserver(([e]) => bar.classList.toggle('solid', !e.isIntersecting)).observe(line);
  else if (bar) bar.classList.add('solid');

  // which section the reader is in: the one crossing a line a little under the bar (22% of the way down the screen),
  // so a section is marked as soon as a link has brought it under the bar, however short it is
  const links = [...document.querySelectorAll('.bar-nav a, .menu-here a')];
  let current = null, settled = false;
  const here = id => {
    if (id === current) return;
    current = id;
    for (const a of links) { if (id && a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }
    // keep the address on the section in view, so copying it shares that part (only once the visitor has done
    // something, so the address they arrived with is not overwritten by the page settling)
    if (settled && history.replaceState) { try { history.replaceState(null, '', id ? '#' + id : location.pathname + location.search); } catch (e) {} }
  };
  if (io) {
    // several sections can be on the line at once (the cover stays put under the ones that rise over it):
    // the last of them in the page's order is the one being read
    const secs = [...document.querySelectorAll('main section[data-nav]')], on = new Set();
    const spy = new IntersectionObserver(es => {
      for (const e of es) { if (e.isIntersecting) on.add(e.target); else on.delete(e.target); }
      const last = secs.filter(s => on.has(s)).pop();
      if (last) here(last.dataset.nav);
      else if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) here(secs[secs.length - 1].dataset.nav);   // the foot of the page
    }, { rootMargin: '-22% 0px -77% 0px' });
    for (const s of secs) spy.observe(s);
    for (const t of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(t, () => { settled = true; }, { passive: true, once: true });
  }

  // films: fetched when near, playing only while on screen, with a pause button
  const tall = matchMedia('(max-width: 760px) and (orientation: portrait)').matches;
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator.connection && navigator.connection.saveData);
  for (const fig of document.querySelectorAll('.film')) {
    const v = fig.querySelector('video.loop'), btn = fig.querySelector('.film-pause');
    if (!v) continue;
    let want = !quiet, seen = false, loaded = false;
    v.addEventListener('loadeddata', () => fig.classList.add('rolling'), { once: true });   // until then the still shows
    const load = () => { if (loaded) return; loaded = true; v.src = tall ? v.dataset.tall : v.dataset.wide; };
    const sync = () => {
      // only a refusal to play by itself switches the loop off; a play cut short by scrolling on is not one
      if (seen && want && !document.hidden) { load(); const p = v.play(); if (p && p.catch) p.catch(err => { if (!err || err.name !== 'NotAllowedError') return; want = false; if (btn) btn.setAttribute('aria-pressed', 'true'); }); }
      else if (!v.paused) v.pause();
      if (btn) btn.setAttribute('aria-pressed', String(!want));
    };
    if (io) {
      new IntersectionObserver(([e]) => { if (e.isIntersecting && want) load(); }, { rootMargin: '60% 0px' }).observe(fig);
      new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }, { threshold: 0.35 }).observe(fig);
    }
    if (btn) btn.addEventListener('click', () => { want = !want; sync(); });
    document.addEventListener('visibilitychange', sync);
    sync();
  }

  // the highlighter on the press clipping is drawn once
  const clip = document.querySelector('.clip');
  if (clip && io) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { clip.classList.add('seen'); o.disconnect(); } }, { threshold: 0.6 }).observe(clip);
  else if (clip) clip.classList.add('seen');

  // the impact figures fill with ink as they come up the screen: lay an inked copy of each line over the pale one
  // (the movement itself is CSS on a view timeline; without that, or with reduced motion, the lines are simply ink)
  if (window.CSS && CSS.supports('animation-timeline: view()') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (const el of document.querySelectorAll('.reach-words .h, .distance .lane-1 .h')) {
      const win = document.createElement('span'), ink = document.createElement('span');
      win.className = 'fill-win'; win.setAttribute('aria-hidden', 'true'); win.inert = true;
      ink.className = 'fill-ink'; ink.innerHTML = el.innerHTML;
      win.append(ink); el.append(win); el.classList.add('fill-on');
    }
  }
})();

/* The cover wordmark inks in as the page arrives: the fill follows the typeface and the cover photograph, never
   runs ahead of them, and takes at least half a second so it reads as one movement. It ends itself. */
(() => {
  const root = document.documentElement, h1 = document.querySelector('.cover h1');
  if (!root.classList.contains('ink')) return;
  let over = false;
  const end = () => { if (over) return; over = true; root.classList.remove('ink'); if (h1) h1.style.removeProperty('--f'); };
  if (!h1) { end(); return; }
  const img = document.querySelector('.cover .photo img');
  const arrived = !img ? Promise.resolve() : new Promise(done => { if (img.complete) done(); else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); } });
  const face = document.fonts && document.fonts.load ? document.fonts.load('800 1em "Inter Tight"').catch(() => {}) : Promise.resolve();
  let real = 0.12, shown = 0, last = performance.now();
  face.then(() => { real += 0.28; });
  arrived.then(() => { real += 0.6; });
  const tick = now => {
    if (over) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    shown = Math.min(real, shown + dt / 0.55);
    h1.style.setProperty('--f', shown.toFixed(3));
    if (shown >= 0.999) end(); else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  setTimeout(end, 4500);
})();
