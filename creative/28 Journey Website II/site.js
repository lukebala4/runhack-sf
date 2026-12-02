/* Running Hackathon San Francisco. Plain script, no dependencies, nothing that runs while the reader scrolls the page. */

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
  const bar = document.getElementById('bar'), cover = document.getElementById('cover');
  if (bar && cover && 'IntersectionObserver' in window) {
    const showBar = show => {
      bar.toggleAttribute('inert', !show);
      if (!show) set(false);
    };
    bar.classList.add('scroll-nav');
    showBar(window.scrollY > 0);
    new IntersectionObserver(([entry]) => {
      showBar(entry.boundingClientRect.top < 0);
    }, { threshold: 1 }).observe(cover.querySelector('.cover-start'));

    const titles = cover.querySelector('.cover-titles');
    new IntersectionObserver(([entry]) => {
      titles.classList.toggle('leaving', entry.boundingClientRect.top < 0);
    }, { threshold: .99 }).observe(cover.querySelector('h1'));
  }
  btn.addEventListener('click', e => { e.stopPropagation(); set(list.hidden); });
  document.addEventListener('click', e => { if (!list.hidden && (!list.contains(e.target) || e.target.closest('a'))) set(false); });
  document.addEventListener('pointerdown', e => { if (!list.hidden && !list.contains(e.target) && !btn.contains(e.target)) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !list.hidden) { set(false); btn.focus(); } });
  // focus leaving for something outside closes it; focus that goes nowhere (plain text in the menu was pressed) does not
  list.addEventListener('focusout', e => { const to = e.relatedTarget; if (to && !list.contains(to) && to !== btn) set(false); });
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
    film.focus({ preventScroll: true });
    const p = film.play(); if (p && p.catch) p.catch(() => {});
  });
  player.addEventListener('close', () => { film.pause(); if (opener) opener.focus({ preventScroll: true }); });
  player.querySelector('.player-close').addEventListener('click', () => player.close());
  player.addEventListener('click', e => { if (e.target === player) player.close(); });
})();

/* Mark the current section and pause the films outside the viewport. */
(() => {
  'use strict';
  const io = 'IntersectionObserver' in window;

  // which section the reader is in: the one crossing a line a little under the bar (22% of the way down the screen),
  // so a section is marked as soon as a link has brought it under the bar, however short it is
  const links = [...document.querySelectorAll('.bar-nav a, .menu-here a')];
  const bar = document.querySelector('.bar');
  const secs = [...document.querySelectorAll('section[data-nav]')];
  let current = null, settled = false;
  let chapterSections = [], progressFrame = 0, lastProgress = -1;
  function updateProgress() {
    progressFrame = 0;
    if (!chapterSections.length) return;
    const top = chapterSections[0].getBoundingClientRect().top;
    const bottom = chapterSections[chapterSections.length - 1].getBoundingClientRect().bottom;
    const fraction = (innerHeight * .22 - top) / Math.max(1, bottom - top);
    const percent = Math.round(Math.max(0, Math.min(1, fraction)) * 100);
    if (percent !== lastProgress) {
      bar.style.setProperty('--chapter-progress', percent + '%');
      lastProgress = percent;
    }
  }
  function queueProgress() {
    if (current && !progressFrame) progressFrame = requestAnimationFrame(updateProgress);
  }
  const here = id => {
    if (id === current) return;
    current = id;
    chapterSections = secs.filter(section => section.dataset.nav === id);
    queueProgress();
    for (const a of links) { if (id && a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }
    // keep the address on the section in view, so copying it shares that part (only once the visitor has done
    // something, so the address they arrived with is not overwritten by the page settling)
    if (settled && history.replaceState) { try { history.replaceState(null, '', id ? '#' + id : location.pathname + location.search); } catch (e) {} }
  };
  if (io) {
    // At a shared section boundary, use the later section.
    const on = new Set();
    const spy = new IntersectionObserver(es => {
      for (const e of es) { if (e.isIntersecting) on.add(e.target); else on.delete(e.target); }
      const last = secs.filter(s => on.has(s)).pop();
      if (last) here(last.dataset.nav);
      else if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) here(secs[secs.length - 1].dataset.nav);   // the foot of the page
    }, { rootMargin: '-22% 0px -77% 0px' });
    for (const s of secs) spy.observe(s);
    addEventListener('scroll', queueProgress, { passive:true });
    addEventListener('resize', queueProgress);
  }
  for (const t of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(t, () => { settled = true; }, { passive: true, once: true });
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
      new IntersectionObserver(es => { if (es[es.length - 1].isIntersecting && want) load(); }, { rootMargin: '60% 0px' }).observe(fig);
      new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; sync(); }, { threshold: 0.35 }).observe(fig);
    }
    if (btn) btn.addEventListener('click', () => { want = !want; sync(); });
    document.addEventListener('visibilitychange', sync);
    sync();
  }

  // the highlighter on the press clipping is drawn once
  const clip = document.querySelector('.clip');
  if (clip && io) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { clip.classList.add('seen'); o.disconnect(); } }, { threshold: 0.6 }).observe(clip);
  else if (clip) clip.classList.add('seen');

  // the hedgehog runs in once, when its lane has come on screen
  const lane = document.querySelector('.hogrun');
  if (lane && io) { lane.classList.add('ready'); new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { lane.classList.add('run'); o.disconnect(); } }, { threshold: 0.6 }).observe(lane); }

})();

/* The photographs on the track board: a strip to scroll sideways by hand, London and Barcelona separately.
   It never ends. Each city's set is laid several times in a row (three copies before the one the visitor starts in,
   one after) and whenever the strip comes to rest it is stepped back to that home copy by a whole number of sets,
   so the same pictures stay under the eye. Going forward, another copy is added at the far end whenever the end
   comes near, which moves nothing, so a run of quick flicks can never reach it; going back there are two and a half
   sets of runway. The strip is never moved by script while a finger is on it or while it is still gliding: on an
   iPhone that stops the glide or makes it jump, and other browsers ignore it. */
(() => {
  const reel = document.querySelector('[data-reel]');
  if (!reel) return;
  reel.classList.add('live');   // from here on the strip has its controls and its loop (see site.css)
  const BEFORE = 3;             // copies laid before the home copy
  const views = [...reel.querySelectorAll('.reel-view')], picks = [...reel.querySelectorAll('.pick button')];
  const counter = reel.querySelector('.step-count');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const st = new Map(views.map(v => [v, { built: false, w: 0, left: null, touch: false, drag: null, t: 0, extra: 0 }]));
  let active = views.find(v => !v.hidden) || views[0], goal = null, goalAt = 0;

  // one set's width, measured (it is a fraction of a pixel on most screens); a hidden view keeps its last width
  const measure = v => {
    const s = st.get(v);
    if (!s.built) return 0;
    const start = s.first.getBoundingClientRect().left;
    const w = s.after.getBoundingClientRect().left - start;
    if (w > 0 && w !== s.w) {
      s.w = w;
      s.midpoints = s.items.map(item => {
        const box = item.getBoundingClientRect();
        return box.left - start + box.width / 2;
      });
    }
    return w;
  };
  // Once most of the leading photo has left the strip, count the next one.
  const updateCounter = v => {
    const s = st.get(v);
    if (v !== active || !counter || !s.w) return;
    const position = ((v.scrollLeft % s.w) + s.w) % s.w;
    const index = s.midpoints.findIndex(midpoint => midpoint >= position);
    const number = index < 0 ? 1 : index + 1;
    const label = String(number).padStart(2, '0') + ' / ' + String(s.n).padStart(2, '0');
    if (counter.textContent !== label) counter.textContent = label;
  };
  // lay the copies and bring the pictures in (the copies are the same files, so they cost no extra download)
  const build = v => {
    const s = st.get(v); if (s.built) return; s.built = true;
    const list = v.querySelector('.strip'), items = [...list.children];
    for (const img of list.querySelectorAll('img')) img.loading = 'eager';
    s.list = list; s.items = items; s.n = items.length;
    s.copy = () => items.map(li => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); const img = c.querySelector('img'); if (img) img.alt = ''; return c; });
    for (let i = 0; i < BEFORE; i++) list.prepend(...s.copy());
    list.append(...s.copy());
    s.first = items[0]; s.after = list.children[s.n * (BEFORE + 1)];
    // start with the last picture of the set showing at the left edge, and make sure the right edge cuts a picture
    // too (not the join between two), so both edges say there is more
    if (measure(v)) {
      const cw = v.clientWidth; let peek = Math.max(32, Math.min(120, cw * 0.1)), x = 0;
      // d = how far the join after this picture sits past the right edge; if it is within 32 px of the edge, shift
      // the start so that join is 48 px past it and the next picture is plainly cut
      for (const li of items) { x += li.getBoundingClientRect().width; const d = x + peek - cw; if (Math.abs(d) < 32) { peek += 48 - d; break; } if (d > 0) break; }
      v.scrollLeft = s.w * BEFORE - peek;
      updateCounter(v);
    }
  };
  // while it moves forward: keep at least a set of pictures ahead by adding a copy at the far end (nothing shifts)
  const grow = v => { const s = st.get(v); if (s.built && s.w && s.extra < 60 && v.scrollLeft > v.scrollWidth - v.clientWidth - s.w) { s.list.append(...s.copy()); s.extra++; } };
  // at rest only: step back into the home copy, then take away the copies that were added ahead
  // an arrow press still on its way (see step, below) is not rest, whatever a scrollend says
  const flying = v => v === active && goal !== null && Math.abs(v.scrollLeft - goal) >= 2 && performance.now() - goalAt < 2500;
  const settle = v => {
    const s = st.get(v); if (!s.built || s.touch || s.drag || !(measure(v) > 0)) return;
    if (flying(v)) { rest(v); return; }
    const lo = s.w * (BEFORE - 0.5), x = v.scrollLeft, to = ((x - lo) % s.w + s.w) % s.w + lo;
    if (Math.abs(to - x) > 1) { v.scrollLeft = to; if (v === active && goal !== null) goal += to - x; }
    for (; s.extra > 0; s.extra--) for (let i = 0; i < s.n; i++) s.list.lastElementChild.remove();
  };
  // 'at rest' is decided twice over: the browser's own scrollend where it sends one, and in any case a pause in the
  // scroll events followed by a second look a moment later (some engines send no scrollend for a wheel or a trackpad)
  const rest = v => { const s = st.get(v); clearTimeout(s.t); s.t = setTimeout(() => { const x = v.scrollLeft; s.t = setTimeout(() => { if (v.scrollLeft === x) settle(v); else rest(v); }, 90); }, 170); };

  for (const v of views) {
    const s = st.get(v);
    v.addEventListener('scrollend', () => { clearTimeout(s.t); settle(v); });
    v.addEventListener('scroll', () => { updateCounter(v); grow(v); rest(v); }, { passive: true });
    // a finger coming down stops any glide, so that is a moment of rest too: step back before the finger takes hold
    // (the step is by whole sets, so nothing is seen to move)
    v.addEventListener('touchstart', () => { clearTimeout(s.t); if (v === active) goal = null; settle(v); s.touch = true; }, { passive: true });
    v.addEventListener('wheel', () => { if (v === active) goal = null; }, { passive: true });   // the visitor has taken over from a press
    for (const t of ['touchend', 'touchcancel']) v.addEventListener(t, e => { s.touch = [...e.touches].some(f => v.contains(f.target)); if (!s.touch) rest(v); }, { passive: true });
    // a mouse can drag the strip (a finger and a trackpad scroll it natively)
    const drop = () => { if (!s.drag) return; s.drag = null; v.classList.remove('dragging'); settle(v); };
    v.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0 || !s.built) return; s.drag = { x: e.clientX, left: v.scrollLeft, moved: false, id: e.pointerId }; });
    v.addEventListener('pointermove', e => {
      const d = s.drag; if (!d) return;
      if (e.pointerId !== d.id || !(e.buttons & 1)) { drop(); return; }   // the button was let go somewhere else
      const dx = e.clientX - d.x; if (!d.moved) { if (Math.abs(dx) < 6) return; d.moved = true; goal = null; v.classList.add('dragging'); try { v.setPointerCapture(d.id); } catch (err) {} }
      let x = d.left - dx; if (s.w) { const lo = s.w * (BEFORE - 0.5); while (x < lo) { x += s.w; d.left += s.w; } while (x >= lo + s.w) { x -= s.w; d.left -= s.w; } }
      v.scrollLeft = x; e.preventDefault();
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) v.addEventListener(t, drop);
    addEventListener('pointerup', drop); addEventListener('blur', drop);
  }
  // back and forward: most of a screenful at a time. Presses in quick succession add up (each starts from where the
  // last one was heading) but never run more than three screens ahead of the strip, and a held key takes one step
  // at a time. There is always room to go: backwards, the strip is first stepped a whole set along (which shows
  // nothing); forwards, copies are added at the far end.
  const steps = [...reel.querySelectorAll('.step button')];
  const step = (dir, held) => {
    const s = st.get(active); if (!s.built) build(active);
    const now = performance.now(), cw = active.clientWidth;
    const pending = goal !== null && now - goalAt <= 2500 && Math.abs(active.scrollLeft - goal) >= 2;
    if (held && (pending || now - goalAt < 480)) return;   // a held key: a step, a beat to look, the next step
    if (!pending) { goal = null; settle(active); goal = active.scrollLeft; }
    const reach = Math.min(cw * 3, (s.w || Infinity) * 0.9);
    goal = Math.max(active.scrollLeft - reach, Math.min(active.scrollLeft + reach, goal + dir * cw * 0.8)); goalAt = now;
    if (s.w) {
      for (let i = 0; i < 3 && goal < s.w * 0.5; i++) { const was = active.scrollLeft; active.scrollLeft = was + s.w; goal += active.scrollLeft - was; }
      while (s.extra < 60 && goal > active.scrollWidth - cw - 2) { s.list.append(...s.copy()); s.extra++; }
    }
    active.scrollTo({ left: goal, behavior: still.matches ? 'auto' : 'smooth' });
  };
  for (const b of steps) {
    b.addEventListener('click', () => step(+b.dataset.step, false));
    // On a touch screen a tap that lands while the strip is still gliding from a swipe is taken by the browser as
    // "stop" and no click follows, so the arrow would seem dead: step when the finger lifts (if it has not moved),
    // and call off the click that would otherwise follow.
    let down = null;
    b.addEventListener('touchstart', e => { const t = e.changedTouches[0]; down = { x: t.clientX, y: t.clientY }; }, { passive: true });
    b.addEventListener('touchend', e => { const t = e.changedTouches[0], d = down; down = null; if (!d || !e.cancelable || Math.hypot(t.clientX - d.x, t.clientY - d.y) > 10) return; e.preventDefault(); step(+b.dataset.step, false); });
    b.addEventListener('touchcancel', () => { down = null; }, { passive: true });
  }
  // the left and right arrow keys do the same from anywhere in the strip or its controls
  reel.addEventListener('keydown', e => { if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return; e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1, e.repeat); }, true);
  // the other city's pictures: its first few once the board has been looked at for a moment, all of them as soon as
  // the visitor reaches for the toggle (so the switch is instant), none at all for a visitor who is saving data
  const other = () => views.find(v => v !== active && !st.get(v).built);
  const warm = all => { const v = other(); if (!v || (navigator.connection && navigator.connection.saveData)) return; const imgs = [...v.querySelectorAll('.strip img')]; for (const img of all ? imgs : [imgs[imgs.length - 1], ...imgs.slice(0, 4)]) if (img) img.loading = 'eager'; };
  const pick = reel.querySelector('.pick');
  if (pick) for (const t of ['pointerenter', 'focusin', 'touchstart']) pick.addEventListener(t, () => warm(true), { passive: true });
  // which city: each keeps its own place
  for (const b of picks) b.addEventListener('click', () => {
    const next = views.find(v => v.dataset.set === b.dataset.city);
    if (!next || next === active) return;
    const was = st.get(active); was.left = active.scrollLeft; was.touch = false; was.drag = null; clearTimeout(was.t); active.classList.remove('dragging');
    active.hidden = true; next.hidden = false; active = next;
    for (const p of picks) p.setAttribute('aria-pressed', String(p === b));
    for (const a of steps) if (next.id) a.setAttribute('aria-controls', next.id);
    goal = null;
    const s = st.get(next);
    if (!s.built) build(next);
    else { const old = s.w; if (s.left !== null) next.scrollLeft = measure(next) > 0 && old ? s.left * s.w / old : s.left; settle(next); }
    updateCounter(next);
  });
  // the pictures are fetched when the board is a screen away; a resize keeps the same pictures in view
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { build(active); o.disconnect(); } }, { rootMargin: '100% 0px' }).observe(reel);
    new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { setTimeout(warm, 1200); o.disconnect(); } }, { threshold: 0.5 }).observe(reel);
  } else build(active);
  if ('ResizeObserver' in window) new ResizeObserver(() => {
    const s = st.get(active);
    goal = null;
    if (!s.built || !s.w) return;
    const was = s.w, at = active.scrollLeft;
    if (measure(active) > 0 && Math.abs(s.w - was) > 0.5) active.scrollLeft = at * s.w / was;
    updateCounter(active);
  }).observe(reel);
})();
