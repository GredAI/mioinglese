/* Il mio inglese — logica app (vanilla JS, nessun framework) */
(function () {
  'use strict';
  var D = window.DATA;
  // migrazione dati dopo la riorganizzazione (v110): sposta evidenziazioni e note sulle card nuove, azzera le selezioni dell'Ascolto (cambiano gli indici)
  (function () {
    try {
      var dv = localStorage.getItem('dataVer');
      if (dv === '138') { localStorage.setItem('dataVer', '143'); return; }
      if (dv === '139') { localStorage.setItem('dataVer', '143'); return; }
      if (dv === '140') { localStorage.setItem('dataVer', '143'); return; }
      if (dv === '141') { localStorage.setItem('dataVer', '143'); return; }
      if (dv === '142') { localStorage.setItem('dataVer', '143'); return; }
      if (dv === '143') return;
      if (dv === '137') { localStorage.setItem('dataVer', '143'); return; }
      if (dv === '136') { localStorage.setItem('dataVer', '143'); return; }
      var MM = (D.home && D.home.migrate) || {};
      function remapKey(map, k) {
        var q = k.lastIndexOf('||'); if (q < 0) return k;
        var t = k.slice(0, q), ix = +k.slice(q + 2), e = map[t]; if (!e) return k;
        if (e.x && e.x[ix]) return e.x[ix];
        var jx = e.r ? e.r[ix] : null; return (jx === null || jx === undefined) ? k : e.t + '||' + jx;
      }
      function remapHi(map) { var h = JSON.parse(localStorage.getItem('schemaHi') || '[]'), n = {}; h.forEach(function (k) { n[remapKey(map, k)] = 1; }); localStorage.setItem('schemaHi', JSON.stringify(Object.keys(n))); }
      function renNotes() {
        var R = MM.ren || {}, nt = JSON.parse(localStorage.getItem('notes') || '{}'), out = {};
        Object.keys(nt).forEach(function (k) { var to = k.indexOf('s:') === 0 && R[k.slice(2)] ? 's:' + R[k.slice(2)] : k; out[to] = out[to] ? out[to] + '\n' + nt[k] : nt[k]; });
        localStorage.setItem('notes', JSON.stringify(out));
      }
      if (dv === '135' || dv === '134' || dv === '133' || dv === '132' || dv === '131' || dv === '130' || dv === '129' || dv === '128' || dv === '127' || dv === '125' || dv === '124' || dv === '119' || dv === '118' || dv === '117' || dv === '116' || dv === '114' || dv === '110') {
        remapHi(((dv === '135' || dv === '134') ? MM.hi15 : dv === '133' ? MM.hi14 : dv === '132' ? MM.hi13 : (dv === '131' || dv === '130') ? MM.hi12 : (dv === '129' || dv === '128') ? MM.hi11 : dv === '127' ? MM.hi10 : dv === '125' ? MM.hi9 : dv === '124' ? MM.hi8 : dv === '119' ? MM.hi7 : dv === '118' ? MM.hi6 : dv === '117' ? MM.hi5 : dv === '116' ? MM.hi4 : dv === '114' ? MM.hi3 : MM.hi2) || {}); renNotes();
        localStorage.removeItem('listenSel'); localStorage.removeItem('listenExcl'); localStorage.setItem('dataVer', '143'); return;
      }
      var M = (D.home && D.home.migrate) || { hi: {}, notes: {} };
      var hi = JSON.parse(localStorage.getItem('schemaHi') || '[]'); var nh = {};
      hi.forEach(function (k) { nh[M.hi[k] || k] = 1; }); localStorage.setItem('schemaHi', JSON.stringify(Object.keys(nh)));
      var nt = JSON.parse(localStorage.getItem('notes') || '{}'), out = {};
      Object.keys(nt).forEach(function (k) { var to = M.notes[k] || k; out[to] = out[to] ? out[to] + '\n' + nt[k] : nt[k]; });
      localStorage.setItem('notes', JSON.stringify(out));
      localStorage.removeItem('listenSel'); localStorage.removeItem('listenExcl');
      remapHi(MM.hi2 || {}); renNotes();
      localStorage.setItem('dataVer', '143');
    } catch (e) {}
  })();


  /* ---------- storage ---------- */
  function load(k, def) { try { return JSON.parse(localStorage.getItem(k)) || def; } catch (e) { return def; } }
  function save(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  var fav = new Set(load('fav', []));
  var review = new Set(load('review', []));
  var recent = load('recent', []); if (recent.length > 3) { recent = recent.slice(0, 3); save('recent', recent); }
  var ruleTag = load('ruleTag', {}); // { '12': 'use', '47': 'learn', ... } — marcatori sulle regole
  function saveFav() { save('fav', Array.from(fav)); }
  function saveReview() { save('review', Array.from(review)); }
  function saveRecent() { save('recent', recent); }
  function saveRuleTag() { save('ruleTag', ruleTag); }
  // marcatori disponibili per le regole (indipendenti dai Preferiti ❤️)
  var RULE_TAGS = {
    use: { label: 'In uso / ripasso', icon: '📌', color: '#0a84ff' },
    want: { label: 'Da usare', icon: '🎯', color: '#ff9500' },
    learn: { label: 'Da capire', icon: '❓', color: '#ff3b30' }
  };
  var RULE_TAG_ORDER = ['use', 'want', 'learn'];

  /* ---------- helpers ---------- */
  function esc(s) { return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function posm(s) { return s.replace(/\[\[(.+?)\]\]/g, '<mark class="pos">$1</mark>'); }
  /* ricerca: parola intera (termini fino a 3 lettere) o inizio parola (4+), con possibilità di allargare */
  var searchInside = false, smMiss = 0, smCache = {}, lastTerm = '', snipTerm = '';
  // frammento di testo attorno alla parola cercata (per i risultati chiusi)
  function snippet(hay, t) {
    hay = String(hay).replace(/\*\*|\[\[|\]\]|§|\u0001|\u0002/g, '').replace(/\s+/g, ' '); var k = (t || '').trim().toLowerCase(); if (!k) return '';
    var low = hay.toLowerCase(), idx = -1, m;
    if (!searchInside && (m = smRe(k).exec(low))) idx = m.index + m[1].length; else idx = low.indexOf(k);
    if (idx < 0) idx = low.indexOf(k); if (idx < 0) return '';
    var a = Math.max(0, idx - 30), b = Math.min(hay.length, idx + k.length + 55);
    if (a > 0) { var sp = hay.indexOf(' ', a); if (sp > 0 && sp < idx) a = sp + 1; }
    return (a > 0 ? '… ' : '') + hay.slice(a, b) + (b < hay.length ? ' …' : '');
  }
  function smRe(t) {
    var k = t.trim(); if (smCache[k]) return smCache[k];
    var e = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), L = 'a-zà-ÿ0-9';
    return (smCache[k] = new RegExp('(^|[^' + L + '])' + e + (k.length <= 3 ? '(?![' + L + '])' : ''), 'i'));
  }
  /* ---------- ricerca tollerante: senza accenti, parole in qualunque ordine, radici e sinonimi IT-EN ---------- */
  function fold(x) { return String(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  var STOPW = ' di il lo la le gli un una uno per con the an to of and or in on at is it you me my da che non si mi ti del dei al ai ho ha sono come chiedere chiedi dire dimmi fare ';
  var SYN = [['scus', 'dispiac', 'sorry', 'apolog', 'excus', 'forgiv'], ['ritard', 'late', 'delay', 'lately'], ['ringrazi', 'grazie', 'thank', 'apprec', 'gratef'], ['annoi', 'noia', 'bore', 'boring'], ['aiut', 'help', 'assist'], ['ripet', 'repeat', 'say that again'], ['capi', 'understand', 'catch', 'follow'], ['lent', 'slow'], ['parl', 'speak', 'talk'], ['salut', 'hello', 'hey', 'greet', 'nice to meet'], ['arrived', 'bye', 'goodbye', 'talk soon', 'see you', 'chius'], ['rimand', 'postpone', 'resched', 'another day'], ['disd', 'cancel'], ['occupat', 'busy'], ['stanc', 'tired', 'exhaust'], ['malat', 'sick', 'unwell'], ['complimen', 'compliment', 'congrat'], ['viagg', 'trip', 'travel', 'journey'], ['vacanz', 'holiday', 'vacation'], ['mangi', 'cibo', 'food', 'eat'], ['cena', 'dinner', 'supper'], ['pranz', 'lunch'], ['colazion', 'breakfast'], ['lavor', 'work', 'job'], ['famigl', 'family'], ['fratell', 'brother', 'sister', 'sorell', 'sibling'], ['meteo', 'weather', 'rain', 'sunny'], ['film', 'movie'], ['serie', 'series', 'netflix'], ['libr', 'book'], ['music', 'song', 'canzon'], ['chiamat', 'call', 'phone'], ['messagg', 'message', 'text'], ['vocal', 'voice'], ['fuso', 'time zone', 'time difference'], ['connession', 'connect', 'signal'], ['consigl', 'advice', 'suggest', 'recommend', 'tip'], ['propost', 'suggest', 'propos'], ['compleann', 'birthday'], ['dispon', 'avail', 'free'], ['settiman', 'week'], ['stupend', 'amazing', 'great', 'fantast', 'wonderful', 'lovely'], ['emozion', 'excit', 'thrill'], ['fortunat', 'lucky'], ['sorpres', 'surpris'], ['consol', 'sympath', 'feel better', 'hear that'], ['imbarazz', 'embarrass', 'awkward'], ['nervos', 'nervous', 'anxious'], ['felic', 'happy', 'glad', 'pleased'], ['trist', 'sad'], ['arrabb', 'angry', 'upset', 'mad'], ['preoccup', 'worr'], ['tradu', 'translat'], ['signific', 'mean'], ['pronunc', 'pronounc'], ['sbagli', 'mistake', 'wrong', 'error'], ['corregg', 'correct'], ['impar', 'learn', 'study'], ['insegn', 'teach'], ['amic', 'friend'], ['reagi', 'react', 'reaction'], ['domand', 'question', 'ask'], ['guadagn', 'stall', 'let me think', 'good question'], ['paur', 'scared', 'afraid', 'fear', 'frighten'], ['tard', 'late', 'later'], ['impegn', 'busy', 'commit'], ['dimentic', 'forget', 'forgot'], ['preferi', 'prefer', 'favourite', 'favorite'], ['compr', 'buy', 'bought', 'shop'], ['bell', 'beautiful', 'pretty', 'gorgeous'], ['difficil', 'hard', 'difficult', 'tough'], ['facil', 'easy'], ['divert', 'fun', 'enjoy'], ['strano', 'weird', 'strange'], ['capitat', 'happen'], ['spieg', 'explain']];
  var qpCache = {};
  function rootOf(w) { return w.length >= 7 ? w.slice(0, -3) : w.length >= 5 ? w.slice(0, -1) : w; }
  function qParse(t) {
    var k = fold(t); if (qpCache[k]) return qpCache[k];
    var ws = k.split(' ').filter(Boolean), keep = ws.filter(function (w) { return STOPW.indexOf(' ' + w + ' ') < 0; }); if (!keep.length) keep = ws;
    var out = keep.map(function (w) {
      var r = rootOf(w), alts = [r];
      if (w.length <= 3) return { a: [w], s: true };
      SYN.forEach(function (g) { if (g.some(function (x) { var xf = fold(x); return Math.min(xf.length, r.length) >= 4 && (r.indexOf(xf) === 0 || xf.indexOf(r) === 0); })) g.forEach(function (x) { var xf = fold(x); if (alts.indexOf(xf) < 0) alts.push(xf); }); });
      return { a: alts, s: false };
    });
    return (qpCache[k] = out);
  }
  function qTolerant(t) { var k = t.trim().toLowerCase(), q = qParse(k); return q.length > 1 || q.some(function (x) { return x.a.length > 1; }) || fold(k) !== k.replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function qScore(hf, q) {
    var n = 0;
    for (var i = 0; i < q.length; i++) {
      var ok = false, a = q[i].a;
      for (var j = 0; j < a.length && !ok; j++) { if (q[i].s) ok = hf.indexOf(' ' + a[j] + ' ') >= 0; else ok = searchInside ? hf.indexOf(a[j]) >= 0 : hf.indexOf(' ' + a[j]) >= 0; }
      if (ok) n++;
    }
    return n;
  }
  function sm(hay, t) {
    hay = String(hay).toLowerCase(); var k = t.trim();
    if (!k) return true;
    if (hay.indexOf(k) >= 0) {
      if (searchInside) return true;
      if (smRe(k).test(hay)) return true;
      if (!qTolerant(k)) { smMiss++; return false; }
    } else if (!qTolerant(k)) return false;
    var q = qParse(k); return qScore(' ' + fold(hay) + ' ', q) === q.length;
  }
  // forme sbagliate (dopo "non", "mai", "NON:", o con ✗) in rosso: sentinelle \u0001 … \u0002 trasformate in <span class="bad">
  var RXW = /((?:\b(?:[Nn]on|mai)|NON|Non dire|non dire)\s*:?\s*)(["“‘«'][^"”’»'“‘«]{1,60}["”’»'])|(✗\s*[^·✓\n]+?)(?=\s*(?:·|✓|$))|(NON:\s*[^·.)\n]{2,40})/g;
  function rx(s) { return (s || '').replace(RXW, function (m, a, b, c, d) { if (b) return a + '\u0001' + b + '\u0002'; if (c) return '\u0001' + c + '\u0002'; return '\u0001' + d + '\u0002'; }); }
  function fin(h) { return h.replace(/\u0001/g, '<span class="bad">').replace(/\u0002/g, '</span>'); }
  function eh(s) { return fin(esc(rx(s))); }
  function bold(s) { return fin(posm(esc(rx(s)).split('**').map(function (x, i) { return i % 2 ? '<strong>' + x + '</strong>' : x; }).join(''))); }
  function markedHtml(t) {
    var s = esc(t).split('//').join('').split('/').join('');
    s = s.replace(/\*\*(.+?)\*\*/g, '<b class="st">$1</b>');
    return s.split('').join('<span class="pz">//</span>').split('').join('<span class="pz">/</span>');
  }
  // parole che la voce del telefono legge male → le facciamo pronunciare con un omofono/spelling corretto
  var SAY = { hour: 'our' };
  var PH = [[/\bBologna\b/gi, 'Bo-lone-ya'], [/\bgnocchi\b/gi, 'nyocky'], [/\bbruschetta\b/gi, 'broo-sketta'], [/\bprosciutto\b/gi, 'pro-shoo-toh'], [/\bfocaccia\b/gi, 'fo-katcha'], [/\bciabatta\b/gi, 'cha-batta'], [/\bTenerife\b/gi, 'Tenneh-reef'], [/\bHIIT\b/g, 'hit'], [/\bMr\.?(?=\s)/g, 'Mister'], [/\bMrs\.?(?=\s)/g, 'Missus'], [/\bMs\.?(?=\s)/g, 'Miz'], [/\bDr\.?(?=\s)/g, 'Doctor'], [/\ba\.m\./gi, 'A M'], [/\bp\.m\./gi, 'P M'], [/\bvs\.?(?=\s)/gi, 'versus'], [/\be\.g\./gi, 'for example'], [/\bi\.e\./gi, 'that is'], [/\s*&\s*/g, ' and '], [/(\d)\s*%/g, '$1 percent'], [/(\d{1,2}):(\d{2})/g, '$1 $2']];
  function normEn(s) { PH.forEach(function (r) { s = s.replace(r[0], r[1]); }); return s; }
  var BAD_V = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Good News|Hysterical|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Ralph|Kathy|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/i;
  var GOOD_EN = /\b(Daniel|Serena|Kate|Oliver|Samantha|Ava|Allison|Tom|Stephanie|Arthur|Martha|Moira|Karen|Siri)\b/i, GOOD_IT = /\b(Luca|Alice|Federica|Paola|Emma|Silvia)\b/i;
  function bestVoice(l) {
    var vs = speechSynthesis.getVoices(); if (!vs.length) return null;
    if (l === 'en' && lopts && lopts.voice) { var pv = vs.filter(function (x) { return x.name === lopts.voice; })[0]; if (pv) return pv; }
    var re = l === 'it' ? /^it(-|_)?/i : /^en(-|_)?/i, best = null, bs = -1e9;
    vs.forEach(function (x) {
      if (!re.test(x.lang)) return;
      var s = 0, nm = x.name + ' ' + (x.voiceURI || '');
      if (BAD_V.test(x.name)) s -= 50;
      if (/premium|enhanced|migliorata|potenziata/i.test(nm)) s += 20;
      if ((l === 'it' ? GOOD_IT : GOOD_EN).test(x.name)) s += 6;
      if (l === 'en') { if (/en[-_]GB/i.test(x.lang)) s += 4; else if (/en[-_]US/i.test(x.lang)) s += 3; else if (/en[-_]AU/i.test(x.lang)) s += 2; }
      if (x.localService) s += 1;
      if (s > bs) { bs = s; best = x; }
    });
    return best;
  }
  function speak(text) {
    try {
      if (!('speechSynthesis' in window)) return;
      unlockVoice();
      speechSynthesis.cancel();
      var say = SAY[text.trim().toLowerCase()] || normEn(text);
      var u = new SpeechSynthesisUtterance(say);
      u.lang = 'en-GB'; u.rate = 0.9;
      var v = bestVoice('en');
      if (v) { u.voice = v; u.lang = v.lang; }
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  // iOS: "sblocca" la sintesi vocale la prima volta che serve (dentro il tocco sul pulsante),
  // non al primo tocco in assoluto: inizializzare l'audio subito bloccava i primi tap sulle card.
  var voiceReady = false;
  function unlockVoice() {
    if (voiceReady || !('speechSynthesis' in window)) return;
    voiceReady = true;
    try { var w = new SpeechSynthesisUtterance(' '); w.volume = 0; speechSynthesis.speak(w); } catch (e) {}
  }
  function keyOf(en) {
    var s = en.toLowerCase(), prev;
    do { prev = s; s = s.replace(/^(to be |to have |to |your |my |his |her |their |our |a |an |the )/, ''); } while (s !== prev);
    return s;
  }
  // Ordina sempre alfabeticamente (indipendentemente dall'ordine in cui sono state scritte nel file sorgente)
  function sortByKey(arr, getEn) { arr.sort(function (a, b) { var ka = keyOf(getEn(a)), kb = keyOf(getEn(b)); return ka < kb ? -1 : ka > kb ? 1 : 0; }); }
  if (D.vocab) sortByKey(D.vocab, function (x) { return x.en; });
  if (D.idiomi) sortByKey(D.idiomi, function (x) { return x.en; });
  if (D.phrasal) sortByKey(D.phrasal, function (x) { return x.pv; });
  if (D.irregolari) sortByKey(D.irregolari, function (x) { return x.en; });

  /* ---------- icons (SVG puliti) ---------- */
  var IC = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v9h14v-9"/></svg>',
    regole: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h11a2 2 0 012 2v14H7a2 2 0 01-2-2z"/><path d="M9 8h6M9 12h6"/></svg>',
    vocab: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h10M4 18h7"/></svg>',
    frasi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 01-2 2H8l-4 4V5a2 2 0 012-2h13a2 2 0 012 2z"/></svg>',
    flash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="13" rx="3"/><path d="M7 9h6"/></svg>',
    heart: function (on) { return '<svg viewBox="0 0 24 24" ' + (on ? 'fill="currentColor" stroke="none"' : 'fill="none" stroke="currentColor" stroke-width="1.8"') + '><path d="M12 21s-7-4.6-9.3-8.2C1 10 2 6.5 5.2 6 7 5.7 8.6 6.7 12 9.5 15.4 6.7 17 5.7 18.8 6 22 6.5 23 10 21.3 12.8 19 16.4 12 21 12 21z"/></svg>'; },
    speaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a4 4 0 010 7"/></svg>'
  };

  /* ---------- tab bar ---------- */
  var TABS = [
    { id: 'home', label: 'Home', ic: IC.home },
    { id: 'gramm', label: 'Grammatica', ic: IC.regole },
    { id: 'conv', label: 'Conversazione', ic: IC.frasi },
    { id: 'diario', label: 'Persone', ic: IC.vocab },
    { id: 'archivio', label: 'Archivio', ic: IC.flash }
  ];
  var TABOF = { regole: 'gramm', schemi: 'gramm', tempi: 'gramm', phrasal: 'gramm', irregolari: 'gramm', allena: 'gramm', errori: 'gramm', gramm: 'gramm', conv: 'conv', diario: 'diario', archivio: 'archivio', racconti: 'archivio', racc: 'archivio', canzoni: 'archivio', ascolto: 'archivio' };
  function renderTabs() {
    var el = document.getElementById('tabbar'), cur = TABOF[route.name] || 'home';
    el.innerHTML = TABS.map(function (t) {
      return '<button data-act="go" data-arg="' + t.id + '" class="' + (cur === t.id ? 'active' : '') + '">' + t.ic + '<span>' + t.label + '</span></button>';
    }).join('');
  }

  /* ---------- favorites / recent ---------- */
  function favBtn(id) { var on = fav.has(id); return '<button class="iconbtn fav ' + (on ? 'on' : '') + '" data-act="fav" data-arg="' + id + '" aria-label="Preferito">' + IC.heart(on) + '</button>'; }
  function speakBtn(text) { return '<button class="iconbtn" data-act="speak" data-arg="' + esc(text) + '" aria-label="Ascolta">' + IC.speaker + '</button>'; }
  function pushRecent(item) {
    recent = recent.filter(function (r) { return r.id !== item.id; });
    recent.unshift(item); if (recent.length > 3) recent = recent.slice(0, 3); saveRecent();
  }

  /* ---------- rendering pieces ---------- */
  /* ---------- I MIEI DISCORSI (collage di frasi, salvato sul dispositivo) ---------- */
  var scripts = load('scripts', []);
  function saveScripts() { save('scripts', scripts); }
  function scrId() { return 'd' + Date.now().toString(36) + Math.floor(Math.random() * 99); }
  function toast(msg) {
    var el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; document.body.appendChild(el);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 400); }, 1700);
  }
  function rowToItem(s, r) {
    var en = '', it = '';
    r.forEach(function (c) {
      var f = String(c).split('\n')[0].trim(); if (!f) return;
      var l = langOf(f);
      if (l === 'en' && !en) en = f; else if (l === 'it' && !it) it = f;
    });
    if (!en) en = String(r[0]).split('\n')[0];
    return { en: en, it: it };
  }
  function closeSheet() { var s = document.getElementById('scrsheet'); if (s) s.remove(); }
  function openSheet(items) {
    if (!Array.isArray(items)) items = [items];
    var item = items[0];
    closeSheet();
    var sh = document.createElement('div'); sh.id = 'scrsheet'; sh.className = 'sheetbg'; sh.setAttribute('data-act', 'scrclose');
    sh._items = items;
    sh.innerHTML = '<div class="sheet"><div class="sheett">Aggiungi a quale discorso?</div><div class="sheetp">' + (items.length > 1 ? items.length + ' frasi: ' : '') + esc(item.en) + '</div>' +
      scripts.map(function (d, i) { var here = items.length === 1 && scrHas(d, items[0].en); return '<button class="sheetb" data-act="scrpick" data-arg="' + i + '">' + esc(d.name) + ' <small>(' + d.items.length + ' frasi' + (here ? ' · ✓ già presente' : '') + ')</small></button>'; }).join('') +
      '<button class="sheetb new" data-act="scrnew">＋ Nuovo discorso…</button><button class="sheetb cancel" data-act="scrclose">Annulla</button></div>';
    document.body.appendChild(sh);
  }
  function scrHas(sc, en) { return sc.items.some(function (x) { return x.en.trim().toLowerCase() === en.trim().toLowerCase(); }); }
  function scrAdd(i, items) {
    if (!scripts[i]) return;
    if (!Array.isArray(items)) items = [items];
    var added = 0, skipped = 0;
    items.forEach(function (item) { if (scrHas(scripts[i], item.en)) skipped++; else { scripts[i].items.push({ en: item.en, it: item.it }); added++; } });
    saveScripts();
    var nm = '«' + scripts[i].name + '»';
    toast(!added ? (items.length > 1 ? 'Già presenti in ' : 'Già presente in ') + nm : (added > 1 ? added + ' frasi aggiunte' : 'Frase aggiunta') + ' a ' + nm + (skipped ? ' (' + skipped + ' già present' + (skipped > 1 ? 'i' : 'e') + ')' : ''));
  }
  function hiItems(cardIdx) {
    var out = [];
    (D.schemi || []).forEach(function (s, i) {
      if (!s.rows || (cardIdx != null && cardIdx !== i)) return;
      s.rows.forEach(function (r, ri) { if (schemaHi.has(hkey(s, ri))) out.push(rowToItem(s, r)); });
    });
    return out;
  }
  function scrTarget(items) {
    if (!items.length) { toast('Nessuna riga evidenziata'); return; }
    if (!scripts.length) { var nm = window.prompt('Nome del nuovo discorso (es. Presentazione)', 'Presentazione'); if (!nm) return; scripts.push({ id: scrId(), name: nm.trim(), items: [] }); saveScripts(); scrAdd(0, items); }
    else openSheet(items);
  }
  function scrListScreen() {
    var out = topBar('I miei discorsi', 'home') + '<main class="fade" id="body">' +
      '<div class="lnote">Un discorso è un collage di frasi messe nell\'ordine che vuoi. Come si crea: negli <b>Schemi</b>, a destra di ogni riga, tocca <b>＋</b> e scegli il discorso (o creane uno nuovo). Qui lo riordini, correggi, ascolti e copi.</div>';
    if (!scripts.length) out += '<div class="empty">Nessun discorso ancora.</div>';
    scripts.forEach(function (d, i) {
      out += '<div class="card" data-act="scropen" data-arg="' + d.id + '"><div class="head"><span class="ctitle">' + esc(d.name) + '<span class="cdesc">' + d.items.length + ' frasi</span></span><span class="chev">›</span></div></div>';
    });
    out += '<button class="bigbtn alt" data-act="scrnew2">＋ Nuovo discorso</button>';
    if (scripts.length) out += '<button class="bigbtn alt" data-act="screxport">⬇︎ Esporta discorsi</button>';
    out += '<label class="bigbtn alt implabel">⬆︎ Importa discorsi da un file<input type="file" accept=".json,application/json" id="scrimp" hidden></label><div class="lnote">Per portare i discorsi da un altro dispositivo: là premi «Esporta discorsi» (file discorsi.json), poi qui «Importa». I discorsi che hai già non vengono toccati: si aggiungono solo quelli nuovi o le frasi mancanti.</div>';
    return out + '</main>';
  }
  var scrShowIt = load('scrShowIt', true), scrOnlyHi = load('scrOnlyHi', false);
  function scrHiCount(d) { return d.items.filter(function (x) { return x.hi; }).length; }
  function scrScreen(id) {
    var i = scripts.map(function (d) { return d.id; }).indexOf(id), d = scripts[i];
    if (!d) return scrListScreen();
    var out = topBar(d.name, 'discorsi') + '<main class="fade" id="body">' +
      '<button class="bigbtn" data-act="scrplay" data-arg="' + i + ':0">▶︎ Ascolta il discorso intero</button>' +
      '<div class="lnav"><button class="lmini" data-act="scrplay" data-arg="' + i + ':1">Frase per frase, con traduzione</button><button class="lmini" data-act="scrcopy" data-arg="' + i + '">Copia testo</button></div>' +
      '<div class="lnav"><button class="lmini" data-act="scrtr">' + (scrShowIt ? 'Nascondi traduzione' : 'Mostra traduzione') + '</button><button class="lmini" data-act="scrren" data-arg="' + i + '">Rinomina</button><button class="lmini" data-act="scrdel" data-arg="' + i + '">Elimina</button></div>' +
      '<div class="lnav"><button class="lmini scrhibtn' + (scrOnlyHi ? ' on' : '') + '" data-act="scronlyhi" data-arg="' + i + '">⭐ ' + (scrOnlyHi ? 'Mostra tutto il discorso' : 'Solo evidenziate (' + scrHiCount(d) + ')') + '</button></div>' +
      '<div class="lnote">Tocca ☆ accanto a una frase per evidenziarla; con «Solo evidenziate» vedi subito solo quelle, senza leggere tutto.</div>';
    var seenEn = {}, dups = 0; d.items.forEach(function (x) { var k = x.en.trim().toLowerCase(); if (seenEn[k]) dups++; else seenEn[k] = 1; });
    if (dups) out += '<div class="lnote">⚠️ Ci sono ' + dups + ' frasi ripetute in questo discorso.</div><button class="bigbtn alt" data-act="scrdedup" data-arg="' + i + '">Togli le frasi ripetute</button>';
    if (!d.items.length) out += '<div class="empty">Vuoto. Negli Schemi tocca ＋ accanto a una frase per aggiungerla qui.</div>';
    d.items.forEach(function (it, k) {
      if (scrOnlyHi && !it.hi) return;
      out += '<div class="scritem' + (it.hi ? ' hi' : '') + '" id="si' + k + '"><div class="scrn">' + (k + 1) + '</div><div class="scrt"><div class="scren">' + esc(it.en) + '</div>' + (scrShowIt && it.it ? '<div class="scrit">' + esc(it.it) + '</div>' : '') + '</div>' +
        '<div class="scrb"><button class="lmini scrstar' + (it.hi ? ' on' : '') + '" data-act="scrhi" data-arg="' + i + ':' + k + '" aria-label="Evidenzia">' + (it.hi ? '⭐' : '☆') + '</button><button class="lmini" data-act="scrspk" data-arg="' + i + ':' + k + '">🔊</button><button class="lmini" data-act="scrup" data-arg="' + i + ':' + k + '">▲</button><button class="lmini" data-act="scrdn" data-arg="' + i + ':' + k + '">▼</button><button class="lmini" data-act="scred" data-arg="' + i + ':' + k + '">✏️</button><button class="lmini" data-act="scrrm" data-arg="' + i + ':' + k + '">🗑</button></div></div>';
    });
    return out + '</main>';
  }
  /* ---------- LE MIE NOTE (aggiungi/correggi al volo, salvate sul dispositivo) ---------- */
  var notes = load('notes', {});
  function saveNotes() { save('notes', notes); }
  function noteView(id) {
    return notes[id]
      ? '<div class="mynote" data-act="noteedit" data-arg="' + esc(id).replace(/"/g, '&quot;') + '"><b>✏️ La mia nota</b><div>' + esc(notes[id]).replace(/\n/g, '<br>') + '</div></div>'
      : '<button class="noteadd" data-act="noteedit" data-arg="' + esc(id).replace(/"/g, '&quot;') + '">＋ Aggiungi una nota</button>';
  }
  function noteBlock(id) { return '<div class="notewrap" data-note="' + esc(id).replace(/"/g, '&quot;') + '">' + noteView(id) + '</div>'; }
  function noteLabel(id) {
    if (id.charAt(0) === 'r') { var r = D.rules.filter(function (x) { return 'r' + x.n === id; })[0]; return r ? 'Regola ' + r.n + ' — ' + r.title : id; }
    if (id.indexOf('s:') === 0) return 'Schema — ' + id.slice(2);
    if (id.indexOf('d:') === 0) { var de = (D.diario || []).filter(function (x) { return x.id === id.slice(2); })[0]; return 'Diario — ' + (de ? de.topic : id.slice(2)); }
    return id;
  }
  function noteScreen() {
    var ids = Object.keys(notes).filter(function (k) { return notes[k]; });
    var out = topBar('Le mie note', 'home') + '<main class="fade" id="body">' +
      '<div class="lnote">Le note le scrivi dentro le regole e gli schemi (＋ Aggiungi una nota, in fondo alla card). Qui le ritrovi tutte. Sono salvate su questo dispositivo: per portarle nell\'app definitiva per tutti i dispositivi, esporta il file e mandamelo.</div>';
    if (!ids.length) out += '<div class="empty">Nessuna nota ancora.</div>';
    ids.forEach(function (id) { out += '<div class="hgroup">' + esc(noteLabel(id)) + '</div>' + noteBlock(id); });
    if (ids.length) out += '<button class="bigbtn alt" data-act="noteexport">⬇︎ Esporta note</button>';
    out += '<label class="bigbtn alt implabel">⬆︎ Importa note da un file<input type="file" accept=".json,application/json" id="noteimp" hidden></label>';
    return out + '</main>';
  }
  function noteEdit(id, wrap) {
    wrap.innerHTML = '<textarea class="notearea" id="notetxt" rows="4" placeholder="Scrivi la tua nota…">' + esc(notes[id] || '') + '</textarea>' +
      '<div class="lnav"><button class="lmini" data-act="notesave" data-arg="' + esc(id).replace(/"/g, '&quot;') + '">Salva</button>' +
      '<button class="lmini" data-act="notecancel" data-arg="' + esc(id).replace(/"/g, '&quot;') + '">Annulla</button>' +
      (notes[id] ? '<button class="lmini" data-act="notedel" data-arg="' + esc(id).replace(/"/g, '&quot;') + '">Elimina</button>' : '') + '</div>';
    var ta = document.getElementById('notetxt'); if (ta) ta.focus();
  }
  function ruleCard(r, open) {
    var vis = r.items.filter(function (i) { return i.t !== 'audio' && i.t !== 'audioit'; });
    var desc = r.short || '';
    var chars = vis.map(function (i) { return i.s || ''; }).join(' ').length;
    var lunga = chars > 500 ? '<span class="lunga">LUNGA</span>' : '';
    var tag = ruleTag[r.n];
    var dot = tag ? '<span class="tagdot" style="background:' + RULE_TAGS[tag].color + '" title="' + esc(RULE_TAGS[tag].label) + '"></span>' : '';
    var body = vis.map(function (it) {
      if (it.t === 'exp') return '<p class="exp">' + bold(it.s) + '</p>';
      return '<div class="exline ' + it.t + '"><b>' + (it.t === 'wrong' ? '✗' : '✓') + '</b><span>' + bold(it.s) + '</span></div>';
    }).join('');
    var tagbar = '<div class="tagbar">' + RULE_TAG_ORDER.map(function (k) {
      var on = tag === k, tg = RULE_TAGS[k];
      return '<button class="tagbtn' + (on ? ' on' : '') + '" style="' + (on ? 'background:' + tg.color + ';color:#fff' : '') + '" data-act="ruletag" data-arg="' + r.n + ':' + k + '">' + tg.icon + ' ' + tg.label + '</button>';
    }).join('') + '</div>';
    var rci = Math.max(0, (D.catOrder || []).indexOf(r.cat));
    if (snipTerm && !open && r.title.toLowerCase().indexOf(snipTerm) < 0) { var sn = snippet(vis.map(function (i) { return i.s || ''; }).join(' · '), snipTerm); if (sn) desc = sn; }
    return '<div class="card rc' + rci + ' ' + (open ? 'open' : '') + '" data-rule="' + r.n + '">' +
      '<div class="head" data-act="rule" data-arg="' + r.n + '"><span class="num">' + r.n + '</span>' +
      '<span class="ctitle">' + esc(r.title) + lunga + (open || !desc ? '' : '<span class="cdesc' + (snipTerm ? ' snip' : '') + '">' + esc(desc) + '</span>') + '</span>' +
      dot + favBtn('r' + r.n) + '<span class="chev">›</span></div>' +
      '<div class="body"><div class="body-in">' + tagbar + body + ruleLink(r.n) + noteBlock('r' + r.n) + '</div></div></div>';
  }
  function ruleLink(n) {
    var g = (D.home && D.home.ruleGroup || {})[n]; if (!g) return '';
    return '<button class="lmini wlink" data-act="wlink" data-arg="' + g + '">🧭 Usala per costruire una frase</button>';
  }
  function vsplit(x) {
    x = x || ''; var j = x.indexOf(' | ');
    if (j >= 0) return { pr: x.slice(0, j), ex: x.slice(j + 3) };
    return /[.?!]$/.test(x) ? { pr: '', ex: x } : { pr: x, ex: '' };
  }
  function vhard(v) { return /^⚠/.test(vsplit(v.extra).pr); }
  function vocRow(v, i) {
    var sp = vsplit(v.extra), hard = /^⚠/.test(sp.pr), prt = sp.pr.replace(/^⚠\s*/, '');
    return '<div class="row">' + speakBtn(v.en.replace(/\(.*?\)/g, '')) +
      '<div class="main"><div class="line"><span class="en">' + (hard ? '<span class="hardmark">⚠️</span> ' : '') + esc(v.en) + '</span>' +
      (prt ? '<span class="pr">/' + esc(prt) + '/</span>' : '') +
      '<span class="it">' + esc(v.it) + '</span></div>' + vocChips(v) + (sp.ex ? '<div class="exq">' + esc(sp.ex) + '</div>' : '') + '</div>' + favBtn('v' + i) + '</div>';
  }
  function idiRow(d, i) {
    return '<div class="row"><div class="main"><div class="line"><span class="en">' + esc(d.en) + '</span>' +
      '<span class="it">' + esc(d.it) + '</span></div>' + (d.extra ? '<div class="exq">' + esc(d.extra) + '</div>' : '') + '</div>' +
      favBtn('i' + i) + '</div>';
  }
  function verbRow(d, i) {
    return '<div class="row">' + speakBtn(d.en.replace(/\s*\(.*?\)/g, '')) +
      '<div class="main"><div class="line"><span class="en">' + esc(d.en) + '</span>' +
      '<span class="it">' + esc(d.it) + '</span></div>' +
      '<div class="exq">' + esc(d.past) + '  →  ' + esc(d.pp) + '</div></div>' +
      favBtn('irr' + i) + '</div>';
  }
  function alphaList(arr, rowFn) {
    var out = '', letter = '';
    arr.forEach(function (x) {
      var L = keyOf(x.d.en)[0].toUpperCase();
      if (L !== letter) { letter = L; out += '<div class="letter">' + L + '</div>'; }
      out += rowFn(x.d, x.i);
    });
    return out || '<div class="empty">Nessun risultato.</div>';
  }

  /* ---------- screens ---------- */
  function screenHtml() {
    if (route.name === 'home') return home();
    if (route.name === 'conv') return convScreen();
    if (route.name === 'parla') return parlaScreen();
    if (route.name === 'gramm') return listScreen('Grammatica', 'Cerca nella grammatica…', grammBody);
    if (route.name === 'archivio') return listScreen('Archivio raccolte', 'Cerca in tutte le raccolte…', archBody);
    if (route.name === 'regole') return listScreen('Regole', 'Cerca una regola…', regoleBody);
    if (route.name === 'vocab') return listScreen('Vocabolario', 'Cerca una parola…', vocabBody);
    if (route.name === 'frasi') return listScreen('Modi di dire', 'Cerca un modo di dire…', frasiBody);
    if (route.name === 'phrasal') return listScreen('Phrasal verbs', 'Cerca un phrasal verb…', phrasalBody, true);
    if (route.name === 'irregolari') return listScreen('Verbi irregolari', 'Cerca un verbo…', irregolariBody, true);
    if (route.name === 'flashcard') return flashScreen();
    if (route.name === 'canzoni') return listScreen('Canzoni', 'Cerca…', canzoniBody, true);
    if (route.name === 'racconti') return raccontiScreen();
    if (route.name === 'schemi') return schemiScreen();
    if (route.name === 'tempi') return tempiScreen();
    if (route.name === 'ascolto') return ascoltoScreen();
    if (route.name === 'note') return noteScreen();
    if (route.name === 'diario') return listScreen('Persone', 'Cerca una persona o una parola…', diarioBody);
    if (route.name === 'discorsi') return scrListScreen();
    if (route.name === 'discorso') return scrScreen(route.arg);
    if (route.name === 'racc') return raccDetail(route.arg);
    if (route.name === 'preferiti') return preferitiScreen();
    if (route.name === 'allena') return alScreen();
    if (route.name === 'errori') return erScreen();
    if (route.name === 'componi') return componiScreen();
    if (route.name === 'composed') return composedScreen();
    return home();
  }
  function topBar(title, back) {
    return '<div class="top">' + (back ? '<button class="back" data-act="go" data-arg="' + back + '">‹ Indietro</button>' : '<span class="title">' + esc(title) + '</span>') + '<span class="spacer"></span></div>';
  }
  function listScreen(title, ph, bodyFn, back) {
    return topBar(title, back ? 'home' : null) +
      '<div class="search"><input id="q" type="search" placeholder="' + ph + '" autocomplete="off"></div>' +
      '<main class="fade" id="body">' + bodyFn('') + '</main>';
  }
  var ruleOrd = load('ruleOrd', 'cat');
  var regCat = 'all'; // categoria selezionata nel tab Regole
  var regTag = 'all'; // marcatore selezionato nel tab Regole (all/use/want/learn)
  function regoleBody(term) {
    var t = term.toLowerCase(); snipTerm = t.trim();
    var cats = D.catOrder || [];
    function match(r) { return !t || sm((r.title + ' ' + r.items.filter(function (i) { return i.t !== 'audio' && i.t !== 'audioit'; }).map(function (i) { return i.s; }).join(' ')), t); }
    var matched = D.rules.filter(match);
    // barra dei chip (categorie), con conteggio in base alla ricerca
    var chips = '<button class="chip2 ' + (ruleOrd === 'az' ? 'on' : '') + '" data-act="ruleord">🔤 A–Z</button><button class="chip2 ' + (regCat === 'all' ? 'on' : '') + '" data-arg="all" data-act="regcat">Tutte (' + matched.length + ')</button>';
    cats.forEach(function (c) {
      var n = matched.filter(function (r) { return r.cat === c; }).length;
      if (!n) return;
      chips += '<button class="chip2 ' + (regCat === c ? 'on' : '') + '" data-act="regcat" data-arg="' + esc(c) + '">' + esc(c) + ' (' + n + ')</button>';
    });
    var chipbar = '<div class="chips">' + chips + '</div>';
    // barra dei marcatori (📌/🎯/❓), indipendente dalla categoria
    var tagChips = '<button class="chip2 ' + (regTag === 'all' ? 'on' : '') + '" data-act="regtag" data-arg="all">Tutte le regole</button>';
    RULE_TAG_ORDER.forEach(function (k) {
      var tg = RULE_TAGS[k], n = matched.filter(function (r) { return ruleTag[r.n] === k; }).length;
      var on = regTag === k;
      tagChips += '<button class="chip2 ' + (on ? 'on' : '') + '" style="' + (on ? 'background:' + tg.color + ';border-color:' + tg.color + ';color:#fff' : '') + '" data-act="regtag" data-arg="' + k + '">' + tg.icon + ' ' + tg.label + ' (' + n + ')</button>';
    });
    var tagChipbar = '<div class="chips">' + tagChips + '</div>';
    var shown = matched.filter(function (r) { return (regCat === 'all' || r.cat === regCat) && (regTag === 'all' || ruleTag[r.n] === regTag); });
    if (!shown.length) return chipbar + tagChipbar + '<div class="empty">Nessuna regola trovata.</div>';
    if (ruleOrd === 'az') {
      var az = shown.slice().sort(function (a, b) { return azKey(a.title).localeCompare(azKey(b.title), 'it', { numeric: true, sensitivity: 'base' }); }), lastR = '', outA = '';
      az.forEach(function (r) {
        var L = (azKey(r.title).charAt(0) || '#').toUpperCase(); if (!/[A-Z]/.test(L)) L = '#';
        if (L !== lastR) { outA += '<div class="azhead">' + L + '</div>'; lastR = L; }
        outA += ruleCard(r, openRules.has(r.n));
      });
      return chipbar + tagChipbar + outA;
    }
    // raggruppa per categoria, nell'ordine definito
    var out = '';
    cats.forEach(function (c) {
      if (regCat !== 'all' && c !== regCat) return;
      var rs = shown.filter(function (r) { return r.cat === c; });
      if (!rs.length) return;
      out += '<div class="hgroup">' + esc(c) + '</div>' + rs.map(function (r) { return ruleCard(r, openRules.has(r.n)); }).join('');
    });
    return chipbar + tagChipbar + out;
  }
  var vocHard = false;
  function vocabBody(term) {
    var t = term.toLowerCase();
    var nh = D.vocab.filter(vhard).length;
    var arr = D.vocab.map(function (d, i) { return { d: d, i: i }; }).filter(function (x) { return (!vocHard || vhard(x.d)) && (!t || sm((x.d.en + ' ' + x.d.it + ' ' + x.d.extra), t)); });
    var chips = '<div class="chips"><button class="chip2' + (vocHard ? ' on' : '') + '" data-act="vochard">⚠️ Ostiche da pronunciare (' + nh + ')</button></div>';
    return chips + (t && t.indexOf(' ') < 0 ? verbCard(t) : '') + alphaList(arr, vocRow);
  }
  function frasiBody(term) {
    var t = term.toLowerCase();
    var arr = D.idiomi.map(function (d, i) { return { d: d, i: i }; }).filter(function (x) { return !t || sm((x.d.en + ' ' + x.d.it + ' ' + x.d.extra), t); });
    return alphaList(arr, idiRow);
  }
  function phrRow(d, i) {
    return '<div class="row">' + speakBtn(d.pv.replace(/^to /, '')) +
      '<div class="main"><div class="line"><span class="en">' + esc(d.pv) + '</span>' +
      '<span class="it">' + esc(d.it) + '</span></div>' +
      '<div class="exq">(= ' + esc(d.eq) + ') · ' + esc(d.sep) + '</div>' +
      (d.ex ? '<div class="exq">' + esc(d.ex) + '</div>' : '') + '</div>' + favBtn('p' + i) + '</div>';
  }
  function irregolariBody(term) {
    var t = term.toLowerCase();
    var arr = (D.irregolari || []).map(function (d, i) { return { d: d, i: i }; })
      .filter(function (x) { return !t || sm((x.d.en + ' ' + x.d.it + ' ' + x.d.past + ' ' + x.d.pp), t); });
    var note = '<div class="schemenote" style="margin:0 4px 10px">Nota: <b>be</b> è irregolare anche al presente (I am · you/we/they are · he/she/it is), was/were al passato. <b>Read</b> si scrive uguale in tutte e tre le forme, ma al passato e al participio si pronuncia come "red".</div>';
    return note + alphaList(arr, verbRow);
  }
  function phrasalGuide() {
    function li(a) { return a.map(function (x) { return '<li>' + x + '</li>'; }).join(''); }
    var bad = function (t) { return '<span class="bad">✗ ' + t + '</span>'; }, good = function (t) { return '<span class="good">✓ ' + t + '</span>'; };
    var P = [['up', 'finire del tutto (use up, eat up) · aumentare (speed up, turn up)'], ['off', 'separare, fermare (call off, put off, lay off)'], ['out', 'rendere noto, fino in fondo (find out, point out, sort out)'], ['down', 'ridurre (cut down, turn down) · mettere su carta (write down)'], ['on', 'continuare (carry on, go on, keep on)'], ['over', 'di nuovo, rifletterci (go over, think over, take over)'], ['through', 'dall’inizio alla fine (go through, get through)'], ['back', 'restituire, tornare (call back, get back, pay back)']];
    var F = [['put off', 'postpone', 'rimandare'], ['call off', 'cancel', 'annullare'], ['find out', 'discover', 'scoprire'], ['set up', 'establish', 'avviare, organizzare'], ['carry out', 'conduct', 'svolgere'], ['look into', 'investigate', 'indagare'], ['bring up', 'raise', 'sollevare un argomento'], ['go over', 'review', 'rivedere'], ['sort out', 'resolve', 'risolvere'], ['cut down on', 'reduce', 'ridurre']];
    return '<details class="pguide card"><summary>📘 Come funzionano (i 4 tipi) · Turn it down, not turn down it</summary>' +
      '<div class="pg"><p>Due errori: <b>1.</b> dove mettere l’oggetto (' + good('turn it down') + ' ' + bad('turn down it') + ') · <b>2.</b> quale verbo usare quando scrivi o parli (put off nel parlato, postpone nei documenti).</p>' +
      '<p class="pgold"><b>Regola d’oro:</b> impara ogni phrasal verb CON IL PRONOME: turn it down, look after it, put up with it. Così l’ordine delle parole è già memorizzato.</p>' +
      '<h4>Tipo 1 — senza oggetto</h4><ul>' + li(['The printer broke down again. (guastarsi)', 'Something has come up. (un imprevisto)', 'Only four people turned up. (presentarsi)', 'Se lo fa una persona: She took the printer apart / took it apart (take apart è separabile).']) + '</ul>' +
      '<h4>Tipo 2 — separabile</h4><ul>' + li(['Con un <b>nome</b>: due ordini → turn down the offer / turn the offer down', 'Con un <b>pronome</b> (it, them, him, her, me, us, you): SEMPRE in mezzo ' + good('Turn it down.') + ' ' + bad('Turn down it.'), 'Oggetto <b>lungo</b>: alla fine → She handed in the notice she had been writing all weekend.', 'Perché: la fine della frase = informazione nuova; il pronome non è mai nuovo.', 'Esempi: phase out the old system / phase it out · scale back the project / scale it back']) + '</ul>' +
      '<h4>Tipo 3 — inseparabile (l’oggetto va sempre dopo)</h4><ul>' + li([good('She looked after the children.') + ' ' + good('She looked after them.') + ' ' + bad('She looked them after.'), 'È l’opposto del tipo 2: per questo si confondono.', 'look into = indagare · deal with = occuparsi di · go over = rivedere · get over = superare (malattia, delusione) · come across = imbattersi in · run into = incontrare per caso · stand for = significare (sigle) · look after = prendersi cura di', 'Indizio: spesso finiscono con una preposizione (into, with, over, across).']) + '</ul>' +
      '<h4>Tipo 4 — tre parole (mai separare)</h4><ul>' + li([good('I can’t put up with it any longer.') + ' ' + bad('I can’t put up it with.') + ' ' + bad('I can’t put it up with.'), 'put up with = sopportare · look forward to = non vedere l’ora di · get on with = andare d’accordo con / continuare · catch up on = recuperare · cut down on = ridurre · come up with = farsi venire in mente · get out of = evitare di fare · keep up with = stare al passo con']) + '</ul>' +
      '<p>⚠ <b>Trappola: look forward to + -ing</b> ' + bad('I look forward to meet you.') + ' ' + good('I look forward to meeting you.') + '<br>«to» qui è una preposizione: dopo una preposizione si usa -ing (anche be used to, object to, get round to). Test: se dopo «to» puoi mettere un nome, è una preposizione → -ing.</p>' +
      '<h4>Cosa significano le particelle (un indizio, non una regola)</h4><ul>' + li(P.map(function (x) { return '<b>' + x[0] + '</b> = ' + x[1]; }).concat(['phase out = eliminare gradualmente · scale back = ridimensionare', '⚠ Non sempre funziona: look up = cercare (sul dizionario), NON guardare in su; give up = rinunciare, smettere'])) + '</ul>' +
      '<h4>Parlato / email o documenti formali?</h4><table class="pgt"><tr><th>Parlato, email</th><th>Formale</th><th></th></tr>' + F.map(function (x) { return '<tr><td><b>' + x[0] + '</b></td><td>' + x[1] + '</td><td>' + x[2] + '</td></tr>'; }).join('') + '</table>' +
      '<p>Nel parlato e nelle email usa i phrasal verbs: le parole formali suonano fredde.<br>' + bad('I should like to postpone our meeting and subsequently reschedule it.') + ' (troppo formale per un messaggio)<br>' + good('Can we put the meeting off and find another time?') + '</p>' +
      '<h4>Parlato o scritto: come scegliere in un secondo</h4><p><b>Domanda da farsi: qualcuno lo firmerà o lo archivierà?</b></p><ul>' + li(['<b>SÌ</b> (contratti, regolamenti, report pubblicati, reclami formali) → verbo formale singolo', '<b>NO</b> (riunioni, telefonate, email a colleghi, messaggi) → phrasal verb (non è slang, è la forma normale)']) + '</ul>' +
      '<p>Esempi sbagliati (non grammaticalmente, ma nel tono):<br>' + bad('A un collega: Shall we postpone and subsequently reconvene?') + '<br>' + good('Shall we put it off and pick it up next week?') + '<br>' + bad('In un contratto: The supplier may call off the agreement.') + '<br>' + good('The supplier may terminate the agreement.') + '</p>' +
      '<p>⚠ <b>Non serve rendere tutto phrasal.</b> investigate, reduce, cancel sono inglese normale, vanno bene anche nelle email. Il problema sono solo le parole latine «pesanti»: subsequently, endeavour (UK) / endeavor (US), utilise (UK) / utilize (US), commence. Se non lo diresti ad alta voce, non scriverlo a un collega.<br>sort it out = sistemarlo · get back to you = farti sapere</p>' +
      '<h4>Come suonano</h4><ul>' + li(['L’accento cade sulla <b>particella</b>: turn it DOWN · put it OFF · fill it IN ' + bad('TURN it down'), 'Se alla fine c’è un <b>nome nuovo</b>, l’accento va sul nome: She turned down the OFFER (l’informazione nuova vince sempre).', 'Nel parlato veloce sembrano una parola sola: carry-ON.']) + '</ul></div></details>';
  }
  function phrasalBody(term) {
    var t = term.toLowerCase();
    var arr = (D.phrasal || []).map(function (d, i) { return { d: d, i: i }; })
      .filter(function (x) { return !t || sm((x.d.pv + ' ' + x.d.it + ' ' + x.d.eq + ' ' + x.d.ex), t); });
    arr.sort(function (a, b) { return keyOf(a.d.pv) < keyOf(b.d.pv) ? -1 : 1; });
    if (!arr.length) return '<div class="empty">Nessun risultato.</div>';
    var out = t ? '' : phrasalGuide(), letter = '';
    arr.forEach(function (x) {
      var L = keyOf(x.d.pv)[0].toUpperCase();
      if (L !== letter) { letter = L; out += '<div class="letter">' + L + '</div>'; }
      out += phrRow(x.d, x.i);
    });
    return out;
  }
  function canzoniBody(term) {
    var t = term.toLowerCase();
    return D.canzoni.map(function (s) {
      var rows = s.items.filter(function (d) { return !t || sm((d.en + ' ' + d.it + ' ' + d.ex), t); });
      if (!rows.length) return '';
      return '<div class="hgroup">' + esc(s.song) + ' — ' + esc(s.artist) + '</div>' +
        rows.map(function (d) { return '<div class="row"><div class="main"><div class="line"><span class="en">' + esc(d.en) + '</span><span class="it">' + esc(d.it) + '</span></div>' + (d.ex ? '<div class="exq">' + esc(d.ex) + '</div>' : '') + '</div></div>'; }).join('');
    }).join('') || '<div class="empty">Nessun risultato.</div>';
  }
  function raccList(t) {
    return D.racconti.map(function (s, i) { return { s: s, i: i }; }).filter(function (x) { return !t || sm(x.s.title + ' ' + x.s.blocks.filter(function (b) { return b.s; }).map(function (b) { return b.s; }).join(' '), t); }).map(function (x) {
      var m = x.s.title.match(/^(.*?)\s*\((.*?)\)\s*$/);
      var title = m ? m[1].trim() : x.s.title, date = m ? m[2] : '';
      return '<div class="card" data-act="go2" data-arg="racc:' + x.i + '"><div class="head"><span class="ctitle">' + esc(title) + (date ? '<span class="cdesc">' + esc(date) + '</span>' : '') + '</span><span class="chev">›</span></div></div>';
    }).join('');
  }
  function testiBody(term) {
    var t = (term || '').toLowerCase().trim(), nC = (D.schemi || []).filter(function (s) { return isConv(s.title); }).length;
    var tabs = '<div class="chips"><button class="chip2 ' + (testiTab === 'racc' ? 'on' : '') + '" data-act="testitab" data-arg="racc">📖 Racconti (' + D.racconti.length + ')</button>' +
      '<button class="chip2 ' + (testiTab === 'conv' ? 'on' : '') + '" data-act="testitab" data-arg="conv">💬 Conversazioni (' + nC + ')</button>' +
      (testiTab === 'conv' || t ? '<button class="chip2 ' + (accOn ? 'on' : '') + '" data-act="acctoggle">🔤 Accenti e pronuncia: ' + (accOn ? 'sì' : 'no') + '</button>' : '') + '</div>';
    if (t) {
      var rl = raccList(t); schScope = 'conv'; var cl = schemiBody(t); schScope = 'gram';
      var out = tabs + (rl ? '<div class="hgroup">Racconti</div>' + rl : '') + (cl.indexOf('class="empty"') < 0 ? '<div class="hgroup">Conversazioni</div>' + cl : '');
      return (!rl && cl.indexOf('class="empty"') >= 0) ? tabs + '<div class="empty">Nessun risultato.</div>' : out;
    }
    if (testiTab === 'conv') { schScope = 'conv'; var r = tabs + schemiBody(''); schScope = 'gram'; return r; }
    return tabs + raccList('');
  }
  function raccontiScreen() {
    return topBar('Testi', 'home') + '<div class="search"><input id="q" type="search" placeholder="Cerca nei racconti e nelle conversazioni…" autocomplete="off"></div><main class="fade" id="body">' + testiBody('') + '</main>';
  }
  function raccDetail(i) {
    var s = D.racconti[i]; if (!s) return home();
    var body = s.blocks.map(function (b) {
      if (b.t === 'label') return '<div class="lab">' + esc(b.s) + '</div>';
      if (b.t === 'plain') return '<p class="plain">' + esc(b.s) + '</p>';
      if (b.t === 'marked') return '<p class="marked">' + markedHtml(b.s) + '</p>';
      if (b.t === 'note') return '<p class="note">' + esc(b.s) + '</p>';
      if (b.t === 'pron') return '<div class="pron">' + b.items.map(function (p) { return '<div class="pchip"><b>' + esc(p.w) + '</b> ' + esc(p.h) + '</div>'; }).join('') + '</div>';
      return '';
    }).join('');
    var m = s.title.match(/^(.*?)\s*\(/); var title = m ? m[1].trim() : s.title;
    return topBar(title, 'racconti') + '<main class="fade"><div style="background:#fff;border-radius:16px;box-shadow:0 1px 3px rgba(0,0,0,.06);padding:16px">' + body + '</div></main>';
  }

  /* ---------- schemi (tabelle di riferimento rapido) ---------- */
  var openSchemi = new Set();
  var schemaHi = new Set(load('schemaHi', []).filter(function (k) { return !/^\d+:\d+$/.test(k); })); // chiavi vecchie (numero:riga) non più affidabili: ora titolo||riga
  function saveSchemaHi() { save('schemaHi', Array.from(schemaHi)); }
  function blocksHtml(blocks) {
    return blocks.map(function (b) {
      var h = (b.h ? '<div class="vbh">' + eh(b.h) + '</div>' : '') + (b.sub ? '<div class="vbs">' + eh(b.sub) + '</div>' : '');
      var body = '';
      if (b.type === 'rows') {
        body = b.rows.map(function (r) {
          return '<div class="vrow c-' + (r.c || 'g') + '"><span class="vl">' + eh(r.label) + '</span><span class="vk">' + eh(r.key) + '</span><span class="vx">' + eh(r.ex || '') + (r.it ? (r.ex ? '<br>' : '') + '<i>' + eh(r.it) + '</i>' : '') + '</span></div>';
        }).join('');
      } else if (b.type === 'flow') {
        body = b.rows.map(function (r) {
          return '<div class="vflow c-' + (r.c || 'b') + '"><div class="vq">' + eh(r.q) + '</div><div class="va">→ ' + eh(r.a) + '</div>' + (r.ex ? '<div class="vex">' + eh(r.ex) + '</div>' : '') + (r.it ? '<div class="vit">' + eh(r.it) + '</div>' : '') + '</div>';
        }).join('');
      } else if (b.type === 'mod') {
        body = b.rows.map(function (r) {
          return '<div class="vmod c-' + (r.c || 'b') + '"><div class="vmh"><span class="vmn" data-n="' + eh(r.n) + '"></span><b class="vmk">' + eh(r.k) + '</b></div><div class="vmf">' + eh(r.f) + '</div><div class="vme">' + eh(r.e) + '</div>' +
            r.ex.map(function (x) { return '<div class="vmx">' + eh(x[0]) + '<i>' + eh(x[1]) + '</i></div>'; }).join('') + '</div>';
        }).join('');
      } else if (b.type === 'svg') {
        body = b.svg || '';
      } else if (b.type === 'grid') {
        body = '<div class="vgrid" style="grid-template-columns:minmax(0,.8fr) repeat(' + b.cols.length + ',1fr)"><div></div>' +
          b.cols.map(function (c, ci) { return '<div class="vcell vhead g' + ci + '"><b>' + eh(c.t) + '</b><small>' + eh(c.s || '') + '</small></div>'; }).join('') +
          b.rows.map(function (r) {
            return '<div class="vlab">' + eh(r.label) + '</div>' + r.cells.map(function (c, ci) { return '<div class="vcell g' + ci + '"><b>' + eh(c.t) + '</b><small>' + eh(c.s || '') + '</small></div>'; }).join('');
          }).join('') + '</div>';
      }
      return '<div class="vblock">' + h + body + (b.note ? '<div class="vnote">' + eh(b.note) + '</div>' : '') + '</div>';
    }).join('');
  }
  function blocksText(blocks) { return JSON.stringify(blocks.map(function (b) { return Object.assign({}, b, { svg: undefined }); })).replace(/[{}\[\]":,]|\b(type|rows|cols|cells|label|key|ex|sub|note|h|t|s|c)\b/g, ' ').toLowerCase(); }
  function blocksPlain(bl) { var out = []; (function w(x, k) { if (typeof x === 'string') { if (k !== 'c' && k !== 'type' && k !== 'svg' && k !== 'n') out.push(x); } else if (Array.isArray(x)) x.forEach(function (y) { w(y, k); }); else if (x && typeof x === 'object') Object.keys(x).forEach(function (kk) { w(x[kk], kk); }); })(bl, ''); return out.join(' · '); }
  function hkey(s, ri) { return s.title + '||' + ri; }
  function hiParse(k) {
    var j = k.lastIndexOf('||'); if (j < 0) return null;
    var title = k.slice(0, j), ri = +k.slice(j + 2), arr = D.schemi || [];
    for (var i = 0; i < arr.length; i++) if (arr[i].title === title) return arr[i].rows && arr[i].rows[ri] ? { i: i, ri: ri } : null;
    return null;
  }
  function hiCount() { var n = 0; schemaHi.forEach(function (k) { if (hiParse(k)) n++; }); return n; }
  function hiView() {
    var by = {};
    schemaHi.forEach(function (k) { var p = hiParse(k); if (p) (by[p.i] = by[p.i] || []).push(p.ri); });
    var ids = Object.keys(by).map(Number).sort(function (a, b) { return a - b; });
    if (!ids.length) return '<div class="empty">Nessuna frase evidenziata.<br>Negli Schemi tocca una riga di una tabella: si colora di giallo e la ritrovi qui.</div>';
    return '<div class="lnote">Tocca una riga per togliere l\'evidenziazione (sparisce quando riapri questa pagina).</div><button class="bigbtn alt" data-act="scrbulk" data-arg="all">＋ Aggiungi le frasi evidenziate a un discorso</button>' + ids.map(function (i) {
      var s = D.schemi[i];
      var head = '<tr>' + s.cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr>';
      var rows = by[i].sort(function (a, b) { return a - b; }).map(function (ri) {
        return '<tr class="hi" data-act="schemarow" data-arg="' + esc(hkey(s, ri)).replace(/"/g, '&quot;') + '">' + s.rows[ri].map(function (c) {
          var parts = String(c).split('\n'), ex = parts.length > 1 ? '<div class="cex">' + esc(parts.slice(1).join(' ')) + '</div>' : '';
          return '<td>' + esc(parts[0]) + ex + '</td>';
        }).join('') + '</tr>';
      }).join('');
      return '<div class="hgroup">' + esc(s.title) + '</div><div class="tablewrap"><table class="scheme"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>';
    }).join('');
  }
  var schCat = load('schCat', 'Tutti'), schOrd = load('schOrd', 'orig');
  var SCH_CATS = ['Tutti', 'Evidenziate', 'Promemoria', 'Grammatica', 'Tempi', 'Esercizi'];
  var CONV_CATS = ['Tutti', 'Conversazione', 'Viaggio', 'Persone', 'Archivio chat'];
  var accOn = load('accOn', true);
  var schScope = 'gram', convCat = 'Tutti', testiTab = 'racc';
  function isConv(title) { return /^(Conversazione|Archivio chat|Viaggio|Con )/.test(title); }
  if (SCH_CATS.indexOf(schCat) < 0) schCat = 'Tutti';
  function schemaCat(title) {
    if (/^Promemoria/.test(title)) return 'Promemoria';
    if (/^Conversazione/.test(title)) return 'Conversazione';
    if (/^Archivio chat/.test(title)) return 'Archivio chat';
    if (/^Con /.test(title)) return 'Persone';
    if (/^Viaggio/.test(title)) return 'Viaggio';
    if (/^(Esercizio|Pensare semplice)/.test(title)) return 'Esercizi';
    if (/^(Tempi|Mappa dei tempi|Present Perfect|Passivo|Essere|Avere —|Have got|Soon to be)/.test(title)) return 'Tempi';
    return 'Grammatica';
  }
  var TC = ['b', 'g', 'o', 'p', 't', 'y'];
  function colCls(cols) {
    return cols.map(function (c, i) {
      var h = String(c).toLowerCase();
      if (/sbagliat|tentativ|errore|non dire|^no\b/.test(h)) return 'r';
      if (/corrett|giust|si dice|^ok\b/.test(h)) return 'g';
      if (/perch|regola|nota|spiegaz|uso|quando/.test(h)) return 'o';
      if (/tradu|italiano/.test(h)) return 'b';
      if (/frasi|esempi|inglese/.test(h)) return 'g';
      return TC[i % TC.length];
    });
  }
  function schCls(title) { return 'cat-' + schemaCat(title).toLowerCase().replace(/[^a-z]/g, ''); }
  function schemaIdx(prefix) { var p = prefix.toLowerCase(), r = -1; (D.schemi || []).forEach(function (s, i) { if (r < 0 && s.title.toLowerCase().indexOf(p) === 0) r = i; }); return r; }
  function openSchemaByTitle(prefix) {
    var i = schemaIdx(prefix); if (i < 0) { toast('Schema non trovato'); return; }
    openSchemi.add(i);
    if (isConv(D.schemi[i].title)) { testiTab = 'conv'; convCat = 'Tutti'; go('racconti'); }
    else { schCat = 'Tutti'; save('schCat', schCat); go('schemi'); }
    setTimeout(function () { var c = document.querySelector('.schemecard[data-schema="' + i + '"]'); if (c) c.scrollIntoView({ block: 'start' }); }, 60);
  }
  function azKey(s) { return s.replace(/^[^A-Za-z0-9À-ÿ]+/, ''); }
  var skipConv = false;
  function schemiBody(term, raw) {
    var t = (term || '').toLowerCase().trim(); if (!raw) snipTerm = t;
    var conv = !raw && schScope === 'conv', cats = conv ? CONV_CATS : SCH_CATS, cur = conv ? convCat : schCat;
    var counts = {}, nAll = 0; (D.schemi || []).forEach(function (s) { if (!raw && isConv(s.title) !== conv) return; nAll++; var c = schemaCat(s.title); counts[c] = (counts[c] || 0) + 1; });
    var chipbar = raw ? '' : '<div class="chips"><button class="chip2 ' + (schOrd === 'az' ? 'on' : '') + '" data-act="schord">🔤 A–Z</button>' + cats.map(function (c) {
      var n = c === 'Tutti' ? nAll : c === 'Evidenziate' ? hiCount() : (counts[c] || 0);
      return '<button class="chip2 ' + (cur === c ? 'on' : '') + '" data-act="schcat" data-arg="' + c + '">' + c + ' (' + n + ')</button>';
    }).join('') + '</div>';
    if (!raw && !t && cur === 'Evidenziate') return chipbar + hiView();
    var cardOf = function (s, i) {
      if (!raw && isConv(s.title) !== conv) return '';
      if (raw && skipConv && isConv(s.title)) return '';
      if (!raw && !t && cur !== 'Tutti' && schemaCat(s.title) !== cur) return '';
      if (s.blocks) {
        if (t && !sm(s.title, t) && !sm(blocksText(s.blocks), t)) return '';
        var op = openSchemi.has(i);
        var snB = (t && !op && s.title.toLowerCase().indexOf(t) < 0) ? snippet(blocksPlain(s.blocks), t) : '';
        return '<div class="schemecard ' + schCls(s.title) + (op ? ' open' : '') + '" data-schema="' + i + '">' +
          '<div class="shead" data-act="schema" data-arg="' + i + '"><span class="schemetitle">' + esc(s.title) + (snB ? '<span class="cdesc snip">' + esc(snB) + '</span>' : '') + '</span><span class="chev">›</span></div>' +
          '<div class="sbody"><div class="vwrap">' + blocksHtml(s.blocks) + '</div>' + (s.note ? '<div class="schemenote">' + eh(s.note) + '</div>' : '') + noteBlock('s:' + s.title) + '</div></div>';
      }
      var titleHit = t && sm(s.title, t);
      var hideT = /tentativo/i.test(s.cols[0] || '');
      var dcols = hideT ? s.cols.slice(1) : s.cols;
      var cc = colCls(dcols);
      var head = '<tr>' + dcols.map(function (c, ci) { return '<th class="tc-' + cc[ci] + '">' + esc(c) + '</th>'; }).join('') + '<th class="scrth"></th></tr>';
      var shown = 0;
      var rows = s.rows.map(function (r, ri) {
        if (String(r[0]).charAt(0) === '§') { return (t && !titleHit) ? '' : '<tr class="sechead"><td colspan="' + (dcols.length + 1) + '">' + esc(String(r[0]).slice(1).trim()) + '</td></tr>'; }
        if (t && !titleHit && !sm(r.join(' '), t)) return '';
        shown++;
        var key = hkey(s, ri), hi = schemaHi.has(key);
        var attempt = hideT ? String(r[0]) : '', rr = hideT ? r.slice(1) : r;
        return '<tr class="' + (hi ? 'hi' : '') + '" data-act="schemarow" data-arg="' + esc(key).replace(/"/g, '&quot;') + '">' + rr.map(function (c, ci) {
          var parts = String(c).split('\n');
          var ex = parts.length > 1 ? '<div class="cex">' + eh(parts.slice(1).join(' ')) + '</div>' : '';
          var tn = (hideT && ci === 0) ? '<div class="tent"><b>✗ Il mio tentativo:</b> ' + esc(attempt) + '</div>' : '';
          var accH = '';
          if (ci === 0 && accOn && D.accenti && isConv(s.title)) { var ac = D.accenti[hkey(s, ri)]; if (ac) accH = '<div class="acc">' + (ac.a ? '<div class="acca">🔤 ' + esc(ac.a) + '</div>' : '') + (ac.w ? '<div class="accw">⚠ ' + ac.w.map(function (x) { return '<b>' + esc(x[0]) + '</b> /' + esc(x[1]) + '/'; }).join(' · ') + '</div>' : '') + '</div>'; }
          return '<td class="tc-' + cc[ci] + '">' + tn + eh(parts[0]) + accH + ex + '</td>';
        }).join('') + '<td class="scrtd">' + (hideT ? '<button class="tentbtn" data-act="tent" aria-label="Mostra il mio tentativo">✗</button>' : '') + '<button class="scradd" data-act="scradd" data-arg="' + esc(key).replace(/"/g, '&quot;') + '" aria-label="Aggiungi a un discorso">＋</button></td></tr>';
      }).join('');
      if (t && !shown && !(s.note && sm(s.note, t))) return '';
      var open = openSchemi.has(i); // durante la ricerca le card restano chiuse, con un frammento di testo
      var snT = (t && !open && !titleHit) ? snippet(s.rows.filter(function (r) { return String(r[0]).charAt(0) !== '§'; }).map(function (r) { return r.join(' · '); }).join(' | ') + ' ' + (s.note || ''), t) : '';
      return '<div class="schemecard ' + schCls(s.title) + (open ? ' open' : '') + '" data-schema="' + i + '">' +
        '<div class="shead" data-act="schema" data-arg="' + i + '"><span class="schemetitle">' + esc(s.title) + (snT ? '<span class="cdesc snip">' + esc(snT) + '</span>' : '') + '</span><span class="chev">›</span></div>' +
        '<div class="sbody"><div class="tablewrap"><table class="scheme"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' +
        '<button class="lmini scrbulk" data-act="scrbulk" data-arg="' + i + '">＋ Aggiungi le righe evidenziate di questa card a un discorso</button>' +
        (s.note ? '<div class="schemenote">' + eh(s.note) + '</div>' : '') + noteBlock('s:' + s.title) +
        '</div></div>';
    };
    var ord = (D.schemi || []).map(function (s, i) { return i; }), lastL = '';
    if (!raw && schOrd === 'az') ord.sort(function (a, b) { return azKey(D.schemi[a].title).localeCompare(azKey(D.schemi[b].title), 'it', { numeric: true, sensitivity: 'base' }); });
    var list = ord.map(function (i) {
      var h = cardOf(D.schemi[i], i); if (!h) return '';
      if (raw || schOrd !== 'az') return h;
      var L = (azKey(D.schemi[i].title).charAt(0) || '#').toUpperCase(); if (!/[A-Z]/.test(L)) L = '#';
      var hd = L !== lastL ? '<div class="azhead">' + L + '</div>' : ''; lastL = L;
      return hd + h;
    }).join('');
    return chipbar + (list || '<div class="empty">' + (t ? 'Nessun risultato.' : 'Nessuno schema ancora.') + '</div>');
  }
  function schemiScreen() {
    schScope = 'gram';
    return listScreen('Schemi', 'Cerca una frase o un argomento…', schemiBody, true);
  }

  /* ---------- tempi verbali (schema di costruzione, attivo/passivo) ---------- */
  var openTempi = new Set();
  function tempoBlock(label, costr, en, it) {
    if (!en) return '';
    return '<div class="tempoblock"><div class="tempolabel">' + label + '</div>' +
      (costr ? '<div class="schemenote" style="margin:2px 0 6px">' + esc(costr) + '</div>' : '') +
      '<div class="tempoex"><span class="en">' + esc(en) + '</span><span class="it">' + esc(it) + '</span></div></div>';
  }
  function tempiScreen() {
    var list = (D.tempi || []).map(function (t, i) {
      var open = openTempi.has(i);
      var body = (t.quando ? '<div class="schemenote" style="margin:0 2px 12px">' + esc(t.quando) + '</div>' : '') +
        tempoBlock('Attivo', t.costrAttiva, t.attivoEn, t.attivoIt) +
        tempoBlock('Attivo — negativo', t.costrNegAtt, t.negAttEn, t.negAttIt) +
        (t.passivoEn ? tempoBlock('Passivo', t.costrPassiva, t.passivoEn, t.passivoIt) +
          tempoBlock('Passivo — negativo', t.costrNegPas, t.negPasEn, t.negPasIt) :
          '<div class="tempoblock"><div class="tempolabel">Passivo</div><div class="schemenote" style="margin:2px 0 0">' + esc(t.notaPassiva || 'Forma passiva non comune per questo tempo.') + '</div></div>');
      return '<div class="schemecard' + (open ? ' open' : '') + '" data-tempo="' + i + '">' +
        '<div class="shead" data-act="tempo" data-arg="' + i + '"><span class="schemetitle">' + esc(t.tense) + '</span><span class="chev">›</span></div>' +
        '<div class="sbody">' + body + '</div></div>';
    }).join('') || '<div class="empty">Nessun tempo verbale ancora.</div>';
    return topBar('Tempi verbali', 'home') + '<main class="fade">' + list + '</main>';
  }

  /* ---------- flashcard ---------- */
  var card = null, revealed = false;
  // mazzo flashcard = TUTTO ciò che hai incontrato: vocaboli + modi di dire + espressioni delle canzoni
  var flashDeck = load('flashDeck', 'all'); // 'all' | 'voc' | 'phr' | 'pv'
  function flashPool() {
    var a = [];
    D.vocab.forEach(function (d, i) { a.push({ id: 'v' + i, en: d.en, it: d.it, pr: vsplit(d.extra).pr.replace(/^⚠\s*/, ''), ty: 'voc' }); });
    D.idiomi.forEach(function (d, i) { a.push({ id: 'i' + i, en: d.en, it: d.it, pr: '', ty: 'phr' }); });
    D.canzoni.forEach(function (s, si) { s.items.forEach(function (d, ii) { a.push({ id: 's' + si + '_' + ii, en: d.en, it: d.it, pr: '', ty: 'phr' }); }); });
    if (D.phrasal) D.phrasal.forEach(function (d, i) { a.push({ id: 'p' + i, en: d.pv, it: d.it + ' (= ' + d.eq + ', ' + d.sep + ')', pr: '', ty: 'pv' }); });
    return a;
  }
  function deckPool() {
    var all = flashPool();
    if (flashDeck === 'voc') return all.filter(function (x) { return x.ty === 'voc'; });
    if (flashDeck === 'phr') return all.filter(function (x) { return x.ty === 'phr'; });
    if (flashDeck === 'pv') return all.filter(function (x) { return x.ty === 'pv'; });
    return all;
  }
  function pickCard() {
    var all = deckPool();
    var prev = card ? card.id : null;
    // le carte "da ripassare" compaiono più spesso (x3), ma si avanza SEMPRE a una carta diversa
    var weighted = [];
    all.forEach(function (x) { weighted.push(x); if (review.has(x.id)) { weighted.push(x); weighted.push(x); } });
    var pool = weighted.filter(function (x) { return x.id !== prev; });
    if (!pool.length) pool = all;
    card = pool[Math.floor(Math.random() * pool.length)];
    revealed = false;
  }
  function flashScreen() {
    if (!card) pickCard();
    var word = esc(card.en.replace(/\(.*?\)/g, ''));
    var seg = '<div class="fseg">' +
      '<button class="' + (flashDeck === 'all' ? 'on' : '') + '" data-act="deck" data-arg="all">Tutto</button>' +
      '<button class="' + (flashDeck === 'voc' ? 'on' : '') + '" data-act="deck" data-arg="voc">Vocaboli</button>' +
      '<button class="' + (flashDeck === 'phr' ? 'on' : '') + '" data-act="deck" data-arg="phr">Frasi</button>' +
      '<button class="' + (flashDeck === 'pv' ? 'on' : '') + '" data-act="deck" data-arg="pv">Phrasal</button></div>';
    var body = '<div class="flashwrap"><div class="flash" data-act="reveal">' +
      '<div class="fw">' + esc(card.en) + '</div>' + (card.pr ? '<div class="fpr">/' + esc(card.pr) + '/</div>' : '') +
      (revealed ? '<div class="fa">' + esc(card.it) + '</div>' : '<div class="hint">tocca per vedere la traduzione</div>') + '</div>' +
      '<button class="fspk" data-act="speak" data-arg="' + word + '">' + IC.speaker + '<span>Ascolta</span></button>' +
      (revealed ? '<div class="fbtns"><button class="again" data-act="again">↺ Ripassa</button><button class="know" data-act="know">✓ Conosciuta</button></div>' : '') +
      '<div class="fcount">' + deckPool().length + ' carte' + (review.size ? ' · ' + review.size + ' da ripassare (più frequenti)' : '') + '</div></div>';
    return topBar('Flashcard') + '<main>' + seg + body + '</main>';
  }


  /* ---------- Allenamento tempi ---------- */
  var alMode = 'f', alCur = null, alOnlyErr = false, alSeen = {};
  function alStat() { return load('allenaStat', { n: 0, ok: 0, err: {} }); }
  function alPick() {
    var A = D.allena; if (!A) return null;
    var st = alStat(), pool = [];
    if (alMode === 'd') pool = (A.D || []).map(function (x, i) { return { k: 'd' + i, x: x }; });
    else if (alMode === 'a') pool = (A.Q || []).map(function (x, i) { return { k: 'q' + i, x: x }; });
    else if (alMode === 's') pool = A.S.map(function (x, i) { return { k: 's' + i, x: x }; });
    else pool = A.I.map(function (x, i) { return { k: 'i' + i, x: x }; });
    if (alOnlyErr) { var e = pool.filter(function (p) { return st.err[p.k]; }); if (e.length) pool = e; }
    var fresh = pool.filter(function (p) { return !alSeen[p.k]; });
    if (!fresh.length) { alSeen = {}; fresh = pool; }
    var errs = fresh.filter(function (p) { return st.err[p.k]; });
    var c = (errs.length && Math.random() < 0.5) ? errs : fresh;
    var p = c[Math.floor(Math.random() * c.length)]; alSeen[p.k] = 1; return p;
  }
  function alOpts(id, sel) {
    var A = D.allena, h = '<option value="">— scegli —</option>';
    return '<select id="' + id + '" class="alsel">' + h + (id === 'al-t' ? A.T.map(function (t) { return '<option value="' + t.id + '">' + esc(t.n) + '</option>'; }).join('') : A.M.map(function (m) { return '<option value="' + m.id + '">' + esc(m.n) + '</option>'; }).join('')) + '</select>';
  }
  function alNorm(w) {
    w = w.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9']/g, '');
    if (!w) return [];
    var sp = { "won't": ['will', 'not'], "can't": ['can', 'not'], "cannot": ['can', 'not'], "i'm": ['i', 'am'], "i've": ['i', 'have'], "i'll": ['i', 'will'], "i'd": ['i', 'would'], "it's": ['it', 'is'], "that's": ['that', 'is'], "he's": ['he', 'is'], "she's": ['she', 'is'], "we've": ['we', 'have'], "you've": ['you', 'have'], "they've": ['they', 'have'], "we're": ['we', 'are'], "you're": ['you', 'are'], "they're": ['they', 'are'], "he'll": ['he', 'will'], "she'll": ['she', 'will'], "we'll": ['we', 'will'], "you'll": ['you', 'will'] };
    if (sp[w]) return sp[w];
    if (/n't$/.test(w)) return [w.slice(0, -3), 'not'];
    return [w];
  }
  function alToks(str) {
    var out = [];
    (str || '').split(/\s+/).forEach(function (w, wi) { alNorm(w).forEach(function (t) { out.push({ t: t, w: wi }); }); });
    return out;
  }
  function alDiff(user, ref) {
    var a = alToks(user), b = alToks(ref), n = a.length, m = b.length, L = [], i, j;
    for (i = 0; i <= n; i++) { L[i] = []; for (j = 0; j <= m; j++) L[i][j] = 0; }
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) L[i][j] = a[i].t === b[j].t ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var bad = {}, ok = {}; i = 0; j = 0;
    while (i < n && j < m) { if (a[i].t === b[j].t) { ok[a[i].w] = 1; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) { bad[a[i].w] = 1; i++; } else j++; }
    while (i < n) { bad[a[i].w] = 1; i++; }
    var words = (user || '').split(/\s+/).filter(Boolean);
    var missing = m - (function () { var c = 0; i = 0; j = 0; while (i < n && j < m) { if (a[i].t === b[j].t) { c++; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; } return c; })();
    return { html: words.map(function (w, k) { return bad[k] ? '<span class="bad">' + esc(w) + '</span>' : esc(w); }).join(' '), nbad: Object.keys(bad).length, missing: missing };
  }
  function alName(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].n; return id; }
  function alHi(en, sp) {
    var h = esc(en); if (!sp) return h;
    sp.split(/ \/ | · /).forEach(function (w) { w = w.replace(/\s*\(.*\)/, '').replace(/…/g, ''); if (w.length > 1) { var r = new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'i'); h = h.replace(r, '<mark class="magic">$1</mark>'); } });
    return h;
  }
  function alCard() {
    var A = D.allena; if (!A) return '<div class="note">Dati non disponibili.</div>';
    if (!alCur) alCur = alPick(); var c = alCur, x = c.x, st = alStat();
    if (alMode === 'a' || alMode === 'd') return '<div class="card alcard"><div class="alq">' + (alMode === 'd' && x.q.indexOf('Davanti') !== 0 && x.q.indexOf('Quando') !== 0 ? '👂 ' : '') + esc(x.q) + '</div><div class="alhint">' + (alMode === 'd' && x.q.indexOf('Davanti') !== 0 && x.q.indexOf('Quando') !== 0 ? 'Leggi come suona (MAIUSCOLO = forte): che frase è?' : 'Tocca la risposta giusta.') + '</div>' + x.o.map(function (o, i) { return '<button class="aloptb" data-act="al-opt" data-arg="' + i + '">' + String.fromCharCode(65 + i) + ') ' + esc(o) + '</button>'; }).join('') + '<div id="alres"></div><div class="cbtns"><button class="cbtn next" data-act="al-next">Prossima →</button></div></div>';
    var q = '';
    if (alMode === 'f') q = '<div class="alq">' + esc(x.en) + '</div><div class="alhint">Che tempo è e perché?</div>';
    else if (alMode === 's') q = '<div class="alq"><mark class="magic">' + esc(x.w) + '</mark></div><div class="alhint">' + esc(x.g) + ' — a quale tempo ti fa pensare?</div>';
    else q = '<div class="alq">' + esc(x.it) + '</div><div class="alhint">Scegli il tempo e il motivo, poi scrivi la frase in inglese.</div>';
    return '<div class="card alcard">' + q +
      '<label class="allab">Tempo</label>' + alOpts('al-t') + '<label class="allab">Motivo</label>' + alOpts('al-m') +
      (alMode === 'f' ? '<label class="allab">Con le tue parole (facoltativo)</label><textarea id="al-w" class="compose alta" placeholder="es. abitudine, parola spia: three times a week"></textarea>' : '') +
      (alMode === 't' ? '<label class="allab">La tua frase in inglese</label><textarea id="al-s" class="compose alta" placeholder="Scrivi la frase…"></textarea>' : '') +
      '<div class="cbtns"><button class="cbtn check" data-act="al-check">Controlla</button><button class="cbtn save" data-act="al-show">Mostra</button><button class="cbtn next" data-act="al-next">Prossima →</button></div>' +
      '<div id="alres"></div></div>';
  }
  function alScreen() {
    var st = alStat(), ne = Object.keys(st.err).length;
    var tabs = [['f', 'Frase → motivo'], ['s', 'Parola magica'], ['t', 'Italiano → frase'], ['a', '🔊 Accento'], ['d', '👂 Cosa senti?']].map(function (m) { return '<button class="chip2' + (alMode === m[0] ? ' on' : '') + '" data-act="al-mode" data-arg="' + m[0] + '">' + m[1] + '</button>'; }).join('');
    return topBar('Allenamento tempi', 'home') + '<main class="fade"><div class="chips wchips">' + tabs + '</div>' +
      '<div class="alstat">✓ ' + st.ok + ' su ' + st.n + ' · da ripassare: ' + ne + ' <button class="chip2' + (alOnlyErr ? ' on' : '') + '" data-act="al-only">solo errori</button>' + (st.n ? ' <button class="chip2" data-act="al-reset">azzera</button>' : '') + '</div>' +
      '<div id="alwrap">' + alCard() + '</div></main>';
  }
  function alCheck() {
    var A = D.allena, c = alCur; if (!c) return; var x = c.x, tv = (document.getElementById('al-t') || {}).value, mv = (document.getElementById('al-m') || {}).value;
    var out = '', ok = false, tOk, mOk;
    if (alMode === 's') { tOk = x.t.indexOf(tv) > -1; mOk = mv === x.m; }
    else { tOk = tv === x.t; mOk = mv === x.m; }
    var tn = alMode === 's' ? x.t.map(function (i) { return alName(A.T, i); }).join(' / ') : alName(A.T, x.t), mn = alName(A.M, x.m);
    if (!tv && !mv && alMode !== 't') { document.getElementById('alres').innerHTML = '<div class="hint2">Scegli almeno il tempo e il motivo.</div>'; return; }
    var all = tOk && mOk, tx = null;
    out += '<div class="alr ' + (tOk ? 'ok' : 'no') + '">' + (tOk ? '✓' : '✗') + ' Tempo' + (tOk ? '' : ': controlla il tempo') + '</div>';
    out += '<div class="alr ' + (mOk ? 'ok' : 'no') + '">' + (mOk ? '✓' : '✗') + ' Motivo' + (mOk ? '' : ': controlla il motivo') + '</div>';
    if (alMode === 't') {
      var us = (document.getElementById('al-s') || {}).value || '';
      if (!us.trim()) out += '<div class="hint2">Scrivi anche la frase in inglese.</div>';
      else { var df = alDiff(us, x.en); tx = df.nbad === 0 && df.missing === 0;
        out += '<div class="alr ' + (tx ? 'ok' : 'no') + '">' + (tx ? '✓' : '✗') + ' Frase: ' + df.html + (tx ? '' : '<div class="alnote">Controlla le parole in rosso' + (df.missing > 0 ? (df.nbad ? ' e ciò che manca' : ': manca qualcosa') : '') + ' (la correzione non è mostrata: provane un\'altra, o tocca «Mostra»).</div>') + '</div>'; all = all && tx; }
    }
    var t = alStat(); t.n++; if (all) t.ok++; if (all) delete t.err[c.k]; else t.err[c.k] = 1; save('allenaStat', t);
    out += '<div class="alwhy">' + (all ? '👏 ' : '') + esc(alMode === 's' ? x.why : x.why) + '</div>';
    document.getElementById('alres').innerHTML = out;
    var s2 = document.querySelector('.alstat'); if (s2) s2.firstChild.nodeValue = '✓ ' + t.ok + ' su ' + t.n + ' · da ripassare: ' + Object.keys(t.err).length + ' ';
  }
  function alShow() {
    var A = D.allena, c = alCur; if (!c) return; var x = c.x, tn = alMode === 's' ? x.t.map(function (i) { return alName(A.T, i); }).join(' / ') : alName(A.T, x.t);
    var f = alMode === 's' ? '' : (function () { for (var i = 0; i < A.T.length; i++) if (A.T[i].id === x.t) return A.T[i].f; return ''; })();
    var h = alMode === 's' ? '' : '<div class="alr">' + alHi(x.en, x.sp) + '</div><div class="alnote">' + esc(x.it) + '</div>';
    document.getElementById('alres').innerHTML = h + '<div class="alr"><b>' + esc(tn) + '</b>' + (f ? ' <span class="alf">' + esc(f) + '</span>' : '') + '<br>Motivo: ' + esc(alName(A.M, x.m)) + '</div><div class="alwhy">' + esc(x.why) + '</div>';
  }

  /* ---------- Ripasso errori (dal Promemoria) ---------- */
  var erCur = null, erShown = false, erOnlyRev = false, erSeen = {};
  function erStat() { return load('errStat', { ok: {}, rev: {} }); }
  function erPool() {
    var P = (D.schemi && D.schemi[0] && D.schemi[0].rows) || [], sec = '', out = [];
    P.forEach(function (r) { if (r[0].indexOf('§') === 0) { sec = r[0].replace(/^§\s*/, ''); return; } if (r[1]) out.push({ k: r[0], w: r[0], r: r[1], y: r[2] || '', s: sec }); });
    return out;
  }
  function erPick() {
    var pool = erPool(), st = erStat(); if (!pool.length) return null;
    if (erOnlyRev) { var rv = pool.filter(function (p) { return st.rev[p.k]; }); if (rv.length) pool = rv; }
    var fresh = pool.filter(function (p) { return !erSeen[p.k]; });
    if (!fresh.length) { erSeen = {}; fresh = pool; }
    var rv2 = fresh.filter(function (p) { return st.rev[p.k]; });
    var c = (rv2.length && Math.random() < 0.5) ? rv2 : fresh;
    var p = c[Math.floor(Math.random() * c.length)]; erSeen[p.k] = 1; return p;
  }
  function erCard() {
    if (!erCur) erCur = erPick(); var c = erCur; if (!c) return '<div class="note">Nessun errore disponibile.</div>';
    return '<div class="card alcard"><div class="alhint">' + esc(c.s) + '</div>' +
      '<div class="alq"><span class="bad">✗ ' + esc(c.w) + '</span></div>' +
      '<div class="alhint">Come si scrive giusto? Pensaci, poi tocca «Mostra».</div>' +
      '<div class="cbtns"><button class="cbtn check" data-act="er-show">Mostra</button><button class="cbtn next" data-act="er-next">Prossimo →</button></div>' +
      '<div id="erres"></div></div>';
  }
  function erScreen() {
    var st = erStat(), n = erPool().length, ok = Object.keys(st.ok).length, rv = Object.keys(st.rev).length;
    return topBar('Ripasso errori', 'home') + '<main class="fade"><div class="alstat">Dal Promemoria · ' + n + ' errori · lo sapevo: ' + ok + ' · da rivedere: ' + rv + ' <button class="chip2' + (erOnlyRev ? ' on' : '') + '" data-act="er-only">solo da rivedere</button>' + (ok + rv ? ' <button class="chip2" data-act="er-reset">azzera</button>' : '') + '</div><div id="erwrap">' + erCard() + '</div></main>';
  }

  /* ---------- Frase del giorno (componi) ---------- */
  var composePrompt = null;
  function pickCompose() { var p = flashPool(); composePrompt = p[Math.floor(Math.random() * p.length)]; }
  function componiScreen() {
    if (!composePrompt) pickCompose();
    var c = composePrompt, word = esc(c.en.replace(/\(.*?\)/g, ''));
    var saved = load('composed', []);
    return topBar('Frase del giorno') + '<main class="fade">' +
      '<div class="prompt">' +
      '<div class="pl">Scrivi una frase usando:</div>' +
      '<div class="pw">' + esc(c.en) + '</div>' + (c.pr ? '<div class="fpr">/' + esc(c.pr) + '/</div>' : '') +
      '<div class="pt">' + esc(c.it) + '</div>' +
      '<button class="fspk" data-act="speak" data-arg="' + word + '">' + IC.speaker + '<span>Ascolta</span></button>' +
      '</div>' +
      '<textarea id="compose" class="compose" placeholder="Scrivi qui la tua frase in inglese…"></textarea>' +
      '<div class="cbtns"><button class="cbtn check" data-act="compose-check">Controlla</button><button class="cbtn save" data-act="compose-save">Salva</button><button class="cbtn next" data-act="compose-next">Prossima →</button></div>' +
      '<div id="hints"></div>' +
      '<div class="savedlink" data-act="go" data-arg="composed">Le tue frasi salvate (' + saved.length + ') ›</div>' +
      '</main>';
  }
  // Controllo offline: riconosce SOLO gli errori tipici, non tutto.
  function checkSentence(t) {
    var h = [], s = ' ' + t.toLowerCase().replace(/[’]/g, "'") + ' ';
    if (/(go|goes|going|went|come|comes|coming|came|return|returns|returned|get|gets|getting|got|arrive|arrives|arrived)\s+(back\s+)?at\s+home/.test(s)) h.push('“home” col movimento va senza preposizione: return home, get home (non “at home”).');
    if (/keen on to/.test(s)) h.push('“keen on” + -ing (keen on drinking) oppure “keen to” + verbo (keen to drink).');
    if (/\b(don't|doesn't|didn't|can't|won't|isn't|aren't|haven't|hasn't|not)\b[^.!?]*\b(no|nothing|never|nobody|nowhere|none)\b/.test(s)) h.push('Doppia negazione: in inglese si usa UNA sola negazione.');
    if (/check(ed|ing)? out\s+(my\s+)?(e-?mail|mail|inbox)/.test(s)) h.push('Si dice “check my email”, non “check out”.');
    if (/\b(informations|advices|peoples|furnitures|homeworks|breads)\b/.test(s)) h.push('Nome non numerabile → niente plurale (information, advice, people…).');
    if (/\bmore\s+(big|small|old|new|tall|short|fast|slow|hot|cold|nice|easy|young|long|high|low|cheap)\b/.test(s)) h.push('Aggettivo corto → forma in -er (bigger), non “more big”.');
    if (/\bthe most\s+(big|small|old|new|tall|short|fast|slow|hot|cold|nice|easy|young|long|high|low|cheap)\b/.test(s)) h.push('Superlativo corto → the …-est (the biggest), non “the most big”.');
    if (/\bgift(s|ed)?\s+(me|him|her|them|us|a |an |the )/.test(s)) h.push('Come verbo si usa “give” (he gives her…), non “gift”.');
    if (/\beveryday\b/.test(s)) h.push('“everyday” = quotidiano (aggettivo); “ogni giorno” = every day (staccato).');
    if (/\ba\s+[aeiou]/.test(s)) h.push('Prima di un suono vocalico va “an” (an apple, an hour).');
    if (/\bmuch\s+(cars|people|friends|books|things|dogs|cats|children|apples|words|days|years|houses)\b/.test(s)) h.push('Con i numerabili plurali si usa “many”, non “much”.');
    if (/\b(he|she|it)\s+don't\b/.test(s)) h.push('Terza persona: doesn’t (non “don’t”): he/she/it doesn’t.');
    if (/\bi'm keen\b[^.]*\bto\b/.test(s) && !/keen to /.test(s)) { /* già coperto sopra */ }
    // --- controlli aggiunti dal Promemoria (i tuoi errori ricorrenti) ---
    var ADJ_AFTER_DO = 'happy|sad|ready|hungry|tired|confident|sure|afraid|angry|nervous|okay|fine|well|late|early|busy|free|available|worried|excited|bored|scared|proud|ashamed|jealous|lonely|calm|comfortable';
    if (new RegExp('\\b(doesn\'t|don\'t)\\s+(very\\s+)?(' + ADJ_AFTER_DO + ')\\b').test(s)) h.push('Con un aggettivo dopo, serve il verbo essere (isn’t/aren’t), non doesn’t/don’t: she isn’t happy, non she doesn’t happy.');
    if (/\bwhen\s+(only\s+)?\w+\s+(minutes?|hours?|days?|weeks?|seconds?)\s+left\b/.test(s)) h.push('“When” vuole soggetto + verbo (when only five minutes are left); per ambientare una situazione senza verbo usa “with” (with only five minutes left).');
    if (/\bconfident\s+to\s+[a-z]+/.test(s)) h.push('Dopo “confident” si usa about/in + -ing (confident about speaking), non “confident to” + verbo.');
    var VERB_S = 'speaks|goes|does|says|comes|gives|takes|makes|sees|knows|wants|needs|tries|helps|thinks|works|starts|stops|decides|leaves|writes|reads|plays|watches|listens|studies|stays|talks|walks|runs|sits|eats|drinks';
    if (new RegExp('\\blet\\s+(him|her|them|someone|somebody|me|us)\\s+(else\\s+)?(' + VERB_S + ')\\b').test(s)) h.push('Dopo “let” + persona il verbo va alla forma base, senza -s: let her speak, non let her speaks.');
    if (/\b(listen to|watch|hear)\s+(him|her|them|someone|somebody|me|us|it)\s+to\s+[a-z]+/.test(s)) h.push('Dopo i verbi di percezione (listen to, watch, hear) + persona, il verbo va alla forma base, senza “to”: listen to her talk, non listen to her to talk.');
    if (/\bso that\b(\s+\w+){0,2}\s+to\s+[a-z]+/.test(s)) h.push('Per un risultato non voluto/ironico (“per poi…”) usa “only to” + infinito, non “so that” (che indica uno scopo voluto): I study, only to forget everything.');
    // --- controlli aggiunti dai Phrasal verbs: preposizione "to" ridondante dopo un phrasal verb non separabile già completo ---
    // esclusi i phrasal verb dove "…out to", "…on to", "…up to", "…off to" ecc. hanno anche un uso legittimo (rischio falsi positivi)
    var SKIP_EXTRA_TO = ['to work out', 'to carry on', 'to hang out', 'to back down', 'to get up', 'to be off'];
    function verbForms(v) {
      var irr = (D.irregolari || []).find(function (x) { return x.en.replace(/\s*\(.*?\)/, '').trim() === v; });
      var forms = [v];
      if (irr) {
        irr.past.split('/').forEach(function (p) { forms.push(p.replace(/\(.*?\)/, '').trim()); });
        irr.pp.split('/').forEach(function (p) { forms.push(p.replace(/\(.*?\)/, '').trim()); });
      } else if (/[^aeiou]y$/.test(v)) forms.push(v.slice(0, -1) + 'ied');
      else if (/e$/.test(v)) forms.push(v + 'd');
      else forms.push(v + 'ed');
      if (/[^aeiou]y$/.test(v)) forms.push(v.slice(0, -1) + 'ies');
      else if (/(s|sh|ch|x|z|o)$/.test(v)) forms.push(v + 'es');
      else forms.push(v + 's');
      if (/e$/.test(v) && v !== 'be') forms.push(v.slice(0, -1) + 'ing');
      else forms.push(v + 'ing');
      var seen = {}, out = [];
      forms.forEach(function (f) { f = f.trim(); if (f && !seen[f]) { seen[f] = 1; out.push(f); } });
      return out;
    }
    (D.phrasal || []).forEach(function (d) {
      if (d.sep !== 'non separabile' || SKIP_EXTRA_TO.indexOf(d.pv) !== -1) return;
      var base = d.pv.replace(/^to\s+/i, '');
      var parts = base.split(' '), verb = parts[0], rest = parts.slice(1).join(' ');
      var alt = '(' + verbForms(verb).join('|') + ')' + (rest ? '\\s+' + rest : '');
      if (new RegExp('\\b' + alt + '\\s+to\\b').test(s)) h.push('“' + d.pv + '” è già completo così: non serve “to” dopo (' + d.it.split(/[,·]/)[0].trim() + ').');
    });
    // --- controlli aggiunti dallo schema "avere freddo/fame/paura… → to be, non to have" ---
    if (/\b(i|you|we|they)\s+have\s+(cold|hot)\b(?!\s+\w)/.test(s) || /\b(he|she|it)\s+has\s+(cold|hot)\b(?!\s+\w)/.test(s)) h.push('“Avere freddo/caldo” si dice con to be, non to have: I’m cold / I’m hot, non I have cold/hot.');
    if (/\bhave\s+(hungry|thirsty|afraid|sleepy)\b/.test(s) || /\bhas\s+(hungry|thirsty|afraid|sleepy)\b/.test(s)) h.push('“Avere fame/sete/paura/sonno” si dice con to be, non to have: I’m hungry, non I have hungry.');
    if (/\b(i|you|we|they)\s+have\s+\d+\s+years?\b/.test(s) || /\b(he|she|it)\s+has\s+\d+\s+years?\b/.test(s)) h.push('Per l’età si usa to be + numero, non to have: I’m 30 (years old), non I have 30 years.');
    return h;
  }
  function composedScreen() {
    var arr = load('composed', []);
    var body = arr.length ? arr.map(function (x, i) {
      return '<div class="row"><div class="main"><div class="en">' + esc(x.p) + '</div><div class="cs">' + esc(x.s) + '</div><div class="dt">' + esc(x.d || '') + '</div></div><button class="iconbtn" data-act="compose-del" data-arg="' + i + '" aria-label="Elimina">✕</button></div>';
    }).join('') : '<div class="empty">Nessuna frase salvata ancora.<br>Scrivi una frase in “Frase del giorno” e salvala.</div>';
    return topBar('Le tue frasi', 'componi') + '<main class="fade"><p class="note" style="padding:0 4px 4px">Copiale e portamele in chat per la correzione a fondo, o incollale su LanguageTool.</p>' + body + '</main>';
  }

  /* ---------- home ---------- */
  function home() {
    return '<div class="top"><span class="title">Il mio inglese</span><span class="spacer"></span><span style="color:#b0b0b6;font-size:12px;font-weight:600">v143</span></div>' +
      '<div class="search"><input id="q" type="search" placeholder="Cerca ovunque (regole, parole, racconti…)" autocomplete="off"></div>' +
      '<main class="fade" id="body">' + homeBody('') + '</main>';
  }
  var wgroup = '', wOpen = false;
  function linkTitle(l) {
    if (l[0] === 's') { var i = schemaIdx(l[1]); return i < 0 ? null : { t: D.schemi[i].title, a: 'schema:' + l[1] }; }
    var r = D.rules.filter(function (x) { return x.n === l[1]; })[0]; return r ? { t: 'Regola ' + r.n + ' — ' + r.title, a: 'rule:' + r.n } : null;
  }
  var wText = load('wtext', ''), wIt = load('wit', ''), wRes = '';
  function checkExtra(t) {
    var h = [], s = ' ' + t.toLowerCase().replace(/[’]/g, "'") + ' ';
    if (/\bvocal (message|messages|note|notes)\b/.test(s)) h.push('“vocal message” non esiste: si dice voice message(s).');
    if (/\bno one (words?|things?|persons?|people)\b/.test(s)) h.push('“no one” = nessuno (persona). Con le cose: “I can’t remember any words”.');
    if (/\b(if|when) (i|you|we|they|he|she|it) will\b/.test(s)) h.push('Dopo if / when: presente, non will (If I’m free, I’ll write).');
    if (/\bi have been (to|in) [a-z ]+ in (19|20)\d\d\b/.test(s)) h.push('C’è una data → past simple (I went to Rome in 2019).');
    if (/\b(my|the) [a-z ]{3,25} it (looks|sounds|seems|is|was)\b/.test(s)) h.push('Soggetto doppio: tolgo “it” (My English sounds better).');
    if (/\b(it was|it is|it's) (great|good|nice|lovely|fine|bad|amazing),\s+(i|we|he|she|they)\b/.test(s)) h.push('Due frasi complete unite da una virgola: usa punto, and, but o so.');
    if (/\blisten (music|podcasts?|songs?)\b/.test(s)) h.push('listen TO + oggetto (listen to music).');
    if (/\bmore (good|well)\b|\bmore better\b/.test(s)) h.push('Comparativo: better, non more good / more better.');
    return h;
  }
  function checkText(t) {
    var parts = t.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*/g) || [], out = [];
    parts.forEach(function (p) {
      p = p.trim(); if (!p) return;
      var m = checkSentence(p).concat(checkExtra(p)).filter(function (x, i, a) { return a.indexOf(x) === i; });
      out.push({ s: p, m: m });
    });
    return out;
  }
  function wTry() {
    return '<div class="card wtry"><div class="head"><span class="ctitle">✍️ Prova a scrivere</span></div>' +
      '<div class="wtnote">🇮🇹 Da tradurre (promemoria in italiano, resta salvato)</div>' +
      '<textarea id="wit" class="compose wit" placeholder="Cosa devo dire / tradurre…">' + esc(wIt) + '</textarea>' +
      '<div class="wtnote">🇬🇧 Il tuo testo in inglese, poi premi Controlla</div>' +
      '<textarea id="wtext" class="compose" placeholder="Scrivi in inglese…">' + esc(wText) + '</textarea>' +
      '<div class="cbtns"><button class="cbtn check" data-act="wt-check">Controlla</button><button class="cbtn next" data-act="wt-clear">Cancella</button></div>' +
      '<div id="wres">' + wRes + '</div></div>';
  }
  function wtResult() {
    if (!wText.trim()) return '<div class="hint2">Scrivi prima qualcosa.</div>';
    var r = checkText(wText), n = 0;
    var body = r.map(function (x) {
      n += x.m.length;
      return '<div class="wts' + (x.m.length ? ' bad' : ' ok') + '"><div class="wtl">' + (x.m.length ? '✗ ' : '✓ ') + esc(x.s) + '</div>' +
        x.m.map(function (h) { return '<div class="hi">→ ' + esc(h) + '</div>'; }).join('') + '</div>';
    }).join('');
    var q = 'Correggi questo testo in inglese (sono una studentessa italiana, livello circa B1). Mostra la versione corretta, le correzioni principali e le regole, in italiano:\n\n' + wText;
    return '<div class="hint2 ' + (n ? 'warn' : 'ok') + '"><b>' + (n ? n + ' punto/i da controllare' : 'Nessun errore tipico rilevato') + '</b></div>' + body +
      '<a class="cbtn check wtclaude" target="_blank" rel="noopener" href="https://claude.ai/new?q=' + encodeURIComponent(q) + '">✨ Fai correggere a Claude</a>';
  }
  function think3() {
    var T = [['data o «ieri»', 'past simple'], ['da…, e continua', 'present perfect continuous'], ['era già successo', 'past perfect'], ['sta succedendo ora', 'present continuous'], ['abitudine', 'present simple'], ['lampo / piano / appuntamento', 'will · going to · present continuous']];
    return '<div class="card think3"><div class="head"><span class="ctitle">🧩 Prima di scrivere: 3 domande</span></div>' +
      '<div class="wstep"><span class="wn">1</span><b>Chi fa cosa?</b> Scegli un soggetto e un verbo semplice. Non cercare ancora le parole italiane.</div>' +
      '<div class="wstep"><span class="wn">2</span><b>Quando?</b> L’etichetta sceglie il tempo:<div class="t3chips">' + T.map(function (t) { return '<span class="t3"><i>' + esc(t[0]) + '</i> → <b>' + esc(t[1]) + '</b></span>'; }).join('') + '</div>' +
      '<div class="wlk" data-act="go2" data-arg="schema:Mappa dei tempi"><span>Apri la Mappa dei tempi</span><span class="chev">›</span></div><div class="wlk" data-act="go" data-arg="allena"><span>🎯 Allenati sui tempi</span><span class="chev">›</span></div><div class="wlk" data-act="go" data-arg="errori"><span>🔴 Ripassa i miei errori</span><span class="chev">›</span></div></div>' +
      '<div class="wstep"><span class="wn">3</span><b>Con parole che conosco?</b> Se manca una parola, dì lo stesso concetto in modo più semplice: «I\'m very busy» invece di cercare «sono sommersa di lavoro».</div>' +
      '<div class="wtnote">Quando parli: prima una <b>reazione</b>, poi una <b>domanda</b> (Nice! Have you had a chance to ride it yet?). Non rispondere «Yes, that is correct»: Yeah, actually, I really like it.</div><div class="wtnote">Esercizio: nel campo «Da tradurre» scrivi la situazione in italiano, poi scrivi in inglese senza riguardare l’italiano; solo dopo controlla.</div></div>';
  }
  function writeBox() {
    var H = D.home || {}, ps = (D.schemi || []).filter(function (s) { return s.title.indexOf('Pensare semplice') === 0; })[0];
    var steps = ps ? ps.rows.filter(function (r) { return /^[0-5]\./.test(r[0]); }).map(function (r) {
      var m = r[0].match(/^(\d)\.\s*(.*)$/); return '<div class="wstep"><span class="wn">' + m[1] + '</span>' + esc(m[2]) + '</div>';
    }).join('') : '';
    var chk = (H.checklist || []).map(function (c, i) {
      return '<div class="wc"><div class="wq"><span class="wn g">' + (i + 1) + '</span>' + esc(c.q) + '</div><div class="wex"><span class="bad">✗ ' + esc(c.wrong) + '</span><span class="good">✓ ' + esc(c.right) + '</span></div></div>';
    }).join('');
    var chips = (H.groups || []).map(function (g) { return '<button class="chip2' + (wgroup === g.id ? ' on' : '') + '" data-act="wchip" data-arg="' + g.id + '">' + g.ic + ' ' + esc(g.q) + '</button>'; }).join('');
    var panel = '';
    (H.groups || []).forEach(function (g) {
      if (g.id !== wgroup) return;
      panel = '<div class="wpanel">' + g.links.map(linkTitle).filter(Boolean).map(function (x) {
        return '<div class="wlk" data-act="go2" data-arg="' + esc(x.a).replace(/"/g, '&quot;') + '"><span>' + esc(x.t) + '</span><span class="chev">›</span></div>';
      }).join('') + '</div>';
    });
    return '<div class="hgroup">Per scrivere bene</div><div class="wbox' + (wOpen ? ' open' : '') + '" id="wbox">' +
      '<div class="whead" data-act="wtoggle"><b>🧠 Pensare semplice</b><span class="chev">›</span></div><div class="wbody">' + steps +
      '<div class="wlk" data-act="go2" data-arg="schema:Pensare semplice"><span>Apri la card completa</span><span class="chev">›</span></div>' +
      '<div class="wchk"><div class="wchead">✅ Prima di inviare, controlla</div>' + chk + '</div>' +
      '<div class="wchead" style="margin-top:14px">🧭 Cosa vuoi dire?</div><div class="chips wchips">' + chips + '</div>' + panel + '</div></div>' +
      think3() + wTry();
  }
  function homeBody(term) {
    if (term && term.trim()) return searchAll(term.trim().toLowerCase());
    var out = recentChips() + oggiCard() +
      '<div class="homebtns"><button class="hbtn" data-act="fsit" data-arg="kit">⭐ Kit per le call</button><button class="hbtn alt" data-act="go" data-arg="conv">💬 Cerca una frase</button></div>' +
      '<details class="gtop"><summary><span>✍️ Prima di scrivere</span><span class="chev">›</span></summary><div class="gl">' + writeBox() + '</div></details>' +
      '<div class="card" data-act="go2" data-arg="schema:Promemoria"><div class="head"><span class="ctitle">🔴 Promemoria — i miei errori ricorrenti</span><span class="chev">›</span></div></div>' + pendBar();
    out += '<div class="hgroup">Il mio spazio</div><div class="myspace">' +
      mini('vocab', '🔤', 'Vocabolario', D.vocab.length) + mini('flashcard', '🃏', 'Flashcard', '') + mini('discorsi', '🗣', 'Discorsi', scripts.length) +
      mini('note', '📝', 'Note', Object.keys(notes).filter(function (k) { return notes[k]; }).length) +
      '<div class="mini" data-act="hi"><span class="mi">⭐</span><span class="ml">Evidenziate</span><span class="mn">' + hiCount() + '</span></div>' +
      mini('preferiti', '❤️', 'Preferiti', fav.size) + '</div>';
    return out;
  }
  function pendBar() {
    var ns = persNames().filter(function (n) { return pendOpen(n).length; });
    if (!ns.length) return '';
    return '<div class="pendbar" data-act="gopend">⏳ In sospeso (' + pendTotal() + ')<span class="chev">›</span></div>';
  }
  function mini(id, ic, label, n) {
    return '<div class="mini" data-act="go" data-arg="' + id + '"><span class="mi">' + ic + '</span><span class="ml">' + label + '</span><span class="mn">' + n + '</span></div>';
  }
  function tile(id, ic, label, sub) {
    return '<div class="tile" data-act="go" data-arg="' + id + '"><div class="ti">' + ic + '</div><div class="tl">' + label + '</div><div class="ts">' + sub + '</div></div>';
  }
  /* ---------- scheda del verbo (paradigmi, costruzioni, phrasal con separabilità, regole) ---------- */
  var VTAG = { to: ['+ to', 'b'], ing: ['+ -ing', 'g'], base: ['+ base', 'p'], irr: ['irregolare', 'o'] };
  function verbLookup(t) {
    t = (t || '').trim().toLowerCase().replace(/^to /, ''); if (t.length < 2) return null;
    var vb = (D.verbi || []).filter(function (v) { return v.v === t; })[0];
    var has = function (s, w) { return String(s).toLowerCase().split(/\s*\/\s*/).indexOf(w) >= 0; };
    var irr = (D.irregolari || []).filter(function (x) { return x.en.toLowerCase() === t || has(x.past, t) || has(x.pp, t); })[0];
    if (!vb && irr) vb = (D.verbi || []).filter(function (v) { return v.v === irr.en.toLowerCase(); })[0];
    var base = vb ? vb.v : (irr ? irr.en.toLowerCase() : t);
    var ph = (D.phrasal || []).filter(function (p) { var q = p.pv.toLowerCase(); return q === 'to ' + base || q.indexOf('to ' + base + ' ') === 0; });
    if (!vb && !irr && !ph.length) return null;
    return { base: base, vb: vb, irr: irr, ph: ph };
  }
  function verbTags(vb, irr) {
    var tg = (vb && vb.tags || []).slice(); if (irr) tg.push('irr');
    return tg.map(function (k) { return '<span class="vt vt-' + VTAG[k][1] + '">' + VTAG[k][0] + '</span>'; }).join('');
  }
  function verbCard(t) {
    var L = verbLookup(t); if (!L) return '';
    var vb = L.vb, irr = L.irr, out = '<div class="vcard"><div class="vch"><b>' + esc(L.base.toUpperCase()) + '</b><span>' + esc(vb ? vb.it : (irr ? irr.it : '')) + '</span></div>' + (verbTags(vb, irr) ? '<div class="vtags">' + verbTags(vb, irr) + '</div>' : '');
    if (irr) out += '<div class="vcp"><b>' + esc(irr.en) + ' – ' + esc(irr.past) + ' – ' + esc(irr.pp) + '</b><small> (irregolare)</small></div>';
    if (vb) out += vb.pat.map(function (x) { return '<div class="vcpat"><div class="vcf">' + eh(x[0]) + '</div><div class="vci">' + eh(x[1]) + '</div><div class="vce">' + eh(x[2]) + '</div></div>'; }).join('');
    if (L.ph.length) out += '<div class="vcsub">Phrasal verbs</div>' + L.ph.map(function (p) {
      var ns = /non/i.test(p.sep || '');
      return '<div class="vcph"><b>' + esc(p.pv) + '</b> ' + esc(p.it) + ' <span class="sepb ' + (ns ? 'n' : 's') + '">' + esc(p.sep || '') + '</span><div class="vce">' + esc(p.ex) + '</div></div>';
    }).join('');
    if (vb && vb.rules && vb.rules.length) out += '<div class="vcsub">Regole</div>' + vb.rules.map(function (n) {
      var r = D.rules.filter(function (x) { return x.n === n; })[0]; return r ? '<div class="wlk" data-act="go2" data-arg="rule:' + n + '"><span>Regola ' + r.n + ' — ' + esc(r.title) + '</span><span class="chev">›</span></div>' : '';
    }).join('');
    return out + '</div>';
  }
  function vocChips(v) {
    if (!/^to /i.test(v.en)) return '';
    var w = v.en.toLowerCase().replace(/\(.*?\)/g, '').replace(/^to /, '').trim().split(' ')[0];
    var vb = (D.verbi || []).filter(function (x) { return x.v === w; })[0];
    var irr = (D.irregolari || []).filter(function (x) { return x.en.toLowerCase() === w; })[0];
    return (vb || irr) ? '<div class="vtags sm">' + verbTags(vb, irr) + '</div>' : '';
  }
  /* ---------- DIARIO DELLE CONVERSAZIONI ---------- */
  var diaOpen = new Set();
  function diaDate(d) { if (!d) return ''; var m = d.split('-'), mn = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']; return (+m[2]) + ' ' + mn[+m[1] - 1] + ' ' + m[0]; }
  function diarioCard(e, open) {
    var body = '';
    if (e.theirs) body += '<div class="dbox dth"><b>💬 ' + esc(e.who || 'Messaggio') + '</b>' + esc(e.theirs) + (e.theirs_it ? '<i>' + esc(e.theirs_it) + '</i>' : '') + '</div>';
    if (e.mine) body += '<div class="dbox dmi"><b>✗ Cosa ho scritto</b>' + esc(e.mine) + '</div>';
    if (e.fixed) body += '<div class="dbox dfx"><b>✓ ' + (e.mine ? 'Corretta' : 'La mia risposta') + '</b>' + esc(e.fixed) + '</div>';
    if (e.notes && e.notes.length) body += '<div class="dnotes"><b>Cosa è cambiato</b>' + e.notes.map(function (n) { return '<div class="dn">' + esc(n) + '</div>'; }).join('') + '</div>';
    if (e.good) body += '<div class="dbox dgd"><b>⭐ Punti forti</b>' + esc(e.good) + '</div>';
    var snD = (snipTerm && !open) ? snippet([e.theirs, e.mine, e.fixed, (e.notes || []).join(' '), e.good].join(' · '), snipTerm) : '';
    return '<div class="card ' + (open ? 'open' : '') + '"><div class="head" data-act="dopen" data-arg="' + esc(e.id) + '"><span class="ctitle">' + esc((e.who ? e.who + ' — ' : '') + e.topic) +
      (snD ? '<span class="cdesc snip">' + esc(snD) + '</span>' : '') + '</span><span class="chev">›</span></div>' +
      '<div class="body"><div class="body-in">' + body + noteBlock('d:' + e.id) + '</div></div></div>';
  }
  /* ---------- Diario per persona + cose in sospeso ---------- */
  var diaPers = 'Tutti', persDone = new Set(load('persDone', [])), persExtra = load('persExtra', {});
  function savePers() { save('persDone', Array.from(persDone)); save('persExtra', persExtra); }
  function persNames() {
    var names = (D.persone || []).map(function (x) { return x.n; });
    (D.diario || []).forEach(function (e) { var w = e.who || 'Altri'; if (names.indexOf(w) < 0) names.push(w); });
    Object.keys(persExtra).forEach(function (w) { if (names.indexOf(w) < 0) names.push(w); });
    return names;
  }
  function persPending(n) {
    var base = ((D.persone || []).filter(function (x) { return x.n === n; })[0] || { s: [] }).s;
    return base.concat(persExtra[n] || []);
  }
  function pendOpen(n) { return persPending(n).filter(function (x) { return !persDone.has(x.id); }); }
  function pendTotal() { return persNames().reduce(function (a, n) { return a + pendOpen(n).length; }, 0); }
  function pendBlock(n) {
    var items = persPending(n);
    var out = '<div class="pendbox"><div class="pendh">⏳ In sospeso con ' + esc(n) + '</div>';
    if (!items.length) out += '<div class="pendnone">Niente in sospeso.</div>';
    items.forEach(function (x) { var d = persDone.has(x.id); out += '<div class="pend' + (d ? ' done' : '') + '" data-act="pdone" data-arg="' + esc(x.id) + '"><span class="pk">' + (d ? '☑' : '☐') + '</span><span class="pt">' + esc(x.t) + '</span></div>'; });
    return out + '<button class="lmini" data-act="padd" data-arg="' + esc(n) + '">＋ Aggiungi in sospeso</button></div>';
  }
  function diarioBody(term) {
    var t = (term || '').toLowerCase(); snipTerm = t.trim();
    var cnt = {}; (D.diario || []).forEach(function (e) { var w = e.who || 'Altri'; cnt[w] = (cnt[w] || 0) + 1; });
    var names = persNames().filter(function (n) { return cnt[n] || pendOpen(n).length || persPending(n).length; });
    var pt = pendTotal();
    var chips = '<div class="chips"><button class="chip2 ' + (diaPers === 'Tutti' ? 'on' : '') + '" data-act="dchip" data-arg="Tutti">Tutti</button>' +
      '<button class="chip2 ' + (diaPers === 'sospeso' ? 'on' : '') + '" data-act="dchip" data-arg="sospeso">⏳ In sospeso (' + pt + ')</button>' +
      names.map(function (n) { var po = pendOpen(n).length; return '<button class="chip2 ' + (diaPers === n ? 'on' : '') + '" data-act="dchip" data-arg="' + esc(n) + '">' + esc(n) + (po ? ' ⏳' : '') + ' (' + (cnt[n] || 0) + ')</button>'; }).join('') + '</div>';
    if (!t && diaPers === 'sospeso') {
      var o2 = chips; var any = false;
      names.forEach(function (n) { if (pendOpen(n).length) { any = true; o2 += pendBlock(n); } });
      return o2 + (any ? '' : '<div class="empty">Niente in sospeso con nessuno.</div>');
    }
    var list = (D.diario || []).filter(function (e) {
      if (t) return sm(JSON.stringify(e), t);
      return diaPers === 'Tutti' || (e.who || 'Altri') === diaPers;
    }).slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || '') || b.part - a.part; });
    var out = t ? '' : chips + (diaPers !== 'Tutti' ? persPhrBtn(diaPers) + pendBlock(diaPers) : '<div class="lnote">Qui tengo la cronologia delle conversazioni: con chi, cosa ho scritto, la versione corretta e cosa è cambiato. Tocca un nome per vedere solo quella persona e le cose in sospeso. Si aggiunge una voce a ogni nuova parte.</div>');
    if (!list.length) return out + '<div class="empty">Nessuna voce trovata.</div>';
    var last = null;
    list.forEach(function (e) {
      if (!t && diaPers === 'Tutti' && e.part !== last) { out += '<div class="hgroup">Parte ' + e.part + (e.date ? ' · ' + esc(diaDate(e.date)) : '') + '</div>'; last = e.part; }
      out += diarioCard(e, diaOpen.has(e.id));
    });
    return out;
  }
  function searchAll(t) {
    snipTerm = t.trim().toLowerCase();
    var out = (t.indexOf(' ') < 0 ? verbCard(t) : '');
    var fh = fsearch(t); if (fh.length) out += '<div class="hgroup">Frasi pronte (' + fh.length + ')</div>' + fh.slice(0, 8).map(function (h) { return frRow(h.i); }).join('') + (fh.length > 8 ? '<button class="lmini widebtn" data-act="fall" data-arg="' + esc(t).replace(/"/g, '&quot;') + '">Vedi tutte le ' + fh.length + ' frasi in Conversazione ›</button>' : '');
    var dd = (D.diario || []).filter(function (e) { return sm(JSON.stringify(e), t); });
    var diaOut = dd.length ? '<div class="hgroup">Diario (' + dd.length + ')</div>' + dd.map(function (e) { return diarioCard(e, diaOpen.has(e.id)); }).join('') : '';
    var rr = D.rules.filter(function (r) { return sm((r.title + ' ' + r.items.filter(function (i) { return i.t !== 'audio' && i.t !== 'audioit'; }).map(function (i) { return i.s; }).join(' ')), t); });
    if (rr.length) out += '<div class="hgroup">Regole (' + rr.length + ')</div>' + rr.map(function (r) { return ruleCard(r, openRules.has(r.n)); }).join('');
    var vv = D.vocab.map(function (d, i) { return { d: d, i: i }; }).filter(function (x) { return sm((x.d.en + ' ' + x.d.it), t); });
    if (vv.length) out += '<div class="hgroup">Vocaboli (' + vv.length + ')</div>' + vv.map(function (x) { return vocRow(x.d, x.i); }).join('');
    var ii = D.idiomi.map(function (d, i) { return { d: d, i: i }; }).filter(function (x) { return sm((x.d.en + ' ' + x.d.it), t); });
    if (ii.length) out += '<div class="hgroup">Modi di dire (' + ii.length + ')</div>' + ii.map(function (x) { return idiRow(x.d, x.i); }).join('');
    var pp = (D.phrasal || []).map(function (d, i) { return { d: d, i: i }; }).filter(function (x) { return sm((x.d.pv + ' ' + x.d.it + ' ' + x.d.eq), t); });
    if (pp.length) out += '<div class="hgroup">Phrasal verbs (' + pp.length + ')</div>' + pp.map(function (x) { return phrRow(x.d, x.i); }).join('');
    var ww = (D.irregolari || []).map(function (d, i) { return { d: d, i: i }; }).filter(function (x) { return sm((x.d.en + ' ' + x.d.it + ' ' + x.d.past + ' ' + x.d.pp), t); });
    if (ww.length) out += '<div class="hgroup">Verbi irregolari (' + ww.length + ')</div>' + ww.map(function (x) { return verbRow(x.d, x.i); }).join('');
    var cc = D.racconti.map(function (s, i) { return { s: s, i: i }; }).filter(function (x) { return sm(x.s.blocks.filter(function (b) { return b.s; }).map(function (b) { return b.s; }).join(' '), t); });
    if (cc.length) out += '<div class="hgroup">Racconti (' + cc.length + ')</div>' + cc.map(function (x) { var m = x.s.title.match(/^(.*?)\s*\(/); return '<div class="card" data-act="go2" data-arg="racc:' + x.i + '"><div class="head"><span class="ctitle">' + esc(m ? m[1].trim() : x.s.title) + '</span><span class="chev">›</span></div></div>'; }).join('');
    skipConv = fh.length > 0; var sb = schemiBody(t, true); skipConv = false;
    if (sb.indexOf('class="empty"') < 0) out += '<div class="hgroup">Schemi e conversazioni (' + (sb.match(/class="schemecard/g) || []).length + ')</div>' + sb;
    var nn = Object.keys(notes).filter(function (k) { return notes[k] && sm((notes[k] + ' ' + noteLabel(k)), t); });
    if (nn.length) out += '<div class="hgroup">Le mie note (' + nn.length + ')</div>' + nn.map(function (k) { return '<div class="hgroup" style="font-size:12px">' + esc(noteLabel(k)) + '</div>' + noteBlock(k); }).join('');
    var tm = (D.tempi || []).filter(function (x) { return sm(JSON.stringify(x), t); });
    if (tm.length) out += '<div class="hgroup">Tempi verbali (' + tm.length + ')</div><div class="card" data-act="go" data-arg="tempi"><div class="head"><span class="ctitle">' + esc(tm.map(function (x) { return x.tense; }).join(' · ')) + '<span class="cdesc">Apri la sezione Tempi verbali</span></span><span class="chev">›</span></div></div>';
    var cz = (D.canzoni || []).filter(function (x) { return sm(JSON.stringify(x), t); });
    if (cz.length) out += '<div class="hgroup">Canzoni (' + cz.length + ')</div><div class="card" data-act="go" data-arg="canzoni"><div class="head"><span class="ctitle">' + esc(cz.map(function (x) { return x.song; }).join(' · ')) + '<span class="cdesc">Apri la sezione Canzoni</span></span><span class="chev">›</span></div></div>';
    out += diaOut;
    return out || '<div class="empty">Nessun risultato per “' + esc(t) + '”.</div>';
  }


  /* ---------- CONVERSAZIONE: frasi pronte, una per riga, per funzione ---------- */
  var FR = D.frasi || { S: [], P: [], C: [], F: [] }, kitOver = load('kitOver', {}), convSit = 'kit', convPers = -1, convTerm = '', convMax = 60, FRH = null;
  if (FR.RM && localStorage.getItem('kitRm') !== '143') { var nk = {}; Object.keys(kitOver).forEach(function (k) { var n = FR.RM[+k]; if (n >= 0) nk[n] = kitOver[k]; }); kitOver = nk; save('kitOver', kitOver); localStorage.setItem('kitRm', '143'); }
  function isKit(i) { return kitOver.hasOwnProperty(i) ? !!kitOver[i] : !!FR.F[i][7]; }
  function frHay() { if (!FRH) FRH = FR.F.map(function (f) { return ' ' + fold(f[0] + ' ' + f[1] + ' ' + (f[6] || '')) + ' '; }); return FRH; }
  function attr(x) { return esc(x).replace(/"/g, '&quot;'); }
  function gid(sub) { var G = FR.G || []; for (var k = 0; k < G.length; k++) if (G[k].m.indexOf(sub) >= 0) return G[k].id; return sub; }
  function grpName(id) { var r = (FR.G || []).filter(function (x) { return x.id === id; })[0]; return r ? r.ic + ' ' + r.l : sitName(id); }
  function sitName(id) { var r = FR.S.filter(function (x) { return x.id === id; })[0]; return r ? r.ic + ' ' + r.l : id; }
  function frRow(i, nosrc) {
    var f = FR.F[i], k = isKit(i), pe = f[3].map(function (x) { return FR.P[x]; }).join(', ');
    return '<div class="frow"><div class="fmain"><div class="fen">' + esc(f[0]) + '</div><div class="fit">' + esc(f[1]) + '</div>' + (f[6] ? '<div class="fnote">' + esc(f[6]) + '</div>' : '') +
      (nosrc ? '' : '<div class="fsrc">' + esc(sitName(f[2][0])) + (pe ? ' · 👤 ' + esc(pe) : '') + ' · <a data-act="go2" data-arg="' + attr('schema:' + FR.C[f[4]]) + '">' + esc(FR.C[f[4]]) + ' ›</a></div>') + '</div>' +
      '<div class="fbtn">' + speakBtn(f[0]) + '<button class="iconbtn" data-act="fcopy" data-arg="' + i + '" aria-label="Copia">⧉</button><button class="iconbtn kit' + (k ? ' on' : '') + '" data-act="fkit" data-arg="' + i + '" aria-label="Kit">' + (k ? '⭐' : '☆') + '</button></div></div>';
  }
  function fsearch(t) {
    var q = qParse(t), n = q.length, H = frHay(), res = [], k = fold(t); if (!n || !k) return res;
    for (var i = 0; i < H.length; i++) {
      var sc = qScore(H[i], q); if (!sc) continue;
      var full = sc === n; if (!full && !(n > 2 && sc >= n - 1)) continue;
      var w = (full ? 100 : 40) + (H[i].indexOf(' ' + k) >= 0 ? 30 : 0) + (FR.F[i][7] ? 5 : 0) - Math.min(20, FR.F[i][0].length / 15);
      res.push({ i: i, w: w, full: full });
    }
    res.sort(function (a, b) { return b.w - a.w; });
    var fulls = res.filter(function (r) { return r.full; }); return fulls.length ? fulls : res;
  }
  function convScreen() {
    return topBar('Conversazione') + '<div class="search"><input id="q" type="search" placeholder="Cerca una frase: scusa ritardo, reply late, annoiare…" autocomplete="off" value="' + attr(convTerm) + '"></div><main class="fade" id="body">' + convBody(convTerm) + '</main>';
  }
  function convBody(term) {
    var t = (term || '').trim(); convTerm = t;
    var cnt = {}, nKit = 0; FR.F.forEach(function (f, i) { if (convPers >= 0 && f[3].indexOf(convPers) < 0) return; cnt[gid(f[2][0])] = (cnt[gid(f[2][0])] || 0) + 1; if (isKit(i)) nKit++; });
    var chips = '<div class="chips"><button class="chip2 ' + (convSit === 'kit' ? 'on' : '') + '" data-act="fsit" data-arg="kit">⭐ Kit (' + nKit + ')</button>' + (FR.G || FR.S).filter(function (x) { return cnt[x.id]; }).map(function (x) { return '<button class="chip2 ' + (convSit === x.id ? 'on' : '') + '" data-act="fsit" data-arg="' + x.id + '">' + x.ic + ' ' + esc(x.l) + ' (' + cnt[x.id] + ')</button>'; }).join('') + '</div>';
    var pc = '<div class="chips"><button class="chip2 ' + (convPers < 0 ? 'on' : '') + '" data-act="fpers" data-arg="-1">👥 Tutti</button>' + FR.P.map(function (p, i) { return '<button class="chip2 ' + (convPers === i ? 'on' : '') + '" data-act="fpers" data-arg="' + i + '">' + esc(p) + '</button>'; }).join('') + '</div>';
    var out = '', ids = [], subOn = false;
    if (t) {
      ids = fsearch(t).map(function (r) { return r.i; }).filter(function (i) { return convPers < 0 || FR.F[i][3].indexOf(convPers) >= 0; });
      if (!ids.length) return chips + pc + '<div class="empty">Nessuna frase per “' + esc(t) + '”.<br>Prova con meno parole o con la parola inglese.</div><a class="askclaude" href="https://claude.ai/new?q=' + encodeURIComponent('Come dico in inglese (in modo naturale, per una chat o una call): ' + t + '?') + '" target="_blank" rel="noopener">✨ Chiedi a Claude: “' + esc(t) + '”</a>';
      out = '<div class="hgroup">' + ids.length + ' frasi</div>';
    } else if (convSit === 'kit') {
      var by = {}; FR.F.forEach(function (f, i) { if (!isKit(i)) return; if (convPers >= 0 && f[3].indexOf(convPers) < 0) return; (by[gid(f[2][0])] = by[gid(f[2][0])] || []).push(i); });
      var keys = (FR.G || FR.S).map(function (x) { return x.id; }).filter(function (id) { return by[id]; });
      out = '<div class="lnote">⭐ Il tuo kit di sopravvivenza per call e chat. Tocca ☆ accanto a qualunque frase per aggiungerla (⭐ per toglierla).</div>';
      if (!keys.length) return chips + pc + out + '<div class="empty">Nessuna frase nel kit.</div>';
      keys.forEach(function (id) { out += '<div class="hgroup">' + esc(grpName(id)) + '</div>' + by[id].map(function (i) { return frRow(i, true); }).join(''); });
      return chips + pc + out;
    } else {
      FR.F.forEach(function (f, i) { if (gid(f[2][0]) === convSit && (convPers < 0 || f[3].indexOf(convPers) >= 0)) ids.push(i); });
      var gmm = (FR.G || []).filter(function (g) { return g.id === convSit; })[0], so = function (i) { return gmm ? gmm.m.indexOf(FR.F[i][2][0]) : 0; };
      ids.sort(function (a, b) { return so(a) - so(b) || (isKit(b) ? 1 : 0) - (isKit(a) ? 1 : 0) || FR.F[a][0].length - FR.F[b][0].length; });
      subOn = gmm && gmm.m.length > 1;
    }
    var lastSub = null;
    out += ids.slice(0, convMax).map(function (i) { var h = ''; if (subOn && FR.F[i][2][0] !== lastSub) { lastSub = FR.F[i][2][0]; h = '<div class="hgroup">' + esc(sitName(lastSub)) + '</div>'; } return h + frRow(i, !t); }).join('');
    if (ids.length > convMax) out += '<button class="lmini widebtn" data-act="fmore">Mostra altre (' + (ids.length - convMax) + ')</button>';
    return chips + pc + out;
  }
  function persPhrBtn(n) {
    var ix = FR.P.indexOf(n); if (ix < 0) return '';
    var c = FR.F.filter(function (f) { return f[3].indexOf(ix) >= 0; }).length; if (!c) return '';
    return '<button class="lmini widebtn" data-act="fpgo" data-arg="' + ix + '">💬 Frasi usate con ' + esc(n) + ' (' + c + ') ›</button>';
  }

  /* ---------- GRAMMATICA: una scheda per argomento ---------- */
  var GTOP = [
    ['⏳', 'Tempi verbali', [['s', 'Mappa dei tempi'], ['g', 'tempi', 'Tempi verbali: attivo e passivo'], ['s', 'Present perfect continuous'], ['s', 'Present perfect o past simple'], ['s', 'Passivo'], ['r', 15], ['r', 16], ['r', 37], ['r', 48], ['r', 49], ['r', 57], ['g', 'allena', '🎯 Allenamento tempi']]],
    ['🔮', 'Periodo ipotetico e ipotesi', [['r', 65], ['s', 'Verbi modali'], ['r', 23], ['r', 21]]],
    ['🧱', 'Verbi e costruzioni', [['r', 1], ['r', 2], ['r', 45], ['r', 55], ['r', 47], ['r', 58], ['s', '"Fare" in inglese'], ['s', 'Essere —'], ['s', 'Avere —'], ['s', 'Essere e avere'], ['s', 'Have got'], ['s', 'Avere freddo'], ['g', 'irregolari', 'Verbi irregolari']]],
    ['🔗', 'Phrasal verbs', [['g', 'phrasal', 'Tutti i phrasal verbs (con i 4 tipi)']]],
    ['📦', 'Nomi, articoli e quantità', [['r', 40], ['r', 41], ['r', 42], ['s', 'Plurali irregolari'], ['s', 'Some / Any']]],
    ['👤', 'Pronomi e possessivi', [['s', 'Pronomi e possessivi'], ['s', 'Pronomi relativi'], ['s', 'One / ones'], ['r', 5], ['r', 22], ['r', 28]]],
    ['📏', 'Aggettivi e confronti', [['r', 25], ['r', 26], ['r', 36], ['s', 'Aggettivi -ing']]],
    ['📍', 'Avverbi', [['s', 'Avverbi di frequenza'], ['s', 'Avverbi di modo'], ['s', 'Avverbi di luogo'], ['s', 'Avverbi di grado'], ['s', 'Avverbi di tempo'], ['s', 'Avverbi di certezza'], ['s', 'Avverbi che mettono'], ['s', 'Avverbi di collegamento'], ['s', 'Until, yet'], ['s', 'Soon to be'], ['r', 10]]],
    ['🧭', 'Preposizioni', [['r', 20], ['r', 33], ['r', 52]]],
    ['🔀', 'Parole che si confondono', [['r', 3], ['r', 4], ['r', 6], ['r', 8], ['r', 12], ['r', 13], ['r', 30], ['r', 59], ['r', 60]]],
    ['✍️', 'Frasi, ordine e punteggiatura', [['r', 19], ['r', 31], ['r', 35], ['s', 'Punteggiatura'], ['s', 'Accordo e disaccordo']]],
    ['🔊', 'Pronuncia e accento', [['s', 'Pronuncia'], ['s', 'Accento'], ['r', 62], ['r', 66], ['r', 61]]],
    ['🕒', 'Orari e messaggi', [['s', 'Che ore sono'], ['r', 63], ['r', 64]]],
    ['🧩', 'Lessico e modi di dire', [['r', 44], ['r', 46], ['r', 54], ['g', 'vocab', 'Vocabolario'], ['g', 'frasi', 'Modi di dire'], ['g', 'flashcard', 'Flashcard']]],
    ['📝', 'Esercizi e miei errori', [['s', 'Esercizio'], ['g', 'errori', '🔴 Ripasso errori'], ['s', 'Promemoria'], ['s', 'Pensare semplice']]]
  ];
  function cut(x) { return x.length > 70 ? x.slice(0, 68) + '…' : x; }
  function gLink(l) {
    if (l[0] === 'g') return '<div class="wlk" data-act="go" data-arg="' + l[1] + '"><span>' + esc(l[2]) + '</span><span class="chev">›</span></div>';
    if (l[0] === 'r') { var r = D.rules.filter(function (x) { return x.n === l[1]; })[0]; return r ? '<div class="wlk" data-act="go2" data-arg="rule:' + r.n + '"><span>Regola ' + r.n + ' — ' + esc(cut(r.title)) + '</span><span class="chev">›</span></div>' : ''; }
    var out = '', pre = l[1].toLowerCase();
    (D.schemi || []).forEach(function (sc) { if (isConv(sc.title)) return; if (sc.title.toLowerCase().indexOf(pre) === 0) out += '<div class="wlk" data-act="go2" data-arg="' + attr('schema:' + sc.title) + '"><span>📊 ' + esc(cut(sc.title)) + '</span><span class="chev">›</span></div>'; });
    return out;
  }
  function grammBody(term) {
    if (term && term.trim()) return searchAll(term.trim().toLowerCase());
    var used = {}; GTOP.forEach(function (g) { g[2].forEach(function (l) { if (l[0] === 'r') used[l[1]] = 1; }); });
    var out = '<div class="lnote">Una scheda per argomento: tocca per aprire e vedere regole e schemi collegati.</div>';
    GTOP.forEach(function (g) {
      var links = g[2].map(gLink).join(''); if (!links) return;
      out += '<details class="gtop"><summary><span>' + g[0] + ' ' + esc(g[1]) + '</span><span class="chev">›</span></summary><div class="gl">' + links + '</div></details>';
    });
    var rest = D.rules.filter(function (r) { return !used[r.n]; });
    if (rest.length) out += '<details class="gtop"><summary><span>📌 Altre regole</span><span class="chev">›</span></summary><div class="gl">' + rest.map(function (r) { return gLink(['r', r.n]); }).join('') + '</div></details>';
    out += '<div class="hgroup">Tutto l’elenco</div><div class="tiles">' + tile('regole', '📚', 'Regole', D.rules.length + ' regole') + tile('schemi', '📊', 'Schemi', (D.schemi || []).filter(function (x) { return !isConv(x.title); }).length + ' tabelle') + tile('tempi', '⏳', 'Tempi verbali', (D.tempi ? D.tempi.length : 0) + ' tempi') + tile('phrasal', '🔗', 'Phrasal verbs', (D.phrasal ? D.phrasal.length : 0) + ' verbi') + '</div>';
    return out;
  }

  /* ---------- ARCHIVIO RACCOLTE ---------- */
  var archTab = 'parti';
  function archBody(term) {
    var t = (term || '').trim();
    if (t) return searchAll(t.toLowerCase());
    var tabs = '<div class="chips"><button class="chip2 ' + (archTab === 'parti' ? 'on' : '') + '" data-act="archtab" data-arg="parti">📅 Le parti</button><button class="chip2 ' + (archTab === 'testi' ? 'on' : '') + '" data-act="archtab" data-arg="testi">📖 Racconti e raccolte originali</button><button class="chip2 ' + (archTab === 'altro' ? 'on' : '') + '" data-act="archtab" data-arg="altro">🎧 Ascolto, canzoni, dati</button></div>';
    if (archTab === 'testi') return tabs + testiBody('');
    if (archTab === 'altro') return tabs + '<div class="tiles">' + tile('ascolto', '🎧', 'Ascolto', 'playlist, timer, audio') + tile('canzoni', '🎵', 'Canzoni', D.canzoni.length + ' brani') + tile('racconti', '📖', 'Testi', D.racconti.length + ' racconti') + '</div>' + backupBlock();
    var parts = {}; (D.diario || []).forEach(function (e) { (parts[e.part] = parts[e.part] || []).push(e); });
    var ks = Object.keys(parts).map(Number).sort(function (a, b) { return b - a; }), out = '<div class="lnote">Ogni parte studiata, dalla più recente. Le frasi pronte sono in Conversazione.</div>';
    ks.forEach(function (n) { var es = parts[n]; out += '<div class="hgroup">Parte ' + n + (es[0].date ? ' · ' + esc(diaDate(es[0].date)) : '') + '</div>' + es.map(function (e) { return diarioCard(e, diaOpen.has(e.id)); }).join(''); });
    return tabs + out;
  }
  function backupBlock() {
    return '<div class="hgroup">Copia dei miei dati</div><button class="bigbtn alt" data-act="bakexp">⬇︎ Salva tutto (discorsi, note, evidenziate…)</button>' +
      '<label class="bigbtn alt implabel">⬆︎ Ripristina da un file<input type="file" accept=".json,application/json" id="bakimp" hidden></label>' +
      '<div class="lnote">«Salva tutto» crea un solo file con tutto ciò che hai fatto nell\'app. «Ripristina» lo rimette su qualunque dispositivo, senza cancellare ciò che c\'è già.</div>';
  }



  /* ---------- OGGI + ricerche recenti ---------- */
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function oggiState() { var o = load('oggi', { d: '', done: {} }); if (o.d !== todayKey()) o = { d: todayKey(), done: {} }; return o; }
  var OGGI = [['err', '🔴', 'Ripassa i tuoi errori', 'errori', '5 minuti'], ['all', '🎯', 'Un giro di Allenamento', 'allena', 'tempi, accento, ascolto'], ['parla', '🗣', 'Parla 30 secondi', 'parla', 'piramide degli hobby']];
  function oggiCard() {
    var o = oggiState(), n = OGGI.filter(function (x) { return o.done[x[0]]; }).length;
    return '<div class="card oggi"><div class="head"><span class="ctitle">📅 Oggi <span class="cdesc">' + n + ' su ' + OGGI.length + (n === OGGI.length ? ' — fatto! 👏' : '') + '</span></span></div>' +
      OGGI.map(function (x) { var dn = !!o.done[x[0]]; return '<div class="orow' + (dn ? ' done' : '') + '"><span class="ock" data-act="oggi-t" data-arg="' + x[0] + '">' + (dn ? '☑' : '☐') + '</span><span class="olab" data-act="oggi-go" data-arg="' + x[0] + '">' + x[1] + ' ' + x[2] + '<small>' + x[4] + '</small></span><span class="chev" data-act="oggi-go" data-arg="' + x[0] + '">›</span></div>'; }).join('') + '</div>';
  }
  var recentQ = load('recentQ', []);
  function recentChips() {
    if (!recentQ.length) return '';
    return '<div class="chips">' + recentQ.map(function (q) { return '<button class="chip2" data-act="rq" data-arg="' + attr(q) + '">🔎 ' + esc(q) + '</button>'; }).join('') + '</div>';
  }
  function pushQ(q) { q = (q || '').trim(); if (q.length < 3) return; recentQ = recentQ.filter(function (x) { return x !== q; }); recentQ.unshift(q); recentQ = recentQ.slice(0, 6); save('recentQ', recentQ); }

  /* ---------- PARLA 30 SECONDI (piramide e metodo in 4 passi) ---------- */
  var PA = D.parla || { levels: [], steps: [], areas: [], models: [], times: [] }, parlaSel = 'windsurf', parlaLv = 1, parlaModel = false, parlaT = null, parlaLeft = 30;
  function parlaScreen() {
    var m = PA.models.filter(function (x) { return x.id === parlaSel; })[0], ar = PA.areas.filter(function (x) { return x.id === parlaSel; })[0];
    var chips = '<div class="chips">' + PA.models.map(function (x) { return '<button class="chip2 ' + (parlaSel === x.id ? 'on' : '') + '" data-act="pa-sel" data-arg="' + x.id + '">⭐ ' + esc(x.l) + '</button>'; }).join('') + PA.areas.map(function (x) { return '<button class="chip2 ' + (parlaSel === x.id ? 'on' : '') + '" data-act="pa-sel" data-arg="' + x.id + '">' + x.ic + ' ' + esc(x.it) + '</button>'; }).join('') + '</div>';
    var title = m ? m.l : ar ? ar.it + ' (' + ar.en + ')' : '';
    var lv = PA.levels[parlaLv - 1];
    var lvbar = '<div class="chips">' + PA.levels.map(function (x) { return '<button class="chip2 ' + (parlaLv === +x.n ? 'on' : '') + '" data-act="pa-lv" data-arg="' + x.n + '">Livello ' + x.n + ' · ' + esc(x.k) + '</button>'; }).join('') + '</div>';
    var steps = PA.steps.map(function (x) { return '<div class="wstep"><span class="wn">' + x.n + '</span><b>' + esc(x.k) + '</b> — ' + esc(x.q) + '<div class="pastart">' + esc(x.s) + '</div></div>'; }).join('');
    var out = topBar('Parla 30 secondi', 'home') + '<main class="fade">' + chips +
      '<div class="card alcard"><div class="alq">🎤 Parla di: ' + esc(title) + '</div><div class="alhint">Dillo ad alta voce con i 4 passi, in meno di 30 secondi. Poi rifallo salendo di un livello.</div>' + lvbar +
      '<div class="alnote"><b>' + esc(lv.k) + '</b> — ' + esc(lv.d) + '<br>' + esc(lv.ex) + (parlaLv < 3 ? '<br><i>Sali almeno al livello 3: I\'m passionate about… · I\'ve developed an interest in…</i>' : '') + '</div>' +
      steps + '<div class="cbtns"><button class="cbtn check" data-act="pa-start">▶︎ Via: <span id="ptimer">' + parlaLeft + '</span> s</button><button class="cbtn next" data-act="pa-up">Rifallo: livello su ↑</button></div>' +
      (m ? '<div class="cbtns"><button class="cbtn next" data-act="pa-model">' + (parlaModel ? 'Nascondi' : 'Mostra') + ' la mia risposta modello</button></div>' + (parlaModel ? '<div class="alr">' + esc(m.en) + '</div><div class="alnote">' + esc(m.it) + '</div>' + speakBtn(m.en) : '') : '<div class="hint2">Per questo argomento non hai ancora una risposta modello: scrivila tu in «Prova a scrivere» dopo aver parlato.</div>') +
      '</div><div class="hgroup">Espressioni di tempo</div>' + PA.times.map(function (t) { return '<div class="row"><div class="main"><div class="line"><span class="en">' + esc(t.ex) + '</span><span class="it">' + esc(t.en) + ' = ' + esc(t.it) + '</span></div></div>' + speakBtn(t.ex) + '</div>'; }).join('') +
      '<div class="lnote">usually · occasionally · often · never vanno prima del verbo (I usually have…), ma dopo to be (I\'m usually tired).</div>' +
      '<div class="wlk" data-act="go2" data-arg="schema:Conversazione — 20."><span>Apri la card con tutte le frasi</span><span class="chev">›</span></div></main>';
    return out;
  }

  /* ---------- preferiti ---------- */
  function preferitiScreen() {
    var out = '';
    var rr = D.rules.filter(function (r) { return fav.has('r' + r.n); });
    if (rr.length) out += '<div class="hgroup">Regole</div>' + rr.map(function (r) { return ruleCard(r, openRules.has(r.n)); }).join('');
    var vv = []; D.vocab.forEach(function (d, i) { if (fav.has('v' + i)) vv.push(vocRow(d, i)); });
    if (vv.length) out += '<div class="hgroup">Vocaboli</div>' + vv.join('');
    var ii = []; D.idiomi.forEach(function (d, i) { if (fav.has('i' + i)) ii.push(idiRow(d, i)); });
    if (ii.length) out += '<div class="hgroup">Modi di dire</div>' + ii.join('');
    var pp = []; (D.phrasal || []).forEach(function (d, i) { if (fav.has('p' + i)) pp.push(phrRow(d, i)); });
    if (pp.length) out += '<div class="hgroup">Phrasal verbs</div>' + pp.join('');
    var ww = []; (D.irregolari || []).forEach(function (d, i) { if (fav.has('irr' + i)) ww.push(verbRow(d, i)); });
    if (ww.length) out += '<div class="hgroup">Verbi irregolari</div>' + ww.join('');
    if (!out) out = '<div class="empty">Nessun preferito ancora.<br>Tocca il cuore accanto a una regola o parola per salvarla qui.</div>';
    return topBar('Preferiti', 'home') + '<main class="fade">' + out + '</main>';
  }

  /* ---------- render + events ---------- */
  function render() { snipTerm = ''; document.getElementById('screen').innerHTML = screenHtml(); renderTabs(); if (route.name === 'ascolto') lpStatus(); }
  function go(name, arg) { route = { name: name, arg: arg }; window.scrollTo(0, 0); render(); }

  function onAct(e, el) {
    var act = el.getAttribute('data-act'), arg = el.getAttribute('data-arg');
    if (act === 'go') go(arg);
    else if (act === 'go2') {
      if (arg.indexOf('racc:') === 0) { var i = +arg.slice(5); var t = (D.racconti[i].title.match(/^(.*?)\s*\(/) || [, D.racconti[i].title])[1].trim(); pushRecent({ id: arg, label: 'Racconto: ' + t }); go('racc', i); }
      else if (arg.indexOf('schema:') === 0) { openSchemaByTitle(arg.slice(7)); }
      else if (arg.indexOf('rule:') === 0) { var rn = +arg.slice(5); openRules.add(rn); go('regole'); setTimeout(function () { var rc = document.querySelector('.card[data-rule="' + rn + '"]'); if (rc) rc.scrollIntoView({ block: 'center' }); }, 50); }
    }
    else if (act === 'rule') {
      // apri/chiudi la card SUL POSTO, senza ricostruire la schermata (niente salto di scroll)
      var n = +arg, cardEl = el.closest('.card');
      var rOpen = cardEl ? cardEl.classList.contains('open') : openRules.has(n);
      if (rOpen) { openRules.delete(n); if (cardEl) cardEl.classList.remove('open'); }
      else {
        openRules.add(n); if (cardEl) cardEl.classList.add('open');
        var r = D.rules.find(function (x) { return x.n === n; });
        if (r) pushRecent({ id: 'rule:' + n, label: 'Regola ' + n + ': ' + r.title });
      }
    }
    else if (act.charAt(0) === 'l' && /^(lopt|lpause|lstop|lprev|lfull|ljump|lnext|lgrp|lall|lnone|lsel|lexport|lex|lrestore|lrestoreall|lexcur)$/.test(act)) { lclick(act, arg, el); }
    else if (act === 'schema') {
      // apri/chiudi la card dello schema SUL POSTO, senza ricostruire la schermata
      var si = +arg, schemaEl = el.closest('.schemecard');
      var sOpen = schemaEl ? schemaEl.classList.contains('open') : openSchemi.has(si);
      if (sOpen) { openSchemi.delete(si); if (schemaEl) schemaEl.classList.remove('open'); }
      else { openSchemi.add(si); if (schemaEl) schemaEl.classList.add('open'); }
    }
    else if (act === 'tempo') {
      // apri/chiudi la card del tempo verbale SUL POSTO, senza ricostruire la schermata
      var ti = +arg, tempoEl = el.closest('.schemecard');
      var tOpen = tempoEl ? tempoEl.classList.contains('open') : openTempi.has(ti);
      if (tOpen) { openTempi.delete(ti); if (tempoEl) tempoEl.classList.remove('open'); }
      else { openTempi.add(ti); if (tempoEl) tempoEl.classList.add('open'); }
    }
    else if (act === 'schemarow') {
      // evidenzia/rimuovi evidenziazione dalla riga SUL POSTO, senza ricostruire la schermata
      if (schemaHi.has(arg)) schemaHi.delete(arg); else schemaHi.add(arg);
      saveSchemaHi();
      if (el.tagName === 'TR') el.classList.toggle('hi');
    }
    else if (act === 'scradd') {
      var pp = hiParse(arg); if (!pp) return;
      scrTarget([rowToItem(D.schemi[pp.i], D.schemi[pp.i].rows[pp.ri])]);
    }
    else if (act === 'scrbulk') { scrTarget(hiItems(arg === 'all' ? null : +arg)); }
    else if (act === 'scrpick') { var sh = document.getElementById('scrsheet'); if (sh && sh._items) scrAdd(+arg, sh._items); closeSheet(); }
    else if (act === 'scrnew') { var sh2 = document.getElementById('scrsheet'), it2 = sh2 && sh2._items; var nm2 = window.prompt('Nome del nuovo discorso', ''); if (!nm2) return; scripts.push({ id: scrId(), name: nm2.trim(), items: [] }); saveScripts(); if (it2) scrAdd(scripts.length - 1, it2); closeSheet(); }
    else if (act === 'scrclose') { if (e.target && (e.target.id === 'scrsheet' || (e.target.closest && e.target.closest('.cancel')))) closeSheet(); }
    else if (act === 'scrnew2') { var nm3 = window.prompt('Nome del nuovo discorso', ''); if (!nm3) return; scripts.push({ id: scrId(), name: nm3.trim(), items: [] }); saveScripts(); render(); }
    else if (act === 'scropen') go('discorso', arg);
    else if (act === 'scrtr') { scrShowIt = !scrShowIt; save('scrShowIt', scrShowIt); render(); }
    else if (act === 'scrren') { var d1 = scripts[+arg], n1 = window.prompt('Nuovo nome', d1.name); if (n1) { d1.name = n1.trim(); saveScripts(); render(); } }
    else if (act === 'scrdel') { if (window.confirm('Eliminare il discorso «' + scripts[+arg].name + '»?')) { scripts.splice(+arg, 1); saveScripts(); go('discorsi'); } }
    else if (act === 'scrcopy') {
      var txt = scripts[+arg].items.map(function (x) { return x.en; }).join('\n');
      try { navigator.clipboard.writeText(txt).then(function () { toast('Testo copiato'); }); } catch (er) { toast('Copia non disponibile'); }
    }
    else if (act === 'scrplay') {
      var spa = arg.split(':'); lopts.dIt = spa[1] === '1'; lopts.mode = 'lezione'; save('listenOpts', lopts);
      LG.forEach(function (g) { lsel[g.id].clear(); }); lsel.discorsi.add(+spa[0]); saveLsel();
      go('ascolto'); lpStart();
    }
    else if (act === 'scrspk') { var q1 = arg.split(':'); speak(scripts[+q1[0]].items[+q1[1]].en); }
    else if (act === 'scrhi') {
      var qh = arg.split(':'), ith = scripts[+qh[0]] && scripts[+qh[0]].items[+qh[1]];
      if (ith) {
        ith.hi = !ith.hi; if (!ith.hi) delete ith.hi; saveScripts();
        var rowh = el.closest('.scritem'); if (rowh) { rowh.classList.toggle('hi', !!ith.hi); if (scrOnlyHi && !ith.hi) rowh.style.display = 'none'; }
        el.textContent = ith.hi ? '⭐' : '☆'; el.classList.toggle('on', !!ith.hi);
        var hb = document.querySelector('.scrhibtn'); if (hb && !scrOnlyHi) hb.textContent = '⭐ Solo evidenziate (' + scrHiCount(scripts[+qh[0]]) + ')';
      }
    }
    else if (act === 'scronlyhi') { scrOnlyHi = !scrOnlyHi; save('scrOnlyHi', scrOnlyHi); render(); window.scrollTo(0, 0); }
    else if (act === 'scrup' || act === 'scrdn') {
      var q2 = arg.split(':'), a1 = scripts[+q2[0]].items, k1 = +q2[1], k2 = act === 'scrup' ? k1 - 1 : k1 + 1;
      if (k2 >= 0 && k2 < a1.length) { var tmp = a1[k1]; a1[k1] = a1[k2]; a1[k2] = tmp; saveScripts(); render(); }
    }
    else if (act === 'scrrm') { var q3 = arg.split(':'); scripts[+q3[0]].items.splice(+q3[1], 1); saveScripts(); render(); }
    else if (act === 'scred') {
      var q4 = arg.split(':'), it4 = scripts[+q4[0]].items[+q4[1]], row = document.getElementById('si' + q4[1]);
      if (row) row.innerHTML = '<div class="scrt" style="width:100%"><textarea class="notearea" id="sced1" rows="3">' + esc(it4.en) + '</textarea><textarea class="notearea" id="sced2" rows="2" placeholder="Traduzione (facoltativa)">' + esc(it4.it || '') + '</textarea>' +
        '<div class="lnav"><button class="lmini" data-act="scrsave" data-arg="' + arg + '">Salva</button><button class="lmini" data-act="scrcancel">Annulla</button></div></div>';
    }
    else if (act === 'scrsave') { var q5 = arg.split(':'), it5 = scripts[+q5[0]].items[+q5[1]]; it5.en = document.getElementById('sced1').value.trim() || it5.en; it5.it = document.getElementById('sced2').value.trim(); saveScripts(); render(); }
    else if (act === 'scrcancel') render();
    else if (act === 'scrdedup') { var sd = scripts[+arg], sn = {}; sd.items = sd.items.filter(function (x) { var k = x.en.trim().toLowerCase(); if (sn[k]) return false; sn[k] = 1; return true; }); saveScripts(); render(); toast('Frasi ripetute tolte'); }
    else if (act === 'bakexp') {
      var bk = {}; try { for (var bi = 0; bi < localStorage.length; bi++) { var bkk = localStorage.key(bi); bk[bkk] = JSON.parse(localStorage.getItem(bkk)); } } catch (er) {}
      try { var ba = document.createElement('a'); ba.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'mioinglese', data: bk }, null, 1)], { type: 'application/json' })); ba.download = 'il-mio-inglese-backup.json'; document.body.appendChild(ba); ba.click(); ba.remove(); toast('Backup salvato'); } catch (er) {}
    }
    else if (act === 'screxport') {
      try { var ea = document.createElement('a'); ea.href = URL.createObjectURL(new Blob([JSON.stringify(scripts, null, 1)], { type: 'application/json' })); ea.download = 'discorsi.json'; document.body.appendChild(ea); ea.click(); ea.remove(); } catch (er) {}
    }
    else if (act === 'noteedit') { var nw = el.closest('.notewrap'); if (nw) noteEdit(arg, nw); }
    else if (act === 'notesave') {
      var nta = document.getElementById('notetxt'), nv = nta ? nta.value.trim() : '';
      if (nv) notes[arg] = nv; else delete notes[arg];
      saveNotes(); var nw2 = el.closest('.notewrap'); if (nw2) nw2.innerHTML = noteView(arg);
    }
    else if (act === 'notecancel') { var nw3 = el.closest('.notewrap'); if (nw3) nw3.innerHTML = noteView(arg); }
    else if (act === 'notedel') { delete notes[arg]; saveNotes(); var nw4 = el.closest('.notewrap'); if (nw4) nw4.innerHTML = noteView(arg); }
    else if (act === 'noteexport') {
      var exp = Object.keys(notes).filter(function (k) { return notes[k]; }).map(function (k) { return { id: k, dove: noteLabel(k), nota: notes[k] }; });
      try { var na = document.createElement('a'); na.href = URL.createObjectURL(new Blob([JSON.stringify(exp, null, 1)], { type: 'application/json' })); na.download = 'note.json'; document.body.appendChild(na); na.click(); na.remove(); } catch (er) {}
    }
    else if (act === 'hi') { schCat = 'Evidenziate'; save('schCat', schCat); go('schemi'); }
    else if (act === 'dopen') { var cdd = el.closest('.card'), dOpen = cdd ? cdd.classList.contains('open') : diaOpen.has(arg); if (dOpen) { diaOpen.delete(arg); if (cdd) cdd.classList.remove('open'); } else { diaOpen.add(arg); if (cdd) cdd.classList.add('open'); } }
    else if (act === 'fsit') { if (route.name !== 'conv') { convSit = arg; convTerm = ''; convMax = 60; go('conv'); return; } convSit = arg; convMax = 60; var qf = document.getElementById('q'); if (qf) qf.value = ''; convTerm = ''; var bf = document.getElementById('body'); if (bf) bf.innerHTML = convBody(''); window.scrollTo(0, 0); }
    else if (act === 'fpers') { convPers = +arg; convMax = 60; var qf2 = document.getElementById('q'); var bf2 = document.getElementById('body'); if (bf2) bf2.innerHTML = convBody(qf2 ? qf2.value : ''); }
    else if (act === 'fmore') { convMax += 60; var qf3 = document.getElementById('q'); var bf3 = document.getElementById('body'); var y1 = window.scrollY; if (bf3) bf3.innerHTML = convBody(qf3 ? qf3.value : ''); window.scrollTo(0, y1); }
    else if (act === 'fkit') { var fi = +arg; kitOver[fi] = isKit(fi) ? 0 : 1; save('kitOver', kitOver); var qf4 = document.getElementById('q'), bf4 = document.getElementById('body'), y2 = window.scrollY; if (route.name === 'conv') { if (bf4) bf4.innerHTML = convBody(qf4 ? qf4.value : ''); } else { el.textContent = isKit(fi) ? '⭐' : '☆'; el.classList.toggle('on', isKit(fi)); } window.scrollTo(0, y2); }
    else if (act === 'fcopy') { var ft = FR.F[+arg][0]; try { navigator.clipboard.writeText(ft).then(function () { toast('Frase copiata'); }); } catch (er) { toast('Copia non disponibile'); } }
    else if (act === 'fall') { convTerm = arg; convSit = 'kit'; go('conv'); }
    else if (act === 'fpgo') { convPers = +arg; convSit = 'kit'; convTerm = ''; go('conv'); }
    else if (act === 'archtab') { archTab = arg; var qa3 = document.getElementById('q'); if (qa3) qa3.value = ''; var ba3 = document.getElementById('body'); if (ba3) ba3.innerHTML = archBody(''); window.scrollTo(0, 0); }
    else if (act === 'oggi-t' || act === 'oggi-go') { var og = oggiState(); if (act === 'oggi-t') og.done[arg] = !og.done[arg]; else og.done[arg] = true; save('oggi', og); if (act === 'oggi-t') { render(); } else { var tg = OGGI.filter(function (x) { return x[0] === arg; })[0][3]; go(tg); } }
    else if (act === 'rq') { var qh = document.getElementById('q'), bh = document.getElementById('body'); if (qh && bh) { qh.value = arg; runSearch(arg, bh); } }
    else if (act === 'pa-sel') { parlaSel = arg; parlaModel = false; render(); }
    else if (act === 'pa-lv') { parlaLv = +arg; render(); }
    else if (act === 'pa-model') { parlaModel = !parlaModel; render(); }
    else if (act === 'pa-up') { parlaLv = Math.min(4, parlaLv + 1); parlaLeft = 30; if (parlaT) { clearInterval(parlaT); parlaT = null; } render(); toast('Livello ' + parlaLv); }
    else if (act === 'pa-start') {
      if (parlaT) { clearInterval(parlaT); parlaT = null; } parlaLeft = 30; var tmEl = document.getElementById('ptimer'); if (tmEl) tmEl.textContent = parlaLeft;
      parlaT = setInterval(function () { parlaLeft--; var t2 = document.getElementById('ptimer'); if (t2) t2.textContent = Math.max(parlaLeft, 0); if (parlaLeft <= 0) { clearInterval(parlaT); parlaT = null; parlaLeft = 30; toast('Tempo! Ora rifallo salendo di livello'); var og2 = oggiState(); og2.done.parla = true; save('oggi', og2); } }, 1000);
    }
    else if (act === 'srchwide') { searchInside = true; var qw = document.getElementById('q'), bw = document.getElementById('body'); if (qw && bw) runSearch(qw.value, bw); }
    else if (act === 'vochard') { vocHard = !vocHard; var qv = document.getElementById('q'); var bv = document.getElementById('body'); if (bv) bv.innerHTML = vocabBody(qv ? qv.value : ''); }
    else if (act === 'acctoggle') { accOn = !accOn; save('accOn', accOn); var qa2 = document.getElementById('q'), ba2 = document.getElementById('body'); if (ba2) ba2.innerHTML = testiBody(qa2 ? qa2.value : ''); }
    else if (act === 'testitab') { testiTab = arg; var qt = document.getElementById('q'); if (qt) qt.value = ''; var bt = document.getElementById('body'); if (bt) bt.innerHTML = testiBody(''); window.scrollTo(0, 0); }
    else if (act === 'dchip') { diaPers = arg; var qd = document.getElementById('q'); if (qd) qd.value = ''; var bd = document.getElementById('body'); if (bd) bd.innerHTML = diarioBody(''); window.scrollTo(0, 0); }
    else if (act === 'pdone') { if (persDone.has(arg)) persDone.delete(arg); else persDone.add(arg); savePers(); var bp = document.getElementById('body'), qp = document.getElementById('q'); var y0 = window.scrollY; if (bp) bp.innerHTML = diarioBody(qp ? qp.value : ''); window.scrollTo(0, y0); }
    else if (act === 'padd') { var tx = window.prompt('Cosa è in sospeso con ' + arg + '?'); if (tx && tx.trim()) { (persExtra[arg] = persExtra[arg] || []).push({ id: 'x' + Date.now(), t: tx.trim() }); savePers(); var bq = document.getElementById('body'); if (bq) bq.innerHTML = diarioBody(''); } }
    else if (act === 'gopend') { diaPers = 'sospeso'; go('diario'); }
    else if (act === 'wt-check') { var wt = document.getElementById('wtext'); wText = wt ? wt.value : ''; save('wtext', wText); wRes = wtResult(); var wr = document.getElementById('wres'); if (wr) wr.innerHTML = wRes; }
    else if (act === 'wt-clear') { wText = ''; save('wtext', ''); wRes = ''; var wt2 = document.getElementById('wtext'); if (wt2) wt2.value = ''; var wr2 = document.getElementById('wres'); if (wr2) wr2.innerHTML = ''; }
    else if (act === 'er-show') { var ec = erCur; if (!ec) return; document.getElementById('erres').innerHTML = '<div class="alr ok">✓ ' + esc(ec.r) + '</div>' + (ec.y ? '<div class="alwhy">' + esc(ec.y) + '</div>' : '') + '<div class="cbtns"><button class="cbtn save" data-act="er-ok">Lo sapevo ✓</button><button class="cbtn next" data-act="er-rev">Da rivedere ✗</button></div>'; }
    else if (act === 'er-ok' || act === 'er-rev') { var st2 = erStat(); if (erCur) { if (act === 'er-ok') { st2.ok[erCur.k] = 1; delete st2.rev[erCur.k]; } else { st2.rev[erCur.k] = 1; delete st2.ok[erCur.k]; } save('errStat', st2); } erCur = erPick(); render(); }
    else if (act === 'er-next') { erCur = erPick(); var ew = document.getElementById('erwrap'); if (ew) ew.innerHTML = erCard(); }
    else if (act === 'er-only') { erOnlyRev = !erOnlyRev; erCur = null; erSeen = {}; render(); }
    else if (act === 'er-reset') { if (confirm('Azzerare il ripasso degli errori?')) { save('errStat', { ok: {}, rev: {} }); render(); } }
    else if (act === 'al-mode') { alMode = arg; alCur = null; alSeen = {}; render(); }
    else if (act === 'al-next') { alCur = alPick(); var aw = document.getElementById('alwrap'); if (aw) aw.innerHTML = alCard(); }
    else if (act === 'al-opt') { var oc = alCur; if (!oc || oc.done) return; oc.done = true; var okq = (+arg === oc.x.a); var stq = alStat(); stq.n++; if (okq) { stq.ok++; delete stq.err[oc.k]; } else stq.err[oc.k] = 1; save('allenaStat', stq);
      var bts = document.querySelectorAll('.aloptb'); for (var bi = 0; bi < bts.length; bi++) { bts[bi].disabled = true; if (bi === oc.x.a) bts[bi].classList.add('right'); else if (bi === +arg) bts[bi].classList.add('wrong'); }
      document.getElementById('alres').innerHTML = '<div class="alr ' + (okq ? 'ok' : 'no') + '">' + (okq ? '✓ Giusto!' : '✗ Non è questa: la risposta giusta è ' + String.fromCharCode(65 + oc.x.a) + ')') + '</div><div class="alwhy">' + esc(oc.x.why) + '</div>';
      var s3 = document.querySelector('.alstat'); if (s3) s3.firstChild.nodeValue = '✓ ' + stq.ok + ' su ' + stq.n + ' · da ripassare: ' + Object.keys(stq.err).length + ' '; }
    else if (act === 'al-check') alCheck();
    else if (act === 'al-show') alShow();
    else if (act === 'al-only') { alOnlyErr = !alOnlyErr; alCur = null; alSeen = {}; render(); }
    else if (act === 'al-reset') { if (confirm('Azzerare il contatore e gli errori da ripassare?')) { save('allenaStat', { n: 0, ok: 0, err: {} }); render(); } }
    else if (act === 'wtoggle') { var wb = el.closest('.wbox'); wOpen = !(wb && wb.classList.contains('open')); if (wb) wb.classList.toggle('open', wOpen); }
    else if (act === 'wchip') { wgroup = (wgroup === arg) ? '' : arg; var hb = document.getElementById('body'); if (hb) hb.innerHTML = homeBody(''); }
    else if (act === 'wlink') { wgroup = arg; go('home'); setTimeout(function () { var wb = document.getElementById('wbox'); if (wb) wb.scrollIntoView({ block: 'start' }); }, 60); }
    else if (act === 'tent') { var trw = el.closest('tr'); if (trw) trw.classList.toggle('tentopen'); }
    else if (act === 'ruleord') { ruleOrd = ruleOrd === 'az' ? 'cat' : 'az'; save('ruleOrd', ruleOrd); var qr = document.getElementById('q'); var br = document.getElementById('body'); if (br) br.innerHTML = regoleBody(qr ? qr.value : ''); window.scrollTo(0, 0); }
    else if (act === 'schord') { schOrd = schOrd === 'az' ? 'orig' : 'az'; save('schOrd', schOrd); var qo = document.getElementById('q'); var bo = document.getElementById('body'); if (bo) bo.innerHTML = (route.name === 'racconti' ? testiBody : schemiBody)(qo ? qo.value : ''); window.scrollTo(0, 0); }
    else if (act === 'schcat') { if (route.name === 'racconti') convCat = arg; else { schCat = arg; save('schCat', schCat); } var qs = document.getElementById('q'); var bs = document.getElementById('body'); if (bs) bs.innerHTML = (route.name === 'racconti' ? testiBody : schemiBody)(qs ? qs.value : ''); window.scrollTo(0, 0); }
    else if (act === 'regcat') { regCat = arg; var qc = document.getElementById('q'); var bc = document.getElementById('body'); if (bc) bc.innerHTML = regoleBody(qc ? qc.value : ''); window.scrollTo(0, 0); }
    else if (act === 'regtag') { regTag = arg; var qc3 = document.getElementById('q'); var bc3 = document.getElementById('body'); if (bc3) bc3.innerHTML = regoleBody(qc3 ? qc3.value : ''); window.scrollTo(0, 0); }
    else if (act === 'ruletag') {
      var rtParts = arg.split(':'), rn = rtParts[0], k = rtParts[1];
      if (ruleTag[rn] === k) delete ruleTag[rn]; else ruleTag[rn] = k;
      saveRuleTag();
      // aggiorna SOLO la card interessata, senza ricostruire la schermata (niente salto di scroll)
      var cardEl3 = el.closest('.card');
      if (cardEl3) {
        var newTag = ruleTag[rn];
        cardEl3.querySelectorAll('.tagbtn').forEach(function (btn) {
          var bk = btn.getAttribute('data-arg').split(':')[1], on = newTag === bk;
          btn.classList.toggle('on', on);
          btn.style.background = on ? RULE_TAGS[bk].color : '';
          btn.style.color = on ? '#fff' : '';
        });
        var headEl = cardEl3.querySelector('.head');
        var oldDot = headEl.querySelector('.tagdot');
        if (oldDot) oldDot.remove();
        if (newTag) {
          var dotEl = document.createElement('span');
          dotEl.className = 'tagdot';
          dotEl.style.background = RULE_TAGS[newTag].color;
          dotEl.title = RULE_TAGS[newTag].label;
          headEl.insertBefore(dotEl, headEl.querySelector('.iconbtn.fav'));
        }
      }
      e.stopPropagation();
    }
    else if (act === 'fav') { if (fav.has(arg)) fav.delete(arg); else fav.add(arg); saveFav(); render(); e.stopPropagation(); }
    else if (act === 'speak') { speak(arg); e.stopPropagation(); }
    else if (act === 'reveal') { revealed = true; render(); }
    else if (act === 'know') { review.delete(card.id); saveReview(); pickCard(); render(); }
    else if (act === 'again') { review.add(card.id); saveReview(); pickCard(); render(); }
    else if (act === 'compose-check') {
      var cv = (document.getElementById('compose') || {}).value || '', box = document.getElementById('hints');
      if (!box) return;
      if (!cv.trim()) { box.innerHTML = '<div class="hint2">Scrivi prima una frase.</div>'; return; }
      var hs = checkSentence(cv);
      box.innerHTML = hs.length
        ? '<div class="hint2 warn"><b>Da controllare:</b>' + hs.map(function (h) { return '<div class="hi">' + esc(h) + '</div>'; }).join('') + '</div>'
        : '<div class="hint2 ok">Nessun errore tipico rilevato. Rileggi comunque, o incolla su LanguageTool per sicurezza.</div>';
    }
    else if (act === 'compose-save') {
      var sv = (document.getElementById('compose') || {}).value || '';
      if (!sv.trim()) return;
      var arr = load('composed', []); arr.unshift({ p: composePrompt.en, s: sv, d: new Date().toLocaleDateString('it-IT') }); save('composed', arr);
      var b = document.getElementById('hints'); if (b) b.innerHTML = '<div class="hint2 ok">Frase salvata. La ritrovi in “Le tue frasi salvate”.</div>';
    }
    else if (act === 'deck') { flashDeck = arg; save('flashDeck', flashDeck); card = null; pickCard(); render(); }
    else if (act === 'compose-next') { pickCompose(); go('componi'); }
    else if (act === 'compose-del') { var a3 = load('composed', []); a3.splice(+arg, 1); save('composed', a3); render(); }
  }
  /* Tap immediato: su iPhone il "click" a volte arriva in ritardo o va perso (card che non si aprono al primo tocco).
     Agiamo già al rilascio del dito (touchend) se il tocco è breve e fermo; il click successivo viene ignorato. */
  var tp = null, lastTouchAct = 0;
  document.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) { tp = null; return; }
    var tc = e.touches[0];
    tp = { x: tc.clientX, y: tc.clientY, t: Date.now(), el: e.target.closest ? e.target.closest('[data-act]') : null };
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!tp) return; var tc = e.touches[0];
    if (Math.abs(tc.clientX - tp.x) > 10 || Math.abs(tc.clientY - tp.y) > 10) tp = null;
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    var s = tp; tp = null;
    if (!s || !s.el || Date.now() - s.t > 600) return;
    var tg = e.target;
    if (tg.closest && tg.closest('input,textarea,select,label,a')) return;
    e.preventDefault();
    lastTouchAct = Date.now();
    onAct({ target: tg, stopPropagation: function () {}, preventDefault: function () {} }, s.el);
  }, { passive: false });
  document.addEventListener('click', function (e) {
    if (Date.now() - lastTouchAct < 700) return;
    var el = e.target.closest('[data-act]'); if (!el) return;
    onAct(e, el);
  });
  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'q' && (route.name === 'home' || route.name === 'conv')) pushQ(e.target.value);
    if (e.target && e.target.id === 'lvoice') { lopts.voice = e.target.value; save('listenOpts', lopts); try { speak('Hello, this is how I sound. Nice to meet you!'); } catch (x) {} return; }
    var id = e.target && e.target.id; if (id !== 'scrimp' && id !== 'noteimp' && id !== 'bakimp') return;
    var f = e.target.files && e.target.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      try {
        var arr = JSON.parse(rd.result), n = 0;
        if (id === 'bakimp') {
          var bd = arr && arr.data; if (!bd || arr.app !== 'mioinglese') { toast('File non valido'); return; }
          var gl = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (x) { return d; } };
          var sl = function (k, v) { localStorage.setItem(k, JSON.stringify(v)); };
          Object.keys(bd).forEach(function (k) {
            var inc = bd[k], cur = gl(k, null);
            if (cur == null) { sl(k, inc); n++; return; }
            if (k === 'scripts' && Array.isArray(inc)) {
              inc.forEach(function (d) { var c = cur.filter(function (x) { return x.id === d.id || x.name === d.name; })[0];
                if (!c) { cur.push(d); n += d.items.length; } else d.items.forEach(function (it) { if (!scrHas(c, it.en)) { c.items.push(it); n++; } }); });
              sl(k, cur);
            } else if (k === 'composed' && Array.isArray(inc)) {
              inc.forEach(function (c) { if (!cur.some(function (x) { return x.p === c.p; })) { cur.push(c); n++; } }); sl(k, cur);
            } else if (Array.isArray(inc) && Array.isArray(cur)) {
              inc.forEach(function (v) { if (cur.indexOf(v) < 0) { cur.push(v); n++; } }); sl(k, cur);
            } else if (inc && cur && typeof inc === 'object' && typeof cur === 'object') {
              Object.keys(inc).forEach(function (kk) {
                if (cur[kk] == null || cur[kk] === '') { cur[kk] = inc[kk]; n++; }
                else if (Array.isArray(inc[kk]) && Array.isArray(cur[kk])) inc[kk].forEach(function (v) { if (cur[kk].indexOf(v) < 0) { cur[kk].push(v); n++; } });
              }); sl(k, cur);
            }
          });
          toast(n ? 'Ripristinate ' + n + ' voci' : 'Niente di nuovo da ripristinare');
          setTimeout(function () { location.reload(); }, 900);
          return;
        }
        if (id === 'scrimp') {
          arr.forEach(function (d) {
            if (!d || !d.items) return;
            var cur = scripts.filter(function (x) { return x.id === d.id || x.name === d.name; })[0];
            if (!cur) { scripts.push({ id: d.id || scrId(), name: d.name || 'Discorso', items: d.items.slice() }); n += d.items.length; }
            else d.items.forEach(function (it) { if (!scrHas(cur, it.en)) { cur.items.push({ en: it.en, it: it.it }); n++; } });
          });
          saveScripts();
        } else {
          arr.forEach(function (x) { if (x && x.id && x.nota && !notes[x.id]) { notes[x.id] = x.nota; n++; } });
          saveNotes();
        }
        render(); toast(n ? 'Importate ' + n + ' voci' : 'Niente di nuovo da importare');
      } catch (er) { toast('File non valido'); }
    };
    rd.readAsText(f);
  });

  /* ---- Tooltip parola (passa il mouse o tocca) ---- */
  var wmap = null, wtip = null, wlast = '';
  function wmapBuild() {
    wmap = {};
    (D.vocab || []).forEach(function (d) {
      var k = (d.en || '').toLowerCase().replace(/^to\s+/, '').replace(/\s*\(.*\)$/, '').trim();
      if (k && /^[a-z'’-]+$/.test(k) && !wmap[k]) wmap[k] = d;
    });
    (D.racconti || []).forEach(function (r) { r.blocks.forEach(function (b) { if (b.t === 'pron') b.items.forEach(function (p) {
      var k = p.w.toLowerCase(); if (/^[a-z'’-]+$/.test(k) && !wmap[k]) wmap[k] = { en: p.w, it: '', extra: p.h.replace(/\s+[—–-]\s+.*$/, '') + ' ' + (p.h.indexOf('—') > -1 ? '' : '') };
    }); }); });
  }
  function wordInfo(w) {
    if (!wmap) wmapBuild();
    w = w.toLowerCase().replace(/’/g, "'");
    var c = [w, w + 's', w.replace(/'s$/, ''), w.replace(/s$/, ''), w.replace(/es$/, ''), w.replace(/ies$/, 'y'), w.replace(/ed$/, ''), w.replace(/ed$/, 'e'), w.replace(/d$/, ''), w.replace(/ied$/, 'y'), w.replace(/ing$/, ''), w.replace(/ing$/, 'e'), w.replace(/([a-z])\1ing$/, '$1'), w.replace(/([a-z])\1ed$/, '$1'), w.replace(/ly$/, '')];
    for (var i = 0; i < c.length; i++) if (c[i].length > 1 && wmap[c[i]]) return wmap[c[i]];
    return null;
  }
  function wordAt(x, y) {
    var r = null, n, o;
    if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(x, y);
    else if (document.caretPositionFromPoint) { var p = document.caretPositionFromPoint(x, y); if (p) { r = document.createRange(); r.setStart(p.offsetNode, p.offset); } }
    if (!r || !r.startContainer || r.startContainer.nodeType !== 3) return null;
    n = r.startContainer; o = r.startOffset;
    var t = n.nodeValue, a = o, b = o, W = /[A-Za-z'’]/;
    while (a > 0 && W.test(t.charAt(a - 1))) a--;
    while (b < t.length && W.test(t.charAt(b))) b++;
    var w = t.slice(a, b).replace(/^['’]+|['’]+$/g, '');
    return w.length > 1 ? w : null;
  }
  function wtipHide() { if (wtip) wtip.style.display = 'none'; wlast = ''; }
  function wtipShow(w, x, y) {
    var d = wordInfo(w); if (!d) { wtipHide(); return; }
    if (wlast === w) return; wlast = w;
    if (!wtip) { wtip = document.createElement('div'); wtip.className = 'wtip'; document.body.appendChild(wtip); }
    var sp = vsplit(d.extra), pr = (sp.pr || '').replace(/^⚠\s*/, '');
    wtip.innerHTML = '<b>' + esc(d.en) + '</b>' + (d.it ? ' — ' + esc(d.it) : '') + (pr ? '<div class="wtp">🔊 ' + esc(pr) + '</div>' : '');
    wtip.style.display = 'block';
    var wd = wtip.offsetWidth, lx = Math.max(8, Math.min(x - wd / 2, window.innerWidth - wd - 8));
    wtip.style.left = lx + 'px'; wtip.style.top = Math.max(8, y - wtip.offsetHeight - 14) + 'px';
  }
  function wtipEv(e) {
    var t = e.target;
    if (!t.closest || !t.closest('.plain,.marked,td,.exline,.acc,.scrtext,.ex')) { if (e.type === 'click') wtipHide(); return; }
    var w = wordAt(e.clientX, e.clientY);
    if (w) wtipShow(w, e.clientX, e.clientY); else wtipHide();
  }
  window._wordInfo = wordInfo;
  document.addEventListener('mouseover', function (e) { if (e.buttons) return; wtipEv(e); });
  document.addEventListener('mousemove', function (e) { if (e.target.closest && e.target.closest('.plain,.marked,td,.exline,.acc,.scrtext,.ex')) wtipEv(e); else wtipHide(); });
  document.addEventListener('click', wtipEv);
  document.addEventListener('scroll', wtipHide, true);
  document.addEventListener('input', function (e) {
    if (e.target.id === 'wtext') { wText = e.target.value; save('wtext', wText); return; }
    if (e.target.id === 'wit') { wIt = e.target.value; save('wit', wIt); return; }
    if (e.target.id === 'lq') { lexq = e.target.value; var rs = document.getElementById('lqres'); if (rs) rs.innerHTML = lqResults(); return; }
    if (e.target.id !== 'q') return;
    var b = document.getElementById('body'); if (!b) return;
    var term = e.target.value;
    if (term !== lastTerm) { searchInside = false; lastTerm = term; }
    runSearch(term, b);
  });
  function runSearch(term, b) {
    smMiss = 0; snipTerm = (term || '').trim().toLowerCase();
    if (route.name === 'home') b.innerHTML = homeBody(term);
    else if (route.name === 'regole') b.innerHTML = regoleBody(term);
    else if (route.name === 'vocab') b.innerHTML = vocabBody(term);
    else if (route.name === 'frasi') b.innerHTML = frasiBody(term);
    else if (route.name === 'phrasal') b.innerHTML = phrasalBody(term);
    else if (route.name === 'irregolari') b.innerHTML = irregolariBody(term);
    else if (route.name === 'schemi') b.innerHTML = schemiBody(term);
    else if (route.name === 'racconti') b.innerHTML = testiBody(term);
    else if (route.name === 'canzoni') b.innerHTML = canzoniBody(term);
    else if (route.name === 'diario') b.innerHTML = diarioBody(term);
    else if (route.name === 'conv') b.innerHTML = convBody(term);
    else if (route.name === 'gramm') b.innerHTML = grammBody(term);
    else if (route.name === 'archivio') b.innerHTML = archBody(term);
    highlight(b, term); snipTerm = '';
    if (term.trim() && b.querySelector('.empty')) {
      var q = 'Come si dice in inglese (o cosa significa): ' + term.trim() + '? Rispondi in modo breve, con un esempio.';
      b.insertAdjacentHTML('beforeend', '<a class="askclaude" href="https://claude.ai/new?q=' + encodeURIComponent(q) + '" target="_blank" rel="noopener">✨ Chiedi a Claude: “' + esc(term.trim()) + '”</a>');
    }
    if (term.trim() && !searchInside && smMiss > 0) b.insertAdjacentHTML('beforeend', '<button class="lmini widebtn" data-act="srchwide">🔎 Mostra anche i risultati dentro altre parole</button>');
  }
  /* evidenzia il termine cercato nei risultati */
  function highlight(root, term) {
    term = (term || '').trim().toLowerCase();
    if (term.length < 2) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false), nodes = [], n;
    while ((n = walker.nextNode())) { if (n.nodeValue.toLowerCase().indexOf(term) >= 0) nodes.push(n); }
    var short = term.length <= 3, L = 'a-zà-ÿ0-9', er = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var hre = searchInside ? new RegExp(er, 'gi') : new RegExp('(^|[^' + L + '])(' + er + ')' + (short ? '(?![' + L + '])' : ''), 'gi');
    nodes.forEach(function (node) {
      var txt = node.nodeValue, i = 0, mm, frag = document.createDocumentFragment(), any = false;
      hre.lastIndex = 0;
      while ((mm = hre.exec(txt)) !== null) {
        var p = searchInside ? mm.index : mm.index + mm[1].length, len = term.length;
        if (!len) break;
        any = true;
        if (p > i) frag.appendChild(document.createTextNode(txt.slice(i, p)));
        var m = document.createElement('mark'); m.textContent = txt.slice(p, p + len); frag.appendChild(m);
        i = p + len; hre.lastIndex = i;
      }
      if (!any) return;
      if (i < txt.length) frag.appendChild(document.createTextNode(txt.slice(i)));
      node.parentNode.replaceChild(frag, node);
    });
  }

  /* ---------- ASCOLTO (lettura continua, timer, ripetizione, esporta) ---------- */
  var LG = [
    { id: 'regole', label: 'Regole', n: function () { return D.rules.length; }, name: function (i) { return D.rules[i].n + '. ' + D.rules[i].title; } },
    { id: 'schemi', label: 'Schemi', n: function () { return (D.schemi || []).length; }, name: function (i) { return D.schemi[i].title; } },
    { id: 'tempi', label: 'Tempi verbali', n: function () { return (D.tempi || []).length; }, name: function (i) { return D.tempi[i].tense; } },
    { id: 'vocab', label: 'Vocabolario', n: function () { return D.vocab.length; }, name: function (i) { return D.vocab[i].en + ' — ' + D.vocab[i].it; } },
    { id: 'frasi', label: 'Modi di dire', n: function () { return D.idiomi.length; }, name: function (i) { return D.idiomi[i].en; } },
    { id: 'discorsi', label: 'I miei discorsi', n: function () { return scripts.length; }, name: function (i) { return scripts[i].name; } },
    { id: 'phrasal', label: 'Phrasal verbs', n: function () { return (D.phrasal || []).length; }, name: function (i) { return D.phrasal[i].pv; } }
  ];
  var lsel = {}, lopen = {}, lexcl = load('listenExcl', {}), lexq = '';
  function saveLexcl() { save('listenExcl', lexcl); }
  (function () { var s = load('listenSel', {}); LG.forEach(function (g) { lsel[g.id] = new Set(s[g.id] || []); }); })();
  function saveLsel() { var o = {}; LG.forEach(function (g) { o[g.id] = Array.from(lsel[g.id]); }); save('listenSel', o); }
  var lopts = load('listenOpts', { min: 30, loop: true, rate: 0.9, mode: 'lezione' });
  var lp = { gen: 0, playing: false, paused: false, queue: [], idx: 0, endAt: 0, timer: null, wake: null };
  var IT_WORDS = /\b(che|il|lo|la|le|gli|di|del|della|dei|per|non|è|con|un|una|si|mai|sempre|quando|dopo|prima|come|sono|ho|hai|ha|ci|mi|ti|al|nel|più|anche|se|ma|da|in|su|o|e)\b/gi;
  function langOf(s) { var m = s.match(IT_WORDS); var w = s.split(/\s+/).length; return (/[àèéìòù]/.test(s) || (m && m.length / w > 0.25)) ? 'it' : 'en'; }
  function clean(s) { return (s || '').replace(/\*\*|\[\[|\]\]/g, '').replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim(); }
  var EN_FN = new Set('the a an is are was were be been being am i you he she it we they me him her us them my your his its our their this that these those and or but if so to of in on at for from with without by as not no do does did done doing have has had having can could will would shall should may might must there here what who which whose when where why how all any some many much more most very too also just only still even ever never always usually often yes please thanks thank hello hi okay ok one two three four five six seven eight nine ten like love want need get got go goes went going make made take took come came say said tell told know knew think see saw look give gave find found work live eat ate drink drank play speak spoke talk read write wrote buy bought ask learn study try use help call feel put keep let leave left about after before again ago because between during into over under up down out off than then now today yesterday tomorrow week month year day night morning time people friend friends man men woman women child children home house city name good bad big small old new young long short nice great happy sad tired ready right wrong sorry well really maybe something anything nothing someone anyone everyone each every both either neither own same other another next last first second present perfect simple continuous past future conditional passive'.split(' '));
  var IT_FN = new Set('il lo la le gli i un uno una di del dello della dei degli delle da dal dalla dai nel nella nei nelle sul sulla al alla ai alle con per tra fra su in a e o ma se che chi cui non è sono sei siamo siete era erano ho hai ha abbiamo hanno essere avere fare fatto fa si mi ti ci vi lo ne come quando dove perché quindi anche più meno molto poco tanto sempre mai già ancora solo prima dopo mentre durante questo questa questi queste quello quella quelle suo sua suoi sue mio mia miei mie tuo tua nostro nostra loro ogni tutto tutti tutte altro altra altri stesso stessa dentro fuori sopra sotto davanti dietro insieme senza verso circa oppure invece quindi dunque quale quali quanto quanti parola parole frase frasi verbo verbi nome nomi regola uso usa usare si usa vuole vogliono serve vanno va vengono viene può possono deve devono significa vuol dire esempio esempi errore errori giusto sbagliato attenzione nota sempre mai spesso presente passato futuro persone cose luogo luoghi tempo tempi azione azioni abitudine abitudini'.split(' '));
  var LEX = null;
  function tok(s) { return (s || '').toLowerCase().replace(/[^a-zàèéìòùçñ'’\- ]/g, ' ').split(/\s+/).filter(Boolean); }
  function buildLex() {
    var en = {}, it = {};
    function add(m, s) { tok(s).forEach(function (w) { m[w] = (m[w] || 0) + 1; }); }
    D.vocab.forEach(function (v) { add(en, v.en); add(it, v.it); });
    D.idiomi.forEach(function (v) { add(en, v.en + ' ' + v.extra); add(it, v.it); });
    (D.phrasal || []).forEach(function (v) { add(en, v.pv + ' ' + v.ex + ' ' + v.eq); add(it, v.it); });
    (D.tempi || []).forEach(function (x) { add(en, [x.attivoEn, x.passivoEn, x.negAttEn, x.negPasEn].join(' ')); add(it, [x.attivoIt, x.passivoIt, x.negAttIt, x.negPasIt, x.quando].join(' ')); });
    D.rules.forEach(function (r) { r.items.forEach(function (i) { if (i.t === 'right') add(en, i.s); }); });
    LEX = { en: en, it: it };
  }
  function wlang(w) {
    var c = w.toLowerCase().replace(/^[^a-zàèéìòù']+|[^a-zàèéìòù']+$/g, '');
    if (!c) return null;
    if (/[àèéìòù]/.test(c)) return 'it';
    if (/'|’/.test(c) && /^(i|you|he|she|it|we|they|that|there|what|who|don|doesn|didn|isn|aren|wasn|weren|haven|hasn|hadn|won|can|couldn|wouldn|shouldn)[’']/.test(c)) return 'en';
    if (/[’']s$/.test(c) || /n[’']t$/.test(c)) return 'en';
    if (EN_FN.has(c) && IT_FN.has(c)) return null;
    if (IT_FN.has(c)) return 'it';
    if (EN_FN.has(c)) return 'en';
    if (!LEX) buildLex();
    var e = LEX.en[c] || 0, i = LEX.it[c] || 0;
    if (e > i) return 'en'; if (i > e) return 'it';
    if (c.length > 3 && /[aeiouàèéìòù]$/.test(c) && !/^[A-Z]/.test(w)) return 'it';
    if (/[bcdfghklmnpqrstvwxyz]$/.test(c) && c.length > 2) return 'en';
    return null;
  }
  function splitLang(text, base) {
    var toks = text.replace(/\s*[→=]\s*/g, ' , ').split(/\s+/).filter(Boolean);
    var labs = toks.map(function (w) { return wlang(w); }), orig = labs.slice();
    // parole neutre: ereditano dalla vicina più prossima
    var last = null;
    for (var i = 0; i < labs.length; i++) { if (labs[i]) last = labs[i]; else labs[i] = last; }
    last = null;
    for (var j = labs.length - 1; j >= 0; j--) { if (labs[j]) last = labs[j]; else labs[j] = last || base; }
    for (var m = 1; m < labs.length - 1; m++) {
      if (orig[m] === null && labs[m - 1] === labs[m + 1] && labs[m] !== labs[m - 1] && !EN_FN.has(toks[m].toLowerCase().replace(/[^a-z']/g, '')) && !IT_FN.has(toks[m].toLowerCase())) labs[m] = labs[m - 1];
    }
    // una lingua diversa da quella di base, se dura meno di 3 parole, si legge con la voce di base (meno cambi di voce = più comprensibile)
    var runs = [], r0 = null;
    labs.forEach(function (l, k) { if (r0 && r0.l === l) r0.e = k; else { r0 = { l: l, s: k, e: k }; runs.push(r0); } });
    runs.forEach(function (r) { if (r.l !== base && (r.e - r.s + 1) < 3) for (var q = r.s; q <= r.e; q++) labs[q] = base; });
    var out = [], cur = null;
    toks.forEach(function (w, k) {
      if (cur && cur.l === labs[k]) cur.t += ' ' + w; else { cur = { l: labs[k], t: w }; out.push(cur); }
    });
    return out;
  }
  var segGroup = 0, curKey = '';
  function pushL(a, l, t) {
    t = clean(t); if (!t) return;
    segGroup++;
    splitLang(t, l).forEach(function (s) { var x = s.t.replace(/^[,\s]+|[,\s]+$/g, ''); if (/[a-zA-Zàèéìòù]/.test(x)) a.push({ l: s.l, t: x, g: segGroup, k: curKey }); });
  }
  function buildSegs(g, i) {
    var a = []; curKey = g + ':' + i;
    if (g === 'regole') {
      var r = D.rules[i]; pushL(a, 'it', 'Regola ' + r.n + '. ' + r.title);
      var au = r.items.some(function (it) { return it.t === 'audio'; });
      if (au) { r.items.forEach(function (it) { if (it.t === 'audioit') pushL(a, 'it', it.s); else if (it.t === 'audio') a.push({ l: 'en', t: clean(it.s), g: ++segGroup, k: curKey }); }); return a; }
      r.items.forEach(function (it, ii) { curKey = 'regole:' + i + ':' + ii; if (it.t === 'exp') pushL(a, 'it', it.s); else if (it.t === 'right') it.s.split(/\s{2,}\/\s{2,}|\s·\s/).forEach(function (x) { pushL(a, 'en', x); }); });
    } else if (g === 'schemi') {
      var s = D.schemi[i]; pushL(a, 'it', s.title);
      if (s.blocks) {
        s.blocks.forEach(function (b, bi) {
          if (b.h) pushL(a, 'it', b.h);
          (b.rows || []).forEach(function (r, ri) {
            curKey = 'schemi:' + i + ':b' + bi + ':' + ri;
            if (b.type === 'flow') { pushL(a, 'it', r.q); pushL(a, 'en', r.ex); pushL(a, 'it', r.it); }
            else if (b.type === 'rows') { pushL(a, 'en', r.key); pushL(a, 'en', r.ex); pushL(a, 'it', r.it); }
            else if (b.type === 'grid') { r.cells.forEach(function (c) { pushL(a, 'en', c.t); }); }
            else if (b.type === 'mod') { pushL(a, 'en', r.k); pushL(a, 'it', r.f); r.ex.forEach(function (x) { pushL(a, 'en', x[0]); pushL(a, 'it', x[1]); }); }
          });
        });
      } else {
        var skipFirst = /^sbagliato|^il mio tentativo/i.test(s.cols[0] || '');
        s.rows.forEach(function (r, ri) {
          curKey = 'schemi:' + i + ':' + ri;
          if (String(r[0]).charAt(0) === '§') { pushL(a, 'it', String(r[0]).slice(1)); return; }
          r.forEach(function (c, ci) {
            if (skipFirst && ci === 0) return;
            var first = String(c).split('\n')[0];
            first.split(/\s·\s/).forEach(function (x) { pushL(a, langOf(x), x); });
          });
        });
      }
      curKey = 'schemi:' + i + ':note'; if (s.note) pushL(a, 'it', s.note);
    } else if (g === 'tempi') {
      var t = D.tempi[i]; pushL(a, 'en', t.tense); pushL(a, 'it', t.quando);
      [['costrAttiva', 'attivoEn', 'attivoIt', 'Attivo'], ['costrNegAtt', 'negAttEn', 'negAttIt', 'Negativo'], ['costrPassiva', 'passivoEn', 'passivoIt', 'Passivo']].forEach(function (k) {
        if (t[k[1]]) { curKey = 'tempi:' + i + ':' + k[3]; pushL(a, 'it', k[3] + '. ' + (t[k[0]] || '')); pushL(a, 'en', t[k[1]]); pushL(a, 'it', t[k[2]]); }
      });
    } else if (g === 'vocab') { var v = D.vocab[i]; pushL(a, 'en', v.en.replace(/\(.*?\)/g, '')); pushL(a, 'it', v.it.replace(/\(.*?\)/g, '')); }
    else if (g === 'frasi') { var d = D.idiomi[i]; pushL(a, 'en', d.en); pushL(a, 'it', d.it.replace(/\(.*?\)/g, '')); pushL(a, 'en', d.extra); }
    else if (g === 'discorsi') {
      var sc = scripts[i], gd = ++segGroup;
      (sc ? sc.items : []).forEach(function (it, ii) {
        curKey = 'discorsi:' + i + ':' + ii;
        if (lopts.dIt) { if (it.en) pushL(a, 'en', it.en); if (it.it) pushL(a, 'it', it.it); return; }
        // discorso intero: tutto in inglese, di seguito, spezzato per frasi solo per non tagliare l'audio
        var parts = (normEn(clean(it.en)).match(/[^.!?]+[.!?]*/g) || []).map(function (x) { return x.trim(); }).filter(Boolean), buf = '';
        parts.forEach(function (x) { buf = buf ? buf + ' ' + x : x; if (buf.length >= 28) { a.push({ l: 'en', t: buf, g: gd, k: curKey, pause: 250 }); buf = ''; } });
        if (buf) a.push({ l: 'en', t: buf, g: gd, k: curKey, pause: 250 });
      });
      if (!lopts.dIt && a.length) a[a.length - 1].pause = 2000;
    }
    else if (g === 'phrasal') { var p = D.phrasal[i]; pushL(a, 'en', p.pv); pushL(a, 'it', p.it); pushL(a, 'en', p.ex); }
    return a;
  }
  function buildQueue(raw) {
    var q = [];
    LG.forEach(function (g) { Array.from(lsel[g.id]).sort(function (x, y) { return x - y; }).forEach(function (i) { if (i < g.n()) buildSegs(g.id, i).forEach(function (s) { s.src = g.id; if (raw || !lexcl[s.k]) q.push(s); }); }); });
    var itBy = {};
    q.forEach(function (s) { if (s.l === 'it') (itBy[s.k] = itBy[s.k] || []).push(s.t); });
    q.forEach(function (s) { if (s.l === 'en' && itBy[s.k]) s.tr = itBy[s.k].slice(0, 2).join(' — '); });
    if (raw || lopts.mode !== 'sonno') return q;
    // modalità sonno: solo frasi inglesi (niente parole singole tranne dal Vocabolario), senza doppioni, ognuna ripetuta 2 volte, lenta, con pause lunghe
    var seen = {}, out = [], gid = 0;
    q.forEach(function (s) {
      if (s.l !== 'en') return;
      var nw = s.t.split(/\s+/).length;
      if (nw < 2 && s.src !== 'vocab') return;
      if (nw > 28) return;
      var k = s.t.toLowerCase(); if (seen[k]) return; seen[k] = 1;
      gid++;
      out.push({ l: 'en', t: s.t, g: gid, k: s.k, tr: s.tr, pause: 2500, wpm: 125, sleep: true });
      out.push({ l: 'en', t: s.t, g: gid, k: s.k, tr: s.tr, pause: 5000, wpm: 125, sleep: true });
    });
    return out;
  }
  function pickVoice(l) {
    return bestVoice(l);
  }
  function lpStatus(msg) {
    var el = document.getElementById('lpstat'); if (!el) return;
    var left = lp.endAt ? Math.max(0, Math.round((lp.endAt - Date.now()) / 60000)) : 0;
    var cur = lp.queue[lp.idx] || {}, full = lpSeq() && lopts.full !== false, body;
    if (full) {
      body = '<div class="lcur lfull">' + lp.queue.map(function (x, k) { return x.g === cur.g ? '<span class="lseg' + (k === lp.idx ? ' lhl' : '') + '" data-act="ljump" data-arg="' + k + '">' + esc(x.t) + ' </span>' : ''; }).join('') + '</div>';
    } else body = '<div class="lcur"><b>' + esc(cur.t || '') + '</b>' + (cur.tr ? '<div class="ltr">' + esc(cur.tr) + '</div>' : '') + '</div>';
    if (lpSeq()) body += '<button class="lmini" data-act="lfull">' + (full ? 'Mostra una frase per volta' : 'Mostra il discorso intero') + '</button> ';
    el.innerHTML = msg || (lp.playing ? (lp.paused ? '⏸ In pausa' : '▶︎ In ascolto') + ' · frase ' + (lp.idx + 1) + '/' + lp.queue.length + (lp.endAt ? ' · si spegne tra ' + left + ' min' : '') + body +
      '<button class="lmini" data-act="lexcur">🚫 Togli questa frase dall\'ascolto</button>' : 'Pronta.');
    if (full && lp.playing && lp.shown !== lp.idx) { lp.shown = lp.idx; var hl = el.querySelector('.lhl'); if (hl && hl.scrollIntoView) try { hl.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} }
    var pb = document.getElementById('lpbtn'); if (pb) pb.textContent = lp.playing ? (lp.paused ? '▶︎ Riprendi' : '⏸ Pausa') : '▶︎ Avvia ascolto';
    var sb = document.getElementById('lsbtn'); if (sb) sb.style.display = lp.playing ? '' : 'none';
    var nb = document.getElementById('lnav'); if (nb) nb.style.display = lp.playing ? '' : 'none';
  }
  function lpLater(fn, ms) { clearTimeout(lp.tm); lp.tm = setTimeout(fn, ms); }
  function lpStep() {
    if (!lp.playing || lp.paused) return;
    if (lp.endAt && Date.now() >= lp.endAt) { lpStop('⏹ Spento automaticamente.'); return; }
    if (lp.idx >= lp.queue.length) { if (lopts.loop) lp.idx = 0; else { lpStop('✓ Finito.'); return; } }
    var s = lp.queue[lp.idx], myGen = ++lp.gen;
    var u = new SpeechSynthesisUtterance(s.l === 'en' ? normEn(s.t) : s.t); u.lang = s.l === 'it' ? 'it-IT' : 'en-GB'; u.rate = s.sleep ? 0.72 : (s.l === 'it' ? Math.min(1, lopts.rate + 0.05) : lopts.rate);
    var v = pickVoice(s.l); if (v) { u.voice = v; u.lang = v.lang; }
    var nx = lp.queue[lp.idx + 1], gap = s.pause || ((nx && nx.g === s.g) ? 120 : 600);
    var done = false, next = function () { if (done || myGen !== lp.gen || lp.paused) return; done = true; lp.idx++; lpLater(lpStep, gap); };
    u.onend = next; u.onerror = next;
    lpStatus();
    speechSynthesis.speak(u);
  }
  function lpWake() { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (w) { lp.wake = w; }).catch(function () {}); } catch (e) {} }
  function lpStart() {
    if (!('speechSynthesis' in window)) { lpStatus('Questo dispositivo non supporta la lettura vocale.'); return; }
    lp.queue = buildQueue();
    if (!lp.queue.length) { lpStatus('Seleziona almeno un contenuto.'); return; }
    unlockVoice();
    speechSynthesis.cancel(); lp.gen++; clearTimeout(lp.tm);
    lp.playing = true; lp.paused = false; lp.idx = 0;
    lp.endAt = lopts.min ? Date.now() + lopts.min * 60000 : 0;
    lpWake(); lpStep();
  }
  function lpStop(msg) {
    lp.playing = false; lp.paused = false; lp.gen++; clearTimeout(lp.tm);
    try { speechSynthesis.cancel(); } catch (e) {}
    try { if (lp.wake) lp.wake.release(); } catch (e) {} lp.wake = null;
    lpStatus(msg || 'Fermato.');
  }
  function lpPause() {
    if (!lp.playing) { lpStart(); return; }
    if (lp.paused) { lp.paused = false; lpWake(); lpStep(); }   // riprende dalla stessa frase
    else { lp.paused = true; lp.gen++; clearTimeout(lp.tm); try { speechSynthesis.cancel(); } catch (e) {} }
    lpStatus();
  }
  function lpGroupStart(i) { while (i > 0 && lp.queue[i - 1] && lp.queue[i].g === lp.queue[i - 1].g) i--; return Math.max(0, i); }
  function lpJump(i) {
    if (!lp.playing) return;
    lp.idx = Math.min(Math.max(0, i), lp.queue.length - 1);
    lp.gen++; clearTimeout(lp.tm); try { speechSynthesis.cancel(); } catch (e) {}
    lpStatus();
    if (!lp.paused) lpLater(lpStep, 150);
  }
  function lpSeq() { var c = lp.queue[lp.idx]; return !!(c && c.src === 'discorsi' && !lopts.dIt); }
  function lpPrev() { if (lpSeq()) { lpJump(Math.max(0, lp.idx - 1)); return; } var gs = lpGroupStart(lp.idx); lpJump(lp.idx > gs ? gs : lpGroupStart(Math.max(0, gs - 1))); }
  function lpNext() { if (lpSeq()) { lpJump(Math.min(lp.queue.length - 1, lp.idx + 1)); return; } var i = lp.idx; while (i < lp.queue.length - 1 && lp.queue[i + 1].g === lp.queue[lp.idx].g) i++; lpJump(Math.min(i + 1, lp.queue.length - 1)); }
  setInterval(function () { if (lp.playing && !lp.paused) lpStatus(); }, 5000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && lp.playing && !lp.paused) lpWake(); });
  function voiceOpts() {
    var o = '<option value="">Automatica (la migliore disponibile)</option>';
    try { speechSynthesis.getVoices().filter(function (x) { return /^en(-|_)/i.test(x.lang) && !BAD_V.test(x.name); }).forEach(function (x) { o += '<option value="' + esc(x.name) + '"' + (lopts.voice === x.name ? ' selected' : '') + '>' + esc(x.name) + ' (' + x.lang + ')</option>'; }); } catch (e) {}
    return o;
  }
  try { speechSynthesis.addEventListener('voiceschanged', function () { var s = document.getElementById('lvoice'); if (s) s.innerHTML = voiceOpts(); }); } catch (e) {}
  function lopt(label, key, vals, fmt) {
    return '<div class="lrow"><div class="llab">' + label + '</div><div class="tagbar">' + vals.map(function (v) {
      return '<button class="tagbtn lchip' + (lopts[key] === v ? ' on' : '') + '" data-act="lopt" data-arg="' + key + ':' + v + '">' + fmt(v) + '</button>';
    }).join('') + '</div></div>';
  }
  function lqResults() {
    var s = (lexq || '').toLowerCase().trim(); if (s.length < 2) return '';
    var seen = {}, out = '';
    buildQueue(true).forEach(function (x) {
      if (seen[x.k]) return;
      if (x.t.toLowerCase().indexOf(s) < 0) return;
      seen[x.k] = 1;
      if (Object.keys(seen).length > 15) return;
      out += '<div class="lxrow"><span>' + esc(x.t) + '</span>' + (lexcl[x.k] ? '<em>tolta</em>' : '<button class="lmini" data-act="lex" data-arg="' + esc(x.k) + '" data-txt="' + esc(x.t) + '">🚫 Togli</button>') + '</div>';
    });
    return out || '<div class="lnote">Nessuna frase trovata.</div>';
  }
  function ascoltoScreen() {
    var tot = 0, nseg = 0; LG.forEach(function (g) { tot += lsel[g.id].size; });
    var out = topBar('Ascolto', 'home') + '<main class="fade" id="body">' +
      '<div class="lnote">Scegli cosa ascoltare, imposta durata e ripetizione, poi premi Avvia. <b>Per ascoltare di notte:</b> tieni lo schermo acceso (Impostazioni › Schermo › Blocco automatico › Mai, e in carica) oppure usa i file audio qui sotto: la voce dell\'app si ferma se lo schermo si blocca.</div>' +
      '<div class="card lplayer"><div id="lpstat" class="lstat"></div>' +
      '<div class="lnav" id="lnav" style="display:none"><button class="lmini" data-act="lprev">⏮ Indietro</button><button class="lmini" data-act="lnext">Avanti ⏭</button></div>' +
      '<button class="bigbtn" id="lpbtn" data-act="lpause">▶︎ Avvia ascolto</button>' +
      '<button class="bigbtn alt" id="lsbtn" data-act="lstop" style="display:none">⏹ Ferma</button></div>' +
      lopt('Modalità', 'mode', ['lezione', 'sonno'], function (v) { return v === 'sonno' ? '🌙 Sonno: solo inglese, lento, in loop' : '📖 Lezione: italiano + inglese'; }) +
      lopt('Durata (poi si spegne)', 'min', [15, 30, 60, 90, 120, 0], function (v) { return v ? v + ' min' : '∞'; }) +
      lopt('Quando finisce la lista', 'loop', [false, true], function (v) { return v ? '🔁 Ripeti' : 'Ferma'; }) +
      '<div class="lrow"><div class="llab">Voce inglese</div><select id="lvoice" class="vsel">' + voiceOpts() + '</select></div>' +
      lopt('Velocità', 'rate', [0.7, 0.8, 0.9, 1], function (v) { return '×' + v; }) +
      '<div class="hgroup">Contenuti (' + tot + ' selezionati)</div>';
    LG.forEach(function (g) {
      var n = g.n(), c = lsel[g.id].size, open = lopen[g.id];
      out += '<div class="card lgrp"><div class="head" data-act="lgrp" data-arg="' + g.id + '"><span class="ctitle">' + g.label + '<span class="cdesc">' + c + ' / ' + n + ' selezionati</span></span><span class="chev" style="transform:rotate(' + (open ? 90 : 0) + 'deg)">›</span></div>' +
        '<div class="lacts"><button class="lmini" data-act="lall" data-arg="' + g.id + '">Tutti</button><button class="lmini" data-act="lnone" data-arg="' + g.id + '">Nessuno</button><button class="lmini" data-act="lgrp" data-arg="' + g.id + '">' + (open ? 'Chiudi elenco' : 'Scegli…') + '</button></div>';
      if (open) {
        out += '<div class="llist">';
        for (var i = 0; i < n; i++) out += '<label class="litem"><input type="checkbox" data-act="lsel" data-arg="' + g.id + ':' + i + '"' + (lsel[g.id].has(i) ? ' checked' : '') + '><span>' + esc(g.name(i)) + '</span></label>';
        out += '</div>';
      }
      out += '</div>';
    });
    out += '<div class="hgroup">Togli frasi dall\'ascolto</div><div class="lnote">Cerca una frase o una parola tra i contenuti selezionati e premi 🚫 per toglierla (insieme alla sua traduzione). Durante l\'ascolto puoi anche premere «Togli questa frase».</div>' +
      '<div class="search"><input id="lq" type="search" placeholder="es. chestnuts" autocomplete="off" value="' + esc(lexq) + '"></div><div id="lqres">' + lqResults() + '</div>';
    var ek = Object.keys(lexcl);
    if (ek.length) out += '<div class="hgroup">Frasi tolte (' + ek.length + ')</div>' + ek.map(function (k) { return '<div class="lxrow"><span>' + esc(lexcl[k]) + '</span><button class="lmini" data-act="lrestore" data-arg="' + esc(k) + '">Rimetti</button></div>'; }).join('') + '<button class="bigbtn alt" data-act="lrestoreall">Rimetti tutte</button>';
    out += '<div class="hgroup">File audio (per iPod, iPhone, Musica)</div><div class="lnote">Esporta la selezione come testo, poi sul Mac lancia lo script <b>Crea_audio.py</b> (nella cartella Inglese) per ottenere un file audio da copiare sul dispositivo: va avanti anche a schermo bloccato.</div>' +
      '<button class="bigbtn alt" data-act="lexport">⬇︎ Esporta selezione per audio</button><div id="lexp" class="lnote"></div></main>';
    return out;
  }
  function lclick(act, arg, el) {
    if (act === 'lopt') { var k = arg.split(':'); var val = k[1] === 'true' ? true : k[1] === 'false' ? false : (isNaN(+k[1]) ? k[1] : +k[1]); lopts[k[0]] = val; save('listenOpts', lopts); el.parentNode.querySelectorAll('.lchip').forEach(function (b) { b.classList.remove('on'); }); el.classList.add('on'); }
    else if (act === 'lpause') lpPause();
    else if (act === 'lstop') lpStop();
    else if (act === 'lprev') lpPrev();
    else if (act === 'lfull') { lopts.full = lopts.full === false; save('listenOpts', lopts); lpStatus(); }
    else if (act === 'ljump') lpJump(+arg);
    else if (act === 'lnext') lpNext();
    else if (act === 'lgrp') { lopen[arg] = !lopen[arg]; render(); }
    else if (act === 'lall') { var g = LG.filter(function (x) { return x.id === arg; })[0]; for (var i = 0; i < g.n(); i++) lsel[arg].add(i); saveLsel(); render(); }
    else if (act === 'lnone') { lsel[arg].clear(); saveLsel(); render(); }
    else if (act === 'lsel') { var p = arg.split(':'); if (lsel[p[0]].has(+p[1])) lsel[p[0]].delete(+p[1]); else lsel[p[0]].add(+p[1]); saveLsel(); }
    else if (act === 'lex') { lexcl[arg] = el.getAttribute('data-txt') || arg; saveLexcl(); render(); }
    else if (act === 'lrestore') { delete lexcl[arg]; saveLexcl(); render(); }
    else if (act === 'lrestoreall') { lexcl = {}; saveLexcl(); render(); }
    else if (act === 'lexcur') {
      var cs = lp.queue[lp.idx]; if (!cs || !cs.k) return;
      lexcl[cs.k] = cs.t; saveLexcl();
      var before = lp.queue.slice(0, lp.idx).filter(function (x) { return x.k !== cs.k; }).length;
      lp.queue = lp.queue.filter(function (x) { return x.k !== cs.k; });
      lp.gen++; try { speechSynthesis.cancel(); } catch (e) {}
      lp.idx = before; if (lp.idx >= lp.queue.length && !lopts.loop) { lpStop('✓ Finito.'); return; }
      lpLater(lpStep, 200);
    }
    else if (act === 'lexport') {
      var q = buildQueue(), e = document.getElementById('lexp');
      if (!q.length) { if (e) e.textContent = 'Seleziona almeno un contenuto.'; return; }
      var txt = q.map(function (s) { return s.l + '\t' + s.t + '\t' + s.g + '\t' + (s.pause ? s.pause / 1000 : '') + '\t' + (s.wpm || ''); }).join('\n');
      try { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = 'ascolto.txt'; document.body.appendChild(a); a.click(); a.remove(); } catch (er) {}
      if (e) e.textContent = q.length + ' frasi esportate in ascolto.txt (cartella Download). Sul Mac: python3 Crea_audio.py ascolto.txt';
    }
  }

  /* ---------- service worker ---------- */
  if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js').catch(function () {}); }

  var route = { name: 'home' };
  var openRules = new Set();
  render();
})();
