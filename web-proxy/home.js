// מסך הבית: השירים האחרונים, הפלייליסטים, וכפתורים גדולים. מוצג במקום המסך הריק של האתר.
// השירים האחרונים נשמרים במכשיר הזה בלבד (recentSongs), ולא מסתנכרנים ולא נשלחים.
(function () {
  if (!window.ytParts) return;
  var make = window.ytParts.make, MAX = 8, COLORS = ['#ffc629', '#4fd8d0', '#ff7ac0', '#57b8ff', '#ff9f43', '#3ddc84', '#a78bfa', '#ff7d7d'];
  var CSS =
    '.hm{max-width:1100px;margin:0 auto;padding:4px 0 24px;direction:rtl}.hm h2{margin:20px 0 10px;font-size:18px;font-weight:700}.hm>h2:first-child{margin-top:0}' +
    '.hm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}.hm-big{grid-template-columns:repeat(4,1fr)}' +
    '.hm button{min-width:0;border:2px solid var(--c);border-radius:16px;background:var(--surface);color:var(--text);font:400 14px system-ui,sans-serif;cursor:pointer}' +
    '.hm-card{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:64px;padding:8px 16px;text-align:start}' +
    '.hm-card span{min-width:0;color:var(--muted)}.hm-card b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text);font-size:17px}' +
    '.hm-card i{flex:none;font-style:normal;color:var(--muted)}' +
    '.hm-big button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:78px;padding:8px;background:var(--c);color:#141414;font-size:16px;font-weight:700}' +
    '.hm-big svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    '.hm-old{display:none!important}' +
    'html.tv-keys .hm button:focus{outline:4px solid var(--text)!important;outline-offset:2px!important}' +
    '@media(max-width:560px){.hm-big{grid-template-columns:repeat(2,1fr)}.hm-recent,.hm-lists{grid-template-columns:1fr}}' +
    // בטלוויזיה הכול נכנס במסך אחד
    '@media(max-height:600px){.hm h2{margin:12px 0 7px;font-size:16px}.hm-card{min-height:52px;padding-block:4px}.hm-big button{min-height:64px}.hm-grid{gap:10px}}';
  var ICONS = {
    stage: 'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM8 20h8M12 16v4',
    jam: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM2.500 19c.5-4 3-5.500 5.500-5.500s5 1.500 5.500 5.500M16 14c3 0 5 1.500 5.500 4.500',
    tools: 'M8 3h8l3 18H5zM12 15l5-9M6 15h12',
    track: 'M9 18V5l11-2v13M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM20 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z',
  };
  function read(key) { try { var l = JSON.parse(localStorage.getItem(key)); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function q(s) { return document.querySelector(s); }

  // ---------- לזכור מה ניגנו ----------
  var opened = null, keepSong = window.__keepSong;
  // song-settings.js מקבל מהאתר את הכתובת של כל שיר שנפתח. מקשיבים לאותה קריאה.
  window.__keepSong = function (url) {
    opened = url;
    setTimeout(remember, 0);
    return keepSong && keepSong.apply(this, arguments);
  };
  function remember() {
    var t = q('.song-page .song-titles');
    if (!opened || !t || !t.children[0]) return;
    var title = t.children[0].textContent.trim(), second = t.children[1];
    if (!title) return;
    var song = { url: opened, title: title, artist: second && !second.classList.contains('nt-song') ? second.textContent.trim() : '' };
    var old = read('recentSongs');
    if (old[0] && old[0].url === song.url) return;
    try { localStorage.setItem('recentSongs', JSON.stringify([song].concat(old.filter(function (s) { return s && s.url !== song.url; })).slice(0, MAX))); } catch (e) { /* אין זיכרון במכשיר */ }
  }

  // ---------- המסך ----------
  var drawn = '';
  function button(cls, color, onClick) {
    var b = make('button', cls);
    b.style.setProperty('--c', color);
    b.addEventListener('click', onClick);
    return b;
  }
  function card(title, small, side, color, onClick) {
    var b = button('hm-card', color, onClick), t = make('span'), name = make('b', '', title);
    name.dir = 'auto';
    name.style.textAlign = 'right';
    t.append(name, small || '');
    b.append(t);
    if (side) b.append(make('i', '', side));
    return b;
  }
  function big(name, icon, color, onClick) {
    var b = button('', color, onClick), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', ICONS[icon]);
    svg.append(p);
    b.append(svg, make('span', '', name));
    return b;
  }
  function count(n) { return n === 1 ? 'שיר אחד' : n + ' שירים'; }
  function openSong(s) { if (window.__openSong) window.__openSong(s.url); }
  function press(sel) { var b = q(sel); if (b) b.click(); }
  function openJam() {
    press('.menu-btn');
    setTimeout(function () {
      var top = q('.mn-top-jam'), sub = q('.mn-sub.mn-jam');
      if (top && sub && !sub.offsetHeight) top.click();
      var first = sub && sub.querySelector('button');
      if (first) { first.scrollIntoView({ block: 'nearest' }); first.focus({ preventScroll: true }); }
    }, 350);
  }

  // מאיפה מופיעים: פלייליסט שלם, או השיר האחרון
  var pick;
  function chooseStage() {
    var lists = read('playlists').filter(function (p) { return p.songs && p.songs.length; }), last = read('recentSongs')[0];
    if (!pick) { pick = make('div', 'bt'); pick.dir = 'rtl'; document.body.append(pick); }
    var done = function () { pick.hidden = true; window.ytParts.setBehind(false); var b = q('.hm-big button'); if (b) b.focus({ preventScroll: true }); };
    pick.textContent = '';
    var body = make('div', 'hm'), grid = make('div', 'hm-grid');
    pick.append(window.ytParts.head('🎤 עם מה מופיעים?', 'סגור', done), body);
    lists.forEach(function (p, i) {
      grid.append(card(p.name, count(p.songs.length), '', COLORS[i % COLORS.length], function () {
        done();
        window.__stage.whenReady();
        window.__openPlaylist(p.id);
        var tries = 0, wait = setInterval(function () {
          var view = q('.pl-view'), first = view && view.dataset.id === p.id && view.querySelector('.pl-songs .pl-song');
          if (first) first.click();
          if (first || ++tries > 30) clearInterval(wait);
        }, 100);
      }));
    });
    if (last) grid.append(card(last.title, 'השיר האחרון שניגנת', '', '#ffc629', function () { done(); window.__stage.whenReady(); openSong(last); }));
    body.append(grid.children.length ? grid : make('p', 'bt-msg', 'כדי להתחיל, חפש שיר ולחץ בו על "מצב הופעה", או צור פלייליסט.'));
    pick.hidden = false;
    window.ytParts.setBehind(true);
    var f = pick.querySelector('.hm button') || pick.querySelector('button');
    f.focus({ preventScroll: true });
  }

  function paint() {
    var old = q('#root .hm'), title = null;
    if (!q('.song-page,.pl-view,.results-wrap')) {
      title = Array.prototype.filter.call(document.querySelectorAll('#root h1,#root h2'), function (h) {
        return h.textContent.trim() === 'אקורדים' && !h.closest('.topbar,.menu-layer,.hm');
      })[0];
    }
    if (!title) { if (old) old.remove(); drawn = ''; return; }
    var recent = read('recentSongs'), lists = read('playlists'), now = localStorage.getItem('recentSongs') + '|' + localStorage.getItem('playlists');
    if (old && old.parentNode === title.parentNode && drawn === now) return;
    var at = old && old.contains(document.activeElement) ? Array.prototype.indexOf.call(old.querySelectorAll('button'), document.activeElement) : -1;
    if (old) old.remove();
    drawn = now;
    title.classList.add('hm-old');
    var home = make('div', 'hm'), grid = make('div', 'hm-grid hm-big'), tv = window.innerHeight <= 600;
    if (window.__stage) grid.append(big('מצב הופעה', 'stage', '#ffc629', chooseStage));
    if (q('.mn-top-jam')) grid.append(big("ג'אם", 'jam', '#a78bfa', openJam));
    if (q('.tl-menu')) grid.append(big('כלים לנגן', 'tools', '#4fd8d0', function () { press('.tl-menu'); }));
    if (q('.bt-open')) grid.append(big('ליווי לנגינה', 'track', '#ff7ac0', function () { press('.bt-open'); }));
    home.append(grid);
    if (recent.length) {
      var g = make('div', 'hm-grid hm-recent');
      recent.slice(0, tv ? 4 : 8).forEach(function (s, i) { g.append(card(s.title, s.artist, '', COLORS[i % COLORS.length], function () { openSong(s); })); });
      home.append(make('h2', '', 'ממשיכים לנגן'), g);
    }
    if (lists.length) {
      var l = make('div', 'hm-grid hm-lists');
      lists.slice(0, 8).forEach(function (p, i) { l.append(card(p.name, '', count((p.songs || []).length), COLORS[(i + 4) % COLORS.length], function () { window.__openPlaylist(p.id); })); });
      home.append(make('h2', '', 'הפלייליסטים שלי'), l);
    }
    title.parentNode.append(home);
    if (at >= 0) { var b = home.querySelectorAll('button')[at]; if (b) b.focus({ preventScroll: true }); }
  }
  var timer = 0;
  function soon() { if (!timer) timer = setTimeout(function () { timer = 0; paint(); }, 60); }
  document.head.appendChild(make('style', '', CSS));
  new MutationObserver(function () { soon(); if (opened && q('.song-page')) remember(); }).observe(document.documentElement, { childList: true, subtree: true });
  soon();
})();
