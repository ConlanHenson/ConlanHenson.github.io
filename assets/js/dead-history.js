// Today in Grateful Dead History
// Asks Relisten's public API (https://api.relisten.net) for every Grateful Dead show played on a
// calendar date, then draws each one as a ticket stub. Setlists load when a stub is opened.
(() => {
  'use strict';

  const API = 'https://api.relisten.net/api/v2/artists/grateful-dead';
  const RELISTEN = 'https://relisten.net/grateful-dead';
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DAYS_IN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  const $ = id => document.getElementById(id);
  const el = {
    date: $('dh-date'), sum: $('dh-summary'), list: $('dh-list'),
    prev: $('dh-prev'), next: $('dh-next'), today: $('dh-today'),
    month: $('dh-month'), day: $('dh-day'), sbd: $('dh-sbd'), newest: $('dh-newest'),
  };
  if (!el.list) return;

  // Text from the API is always escaped before it joins any markup.
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const session = {
    get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked or full */ } },
  };
  const prefs = (() => { try { return JSON.parse(localStorage.getItem('dh-prefs')) || {}; } catch (e) { return {}; } })();
  const savePrefs = () => { try { localStorage.setItem('dh-prefs', JSON.stringify(prefs)); } catch (e) { /* ignore */ } };

  const now = new Date();
  const today = { m: now.getMonth() + 1, d: now.getDate() };
  const same = (a, b) => a.m === b.m && a.d === b.d;
  // Day arithmetic happens in the leap year 2000 so February 29 is always reachable.
  const shift = (md, n) => { const t = new Date(Date.UTC(2000, md.m - 1, md.d + n)); return { m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };
  const fromHash = () => {
    const m = /^#(\d{1,2})-(\d{1,2})$/.exec(location.hash);
    if (!m) return null;
    const mm = +m[1], dd = +m[2];
    return mm >= 1 && mm <= 12 && dd >= 1 && dd <= DAYS_IN[mm - 1] ? { m: mm, d: dd } : null;
  };
  const titleSuffix = document.title.includes(' | ') ? ' | ' + document.title.split(' | ').pop() : '';

  let cur = fromHash() || { m: today.m, d: today.d };
  let shows = [];
  let loaded = false;
  let ctrl = null;

  const parts = date => { const [y, m, d] = String(date || '').split('-'); return { y, m, d }; };
  const isFull = p => /^\d{4}$/.test(p.y) && /^\d{2}$/.test(p.m) && /^\d{2}$/.test(p.d);
  const yearsAgo = (y, m, d) => now.getFullYear() - y - (m > today.m || (m === today.m && d > today.d) ? 1 : 0);
  const showLength = s => {
    if (!s || s < 60) return '';
    const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
    return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
  };
  const trackTime = s => {
    if (s == null || !isFinite(s)) return '';
    s = Math.round(s);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const showUrl = p => `${RELISTEN}/${encodeURIComponent(p.y)}/${encodeURIComponent(p.m)}/${encodeURIComponent(p.d)}`;
  const relistenDayUrl = () => `${RELISTEN}/today-in-history?month=${cur.m}&day=${cur.d}`;

  el.month.innerHTML = MONTHS.map((n, i) => `<option value="${i + 1}">${n}</option>`).join('');
  const fillDays = () => {
    el.day.innerHTML = Array.from({ length: DAYS_IN[cur.m - 1] }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('');
  };
  el.sbd.checked = !!prefs.sbd;
  el.newest.checked = !!prefs.newest;

  function header() {
    el.date.textContent = `${MONTHS[cur.m - 1]} ${cur.d}`;
    const p = shift(cur, -1), n = shift(cur, 1);
    el.prev.querySelector('span').textContent = `${SHORT[p.m - 1]} ${p.d}`;
    el.next.querySelector('span').textContent = `${SHORT[n.m - 1]} ${n.d}`;
    el.prev.setAttribute('aria-label', `Previous day, ${MONTHS[p.m - 1]} ${p.d}`);
    el.next.setAttribute('aria-label', `Next day, ${MONTHS[n.m - 1]} ${n.d}`);
    el.today.disabled = same(cur, today);
    el.month.value = String(cur.m);
    fillDays();
    el.day.value = String(cur.d);
    document.title = (same(cur, today) ? 'Today' : `${MONTHS[cur.m - 1]} ${cur.d}`) + ' in Grateful Dead History' + titleSuffix;
  }

  function go(md) {
    cur = md;
    try { history.replaceState(null, '', same(cur, today) ? location.pathname : `#${cur.m}-${cur.d}`); } catch (e) { /* ignore */ }
    load();
  }

  async function load() {
    header();
    if (ctrl) ctrl.abort();
    const mine = ctrl = new AbortController();
    const key = `dh:v1:${cur.m}-${cur.d}`;
    const cached = session.get(key);
    if (Array.isArray(cached)) { shows = cached; loaded = true; render(); return; }
    loaded = false;
    el.sum.textContent = 'Looking up the shows played on this date.';
    el.list.innerHTML = skeleton();
    el.list.setAttribute('aria-busy', 'true');
    try {
      const r = await fetch(`${API}/shows/on-date?month=${cur.m}&day=${cur.d}`, { signal: mine.signal });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = await r.json();
      if (!Array.isArray(data)) throw new Error('Unexpected response');
      shows = data; loaded = true;
      session.set(key, data);
      render();
    } catch (e) {
      if (e.name === 'AbortError') return;
      failed();
    } finally {
      if (ctrl === mine) el.list.removeAttribute('aria-busy');
    }
  }

  function render() {
    if (!loaded) return;
    const all = shows.filter(s => s && s.display_date);
    const n = all.length;
    const label = `${MONTHS[cur.m - 1]} ${cur.d}`;
    if (!n) {
      el.sum.textContent = `No Grateful Dead shows on record for ${label}.`;
      el.list.innerHTML = '<li class="dh-empty"><p>Nothing on this date. Try the day before or after.</p></li>';
      return;
    }
    const years = all.map(s => +parts(s.display_date).y).filter(Number.isFinite);
    const lo = Math.min(...years), hi = Math.max(...years);
    const sbd = all.filter(s => s.has_soundboard_source).length;
    const span = lo === hi ? `in ${lo}` : `from ${lo} to ${hi}`;
    const boards = sbd === 0 ? (n === 1 ? 'It has no soundboard recording.' : 'None has a soundboard recording.')
      : sbd === n ? (n === 1 ? 'It has a soundboard recording.' : 'All of them have soundboard recordings.')
      : `${sbd} of them ${sbd === 1 ? 'has a soundboard recording' : 'have soundboard recordings'}.`;
    el.sum.textContent = `${n} show${n === 1 ? '' : 's'} on this date, ${span}. ${boards}`;

    let list = all.filter(s => !prefs.sbd || s.has_soundboard_source)
      .sort((a, b) => (a.display_date < b.display_date ? -1 : a.display_date > b.display_date ? 1 : 0));
    if (prefs.newest) list = list.reverse();
    el.list.innerHTML = list.length ? list.map(stub).join('')
      : '<li class="dh-empty"><p>None of these shows has a soundboard recording. Turn off Soundboards only to see all of them.</p></li>';
  }

  function stub(s) {
    const p = parts(s.display_date);
    const full = isFull(p);
    const weekday = full ? WEEKDAYS[new Date(Date.UTC(+p.y, +p.m - 1, +p.d)).getUTCDay()] : '';
    const dateLine = full ? `${weekday}, ${MONTHS[+p.m - 1]} ${+p.d}, ${p.y}` : esc(s.display_date);
    const ago = full ? yearsAgo(+p.y, +p.m, +p.d) : null;
    const agoText = ago === null ? '' : ago < 1 ? 'This year' : `${ago} year${ago === 1 ? '' : 's'} ago${same(cur, today) ? ' today' : ''}`;
    const v = s.venue || {};
    const chips = [];
    if (s.has_soundboard_source) chips.push('<li class="chip-sbd">Soundboard</li>');
    if (s.source_count) chips.push(`<li>${s.source_count} tape${s.source_count === 1 ? '' : 's'}</li>`);
    const len = showLength(s.avg_duration);
    if (len) chips.push(`<li>${len}</li>`);
    // Relisten files shows without a tour under a placeholder tour, which says nothing worth a chip.
    if (s.tour && s.tour.name && !/^not part of a tour$/i.test(s.tour.name.trim())) chips.push(`<li>${esc(s.tour.name)}</li>`);
    return `<li class="stub">
      <div class="stub-year"><p class="stub-y">${esc(p.y)}</p>${agoText ? `<p class="stub-ago">${agoText}</p>` : ''}</div>
      <div class="stub-body">
        <p class="stub-date">${dateLine}</p>
        <h2 class="stub-venue">${esc(v.name || 'Venue not recorded')}</h2>
        ${v.location ? `<p class="stub-loc">${esc(v.location)}</p>` : ''}
        ${chips.length ? `<ul class="stub-chips">${chips.join('')}</ul>` : ''}
        <div class="stub-actions">
          <a class="btn btn-primary" href="${esc(showUrl(p))}" target="_blank" rel="noopener">Listen on Relisten</a>
          <button class="btn" type="button" aria-expanded="false" data-show="${esc(s.display_date)}">Setlist</button>
        </div>
        <div class="setlist" hidden></div>
      </div>
    </li>`;
  }

  function skeleton() {
    const one = '<li class="stub stub-skel" aria-hidden="true"><div class="stub-year"><span class="sk sk-y"></span></div><div class="stub-body"><span class="sk sk-s"></span><span class="sk sk-l"></span><span class="sk sk-m"></span></div></li>';
    return one + one + one;
  }

  function failed() {
    el.sum.textContent = 'Relisten did not answer just now.';
    el.list.innerHTML = `<li class="dh-empty"><p>The show list could not be loaded. Check your connection and <button class="linkish" type="button" data-retry>try again</button>, or open this date on <a href="${esc(relistenDayUrl())}">relisten.net</a>.</p></li>`;
  }

  // Pick the tape whose setlist to show: the best-rated tape that has tracks, soundboards breaking ties.
  function pickSource(sources) {
    const usable = (sources || []).filter(src => src && Array.isArray(src.sets) && src.sets.some(st => st && Array.isArray(st.tracks) && st.tracks.length));
    usable.sort((a, b) => (b.avg_rating_weighted || 0) - (a.avg_rating_weighted || 0)
      || (b.is_soundboard ? 1 : 0) - (a.is_soundboard ? 1 : 0)
      || (b.num_reviews || 0) - (a.num_reviews || 0));
    return usable[0] || null;
  }

  function setlistHtml(src) {
    const sets = src.sets.slice().sort((a, b) => (a.index || 0) - (b.index || 0));
    const body = sets.map((st, k) => {
      const name = st.name || (st.is_encore ? 'Encore' : `Set ${k + 1}`);
      const tracks = (st.tracks || []).slice().sort((a, b) => (a.track_position || 0) - (b.track_position || 0));
      return `<section class="set"><h3>${esc(name)}</h3><ol>${tracks.map(t => `<li><span class="t">${trackTime(t.duration)}</span>${esc(t.title)}</li>`).join('')}</ol></section>`;
    }).join('');
    const archive = (src.links || []).find(l => l && /^https?:\/\/(www\.)?archive\.org\//i.test(l.url || ''));
    const kind = src.is_soundboard ? 'a soundboard tape' : 'an audience tape';
    return `<div class="sets">${body}</div><p class="set-note">Setlist taken from ${kind}.${archive ? ` <a href="${esc(archive.url)}" target="_blank" rel="noopener">Open it on the Internet Archive</a>.` : ''}</p>`;
  }

  async function toggleSetlist(btn) {
    const panel = btn.closest('.stub-body').querySelector('.setlist');
    const open = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!open));
    btn.textContent = open ? 'Setlist' : 'Hide setlist';
    panel.hidden = open;
    if (open || panel.dataset.state === 'done' || panel.dataset.state === 'loading') return;
    const date = btn.dataset.show, p = parts(date);
    panel.dataset.state = 'loading';
    panel.innerHTML = '<p class="set-note">Loading the setlist.</p>';
    try {
      const key = `dh:show:v1:${date}`;
      let full = session.get(key);
      if (!full) {
        const r = await fetch(`${API}/years/${encodeURIComponent(p.y)}/${encodeURIComponent(date)}`);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        full = await r.json();
        session.set(key, { sources: (full.sources || []).map(src => ({
          is_soundboard: src.is_soundboard, avg_rating_weighted: src.avg_rating_weighted, num_reviews: src.num_reviews,
          links: (src.links || []).map(l => ({ url: l.url })),
          sets: (src.sets || []).map(st => ({ name: st.name, index: st.index, is_encore: st.is_encore,
            tracks: (st.tracks || []).map(t => ({ title: t.title, duration: t.duration, track_position: t.track_position })) })),
        })) });
      }
      const src = pickSource(full.sources);
      panel.innerHTML = src ? setlistHtml(src)
        : `<p class="set-note">No setlist on file for this show. <a href="${esc(showUrl(p))}" target="_blank" rel="noopener">Relisten</a> may still have the tapes.</p>`;
      panel.dataset.state = 'done';
    } catch (e) {
      panel.dataset.state = '';
      panel.innerHTML = `<p class="set-note">The setlist could not be loaded. <a href="${esc(showUrl(p))}" target="_blank" rel="noopener">Open the show on Relisten</a> instead.</p>`;
    }
  }

  el.prev.addEventListener('click', () => go(shift(cur, -1)));
  el.next.addEventListener('click', () => go(shift(cur, 1)));
  el.today.addEventListener('click', () => go({ m: today.m, d: today.d }));
  el.month.addEventListener('change', () => { const m = +el.month.value; go({ m, d: Math.min(cur.d, DAYS_IN[m - 1]) }); });
  el.day.addEventListener('change', () => go({ m: cur.m, d: +el.day.value }));
  el.sbd.addEventListener('change', () => { prefs.sbd = el.sbd.checked; savePrefs(); render(); });
  el.newest.addEventListener('change', () => { prefs.newest = el.newest.checked; savePrefs(); render(); });
  el.list.addEventListener('click', e => {
    const btn = e.target.closest('button[data-show]');
    if (btn) { toggleSetlist(btn); return; }
    if (e.target.closest('[data-retry]')) load();
  });
  window.addEventListener('hashchange', () => { const h = fromHash() || { m: today.m, d: today.d }; if (!same(h, cur)) { cur = h; load(); } });
  document.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, select, textarea, button, a')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(shift(cur, -1)); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(shift(cur, 1)); }
  });

  load();
})();
