// קריאת שמות השירים מפלייליסט של Spotify, בשביל "ייבוא רשימת שירים" (import-list.js).
// כל משתמש מתחבר לחשבון Spotify שלו, והאישור נשמר רק במכשיר שלו. רק בחיבור מרחוק של טלוויזיה הוא עובר בשרת שלנו, מוצפן.
// ההתחברות היא בשיטת PKCE, שלא צריכה מפתח סודי. ה-Client ID אינו סודי, ולכן הוא כתוב כאן.
// Spotify מתירה את זה לבעל האפליקציה (עם Premium) ולעוד 5 משתמשים שהוא מוסיף בלוח המפתחים.
(function () {
  // כרגע ההתחברות מוסתרת: מדביקים קישור לשיר בחיפוש (spotify-song.js), בלי חשבון.
  // להחזרה: CLIENT_ID = 'ccd7df431e05478a8bd46bb8e4eee168'
  var CLIENT_ID = '';
  var BACK = location.origin + '/spotify'; // חייב להיות זהה ל-Redirect URI שרשום ב-Spotify
  var LOGIN = 'https://accounts.spotify.com/', API = 'https://api.spotify.com/v1/';

  function read(box, key) { try { return JSON.parse(box.getItem(key)); } catch (e) { return null; } }
  function fail(kind) { var e = new Error(kind); e.kind = kind; return e; }

  // מזהה הפלייליסט מתוך קישור, או null
  function playlistId(text) {
    var m = String(text).match(/(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:user\/[^/\s]+\/)?playlist\/|spotify:(?:user:[^:\s]+:)?playlist:)([A-Za-z0-9]{16,40})/);
    return m && m[1];
  }

  // ---------- התחברות ----------
  function bytes64(s) {
    return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0); });
  }
  function code64(bytes) {
    return btoa(String.fromCharCode.apply(null, new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function random(n) { return code64(crypto.getRandomValues(new Uint8Array(n))); }
  // עובר לדף הכניסה של Spotify. next נשמר, כדי להמשיך מאותו מקום בחזרה.
  // device = המפתח הציבורי של טלוויזיה שממתינה, כשמאשרים בשבילה מהטלפון.
  function signIn(next, device) {
    var verifier = random(48), state = random(12);
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)).then(function (hash) {
      sessionStorage.setItem('spotifyLogin', JSON.stringify({ verifier: verifier, state: state, device: device }));
      if (next) sessionStorage.setItem('spotifyImport', JSON.stringify(next));
      location.href = LOGIN + 'authorize?' + new URLSearchParams({
        client_id: CLIENT_ID, response_type: 'code', redirect_uri: BACK, state: state,
        scope: 'playlist-read-private playlist-read-collaborative', code_challenge_method: 'S256', code_challenge: code64(hash),
      });
    });
  }
  function keep(t) { localStorage.setItem('spotify', JSON.stringify(t)); }
  // away: האישור מיועד לטלוויזיה, ולכן לא נשמר כאן
  function token(fields, away) {
    fields.client_id = CLIENT_ID;
    return fetch(LOGIN + 'api/token', { method: 'POST', body: new URLSearchParams(fields) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (t) {
        if (r.ok && t.access_token) {
          var old = away ? {} : read(localStorage, 'spotify') || {};
          var now = { access: t.access_token, refresh: t.refresh_token || old.refresh, until: Date.now() + (t.expires_in - 60) * 1000 };
          if (!away) keep(now);
          return now;
        }
        if (t.error === 'invalid_grant') { if (!away) signOut(); throw fail('login'); }
        throw fail('busy');
      });
    }, function () { throw fail('busy'); });
  }
  // בדף ‎/spotify: מחליף את הקוד ש-Spotify החזירה באישור קריאה. מחזיר true אם האישור נשלח לטלוויזיה.
  function finish() {
    var q = new URLSearchParams(location.search), login = read(sessionStorage, 'spotifyLogin');
    sessionStorage.removeItem('spotifyLogin');
    history.replaceState(null, '', '/spotify'); // הקוד לא נשאר בשורת הכתובת
    if (q.get('error')) return Promise.reject(fail('refused'));
    if (!login || !q.get('code') || q.get('state') !== login.state) return Promise.reject(fail('login'));
    return token({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: BACK, code_verifier: login.verifier }, !!login.device)
      .then(function (t) { return login.device ? send(login.device, t) : false; });
  }

  // ---------- חיבור מרחוק ----------
  // הטלוויזיה יוצרת זוג מפתחות ומציגה את הציבורי בברקוד. הטלפון מצפין איתו, ורק הטלוויזיה יכולה לפתוח.
  var CURVE = { name: 'ECDH', namedCurve: 'P-256' };
  function hex(text) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (h) {
      return Array.from(new Uint8Array(h), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    });
  }
  // 4 ספרות שמופיעות בשני המכשירים, כדי לוודא שמאשרים את המסך הנכון
  function check(device) { return hex('check' + device).then(function (h) { return String(parseInt(h.slice(0, 8), 16) % 10000).padStart(4, '0'); }); }
  function shared(mine, theirs) {
    return crypto.subtle.importKey('raw', bytes64(theirs), CURVE, false, []).then(function (pub) {
      return crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, mine, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function pair() {
    return crypto.subtle.generateKey(CURVE, false, ['deriveKey']).then(function (k) {
      return crypto.subtle.exportKey('raw', k.publicKey).then(function (raw) { return { mine: k.privateKey, pub: code64(raw) }; });
    });
  }
  function send(device, t) {
    return Promise.all([pair(), hex(device)]).then(function (r) {
      return shared(r[0].mine, device).then(function (key) {
        // מפתח חדש בכל פעם ומשמש להודעה אחת, ולכן מותר iv קבוע
        return crypto.subtle.encrypt({ name: 'AES-GCM', iv: new Uint8Array(12) }, key, new TextEncoder().encode(JSON.stringify(t)));
      }).then(function (data) {
        return fetch('/api/spotify', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Chords': '1' },
          body: JSON.stringify({ id: r[1], data: r[0].pub + code64(data) }),
        });
      });
    }).then(function (r) { if (!r.ok) throw fail('busy'); return true; });
  }
  // בטלוויזיה: מחזיר {link, qr, check, wait}. ‏wait מסתיים כשהאישור הגיע ונשמר, או נכשל עם 'late'.
  function remote() {
    return pair().then(function (k) {
      return Promise.all([fetch('/api/spotify?key=' + k.pub), check(k.pub), hex(k.pub)]).then(function (r) {
        if (!r[0].ok) throw fail('busy');
        return r[0].json().then(function (d) {
          var end = Date.now() + d.seconds * 1000;
          function wait(alive) {
            if (!alive()) return new Promise(function () {}); // המשתמש עבר למסך אחר
            if (Date.now() > end) return Promise.reject(fail('late'));
            return fetch('/api/spotify?id=' + r[2], { cache: 'no-store' }).then(function (a) { return a.status === 200 ? a.json() : null; }, function () { return null; }).then(function (a) {
              if (!a) return new Promise(function (go) { setTimeout(go, 3000); }).then(function () { return wait(alive); });
              return shared(k.mine, a.data.slice(0, 87)).then(function (key) {
                return crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(12) }, key, bytes64(a.data.slice(87)));
              }).then(function (plain) { keep(JSON.parse(new TextDecoder().decode(plain))); }, function () { throw fail('late'); });
            });
          }
          return { link: d.link, qr: d.qr, check: r[1], wait: wait };
        });
      });
    });
  }
  function signedIn() { return !!read(localStorage, 'spotify'); }
  function signOut() { localStorage.removeItem('spotify'); }
  function access(fresh) {
    var t = read(localStorage, 'spotify');
    if (!t) return Promise.reject(fail('login'));
    if (!fresh && Date.now() < t.until) return Promise.resolve(t.access);
    if (!t.refresh) { signOut(); return Promise.reject(fail('login')); }
    return token({ grant_type: 'refresh_token', refresh_token: t.refresh }).then(function (n) { return n.access; });
  }

  // ---------- קריאת הפלייליסט ----------
  function get(path, again) {
    return access(again).then(function (t) {
      return fetch(API + path, { headers: { Authorization: 'Bearer ' + t } }).catch(function () { throw fail('busy'); });
    }).then(function (r) {
      if (r.ok) return r.json();
      if (r.status === 401 && !again) return get(path, true);
      if (r.status === 401) { signOut(); throw fail('login'); }
      throw fail(r.status === 403 ? 'denied' : r.status === 404 ? 'missing' : 'busy');
    });
  }
  // הפלייליסטים של המשתמש: [{id, name, count}]
  function lists() {
    var all = [];
    function next(from) {
      return get('me/playlists?limit=50&offset=' + from).then(function (r) {
        (r.items || []).forEach(function (p) {
          var n = p && (p.items || p.tracks);
          if (p && p.id) all.push({ id: p.id, name: p.name || 'בלי שם', count: n && n.total });
        });
        return r.next && from < 450 ? next(from + 50) : all;
      });
    }
    return next(0);
  }
  // מחזיר {name, songs, total}: עד 100 השירים הראשונים
  function load(id) {
    return Promise.all([get('playlists/' + id + '?fields=name'), get('playlists/' + id + '/items?limit=100')]).then(function (r) {
      var songs = (r[1].items || []).map(function (x) { return x.item || x.track; })
        .filter(function (s) { return s && s.name && s.type !== 'episode'; }) // בלי פודקאסטים ובלי שירים שהוסרו
        .map(function (s) { return { a: s.name, b: s.artists && s.artists[0] && s.artists[0].name || '', sure: true }; });
      return { name: r[0].name || '', songs: songs, total: r[1].total || songs.length };
    });
  }
  // מה שחיכה לפני ההתחברות. נקרא פעם אחת.
  function pending() {
    var p = read(sessionStorage, 'spotifyImport');
    sessionStorage.removeItem('spotifyImport');
    return p;
  }

  window.spotifyList = { ready: !!CLIENT_ID, playlistId: playlistId, signIn: signIn, finish: finish, signedIn: signedIn, signOut: signOut, lists: lists, load: load, remote: remote, check: check, pending: pending };
})();
