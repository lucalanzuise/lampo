{
const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('lampo.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('lampo.' + k, JSON.stringify(v)); } catch {} },
};
const home = $('home'), game = $('game'), timer = $('timer'), num = timer.firstElementChild;

/* ---------- sezioni ---------- */
const decks = window.SEZIONI.map(s => ({ ...s, domande: [...new Set(s.domande.map(d => d.trim()).filter(Boolean))] }));
if (decks.length > 1) decks.unshift({ id: 'tutte', titolo: ['Mischia', 'Tutto'], colori: ['#8b5cff', '#4a28e8'],
  domande: [...new Set(decks.flatMap(d => d.domande))] });

const tile = (l, x, r, c) => `<g transform="translate(${x} 118) rotate(${r})"><rect x="-41" y="-118" width="82" height="112" rx="14" fill="#fff" stroke="#0b0b0c" stroke-width="5"/><text y="-42" text-anchor="middle" font-family="Lilita" font-size="66" fill="${c}">${l}</text></g>`;
const art = (letters, c) => `<svg class="art" viewBox="0 0 240 190" aria-hidden="true"><g transform="translate(0 18)">${tile(letters[0], 66, -17, c)}${tile(letters[2], 174, 17, c)}${tile(letters[1], 120, 0, c)}</g><path d="M133 92l-46 56h27l-10 42 48-60h-28z" fill="#ffc107" stroke="#0b0b0c" stroke-width="6" stroke-linejoin="round"/></svg>`;
const LETTERS = ['MIX', 'ABC', 'NOI', 'OPS', 'STU', 'DEF'];

$('logo').textContent = window.NOME_GIOCO;
decks.forEach((d, i) => {
  const b = document.createElement('button');
  b.className = 'deck';
  b.style.setProperty('--a', d.colori[0]); b.style.setProperty('--b', d.colori[1]);
  b.innerHTML = art(d.lettere || LETTERS[i % LETTERS.length], d.colori[1]) + '<span class="n"></span><span class="sticker"><i></i><i></i></span>';
  b.querySelector('.n').textContent = d.domande.length + ' domande';
  b.querySelectorAll('i').forEach((el, k) => { el.textContent = d.titolo[k] ?? ''; if (el.textContent.length > 9) el.style.fontSize = 12 / el.textContent.length + 'em'; });
  b.setAttribute('aria-label', d.titolo.join(' '));
  b.onclick = () => cur === i ? start() : b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  $('decks').append(b);
  $('dots').append(document.createElement('i'));
});
let cur = -1;
const cards = [...$('decks').children];
function pick() {
  const mid = innerWidth / 2;
  let best = 0, dist = Infinity;
  cards.forEach((c, i) => { const r = c.getBoundingClientRect(), d = Math.abs((r.left + r.right) / 2 - mid); if (d < dist) { dist = d; best = i; } });
  if (best === cur) return;
  cur = best;
  cards.forEach((c, i) => c.classList.toggle('on', i === cur));
  [...$('dots').children].forEach((c, i) => c.classList.toggle('on', i === cur));
  $('start').style.setProperty('--a', decks[cur].colori[0]);
  $('start').style.setProperty('--b', decks[cur].colori[1]);
  $('start').disabled = !decks[cur].domande.length;
}
$('dots').style.visibility = decks.length > 1 ? '' : 'hidden';
$('decks').addEventListener('scroll', pick, { passive: true });
pick();

/* ---------- domande a caso, senza ripetizioni finché non finiscono ---------- */
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
let deck, last, played = new Set();   // played = domande uscite in questa partita
function draw() {
  const seen = new Set(store.get('viste.' + deck.id, []));
  // mai una domanda già uscita in questa partita; di preferenza una mai vista nemmeno nelle precedenti
  let left = deck.domande.filter(d => !seen.has(d) && !played.has(d));
  if (!left.length) {
    seen.clear();
    left = deck.domande.filter(d => !played.has(d));
  }
  if (!left.length) {   // uscite tutte in questa partita: si ricomincia il giro
    played.clear();
    left = deck.domande.filter(d => d !== last);
    if (!left.length) left = deck.domande;
  }
  last = shuffle([...left])[0];
  seen.add(last); played.add(last);
  store.set('viste.' + deck.id, [...seen]);
  return last;
}

/* ---------- suoni ---------- */
let ac, soundOn = store.get('suoni', true);
function beep(f, len = .09, vol = .2, type = 'triangle') {
  if (!soundOn || !ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
}
const buzz = p => { if (soundOn) navigator.vibrate?.(p); };
function drawSound() {
  $('sound').innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/>' + (soundOn ? '<path d="M17 9a4 4 0 010 6"/>' : '<path d="M17 10l4 4M21 10l-4 4"/>') + '</svg>';
  $('sound').setAttribute('aria-pressed', soundOn);
}
$('sound').onclick = () => { soundOn = !soundOn; store.set('suoni', soundOn); drawSound(); };
drawSound();

/* ---------- voce: legge la domanda (audio registrato, altrimenti la voce del telefono) ---------- */
let voiceOn = store.get('voce', true), voice, turnId = 0;
const VOCI = window.VOCI || {}, buffers = new Map();
function loadVoice(q) {
  if (!VOCI[q] || !ac) return Promise.resolve(null);
  if (!buffers.has(q)) {
    if (buffers.size > 6) buffers.delete(buffers.keys().next().value);
    buffers.set(q, fetch('voci/' + VOCI[q] + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).catch(() => { buffers.delete(q); return null; }));
  }
  return buffers.get(q);
}
function hush() {
  turnId++;
  try { voice?.stop(); } catch {}
  voice = null;
  window.speechSynthesis?.cancel();
}
async function speak(q) {
  hush();
  if (!voiceOn) return;
  const id = turnId, b = await loadVoice(q);
  if (id !== turnId || !voiceOn || game.hidden || game.dataset.s !== 'play') return;
  if (b) {
    voice = ac.createBufferSource(); voice.buffer = b; voice.connect(ac.destination);
    voice.start(ac.currentTime + .12);
  } else if (window.speechSynthesis && !paused) {
    const u = new SpeechSynthesisUtterance(q);
    u.lang = 'it-IT'; u.rate = 1.15; u.volume = 1;
    const it = speechSynthesis.getVoices().find(v => /^it/i.test(v.lang)); if (it) u.voice = it;
    speechSynthesis.speak(u);
  }
}
function setVoice(on) {
  voiceOn = on; store.set('voce', on);
  document.querySelectorAll('.voice').forEach(b => b.setAttribute('aria-pressed', on));
  if (!on) hush();
}
document.querySelectorAll('.voice').forEach(b => b.onclick = () => {
  setVoice(!voiceOn);
  if (voiceOn && !game.hidden && game.dataset.s === 'play' && !paused) speak(last);
});
setVoice(voiceOn);
// scarica gli audio poco per volta, così la voce funziona anche senza internet
async function saveVoices() {
  try {
    const c = await caches.open('voci-lampo'), names = new Set(Object.values(VOCI).map(n => new URL('voci/' + n + '.mp3', location).href));
    const have = new Set((await c.keys()).map(r => r.url));
    for (const u of have) if (!names.has(u)) await c.delete(u);
    for (const u of names) if (!have.has(u)) { const r = await fetch(u); if (r.ok && !(await c.match(u))) await c.put(u, r); }
  } catch {}
}
if ('caches' in window) setTimeout(saveVoices, 2500);

/* ---------- schermo sempre acceso ---------- */
let lock;
async function awake() { try { if (!game.hidden) lock = await navigator.wakeLock?.request('screen'); } catch {} }

/* ---------- domanda leggibile da 2 o 4 lati (la scelta resta salvata) ---------- */
let sides = store.get('lati', 2) === 4 ? 4 : 2;
function setSides(n) {
  sides = n; store.set('lati', n);
  $('card').classList.toggle('quattro', n === 4);
  [...$('sides').children].forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === n));
}
[...$('sides').children].forEach(b => b.onclick = () => setSides(+b.dataset.n));
setSides(sides);

/* ---------- partita ---------- */
let loop, left, ends, shown, step, paused = false, lockTap = 0;
function run(seconds, onTick, onEnd) {
  clearInterval(loop); setPaused(false);
  ends = performance.now() + seconds * 1000; shown = null; left = null;
  step = () => {
    const ms = ends - performance.now();
    if (ms <= 0) { clearInterval(loop); loop = 0; onEnd(); return; }
    const n = Math.ceil(ms / 1000);
    if (n !== shown) { shown = n; onTick(n); }
  };
  step(); loop = setInterval(step, 50);
}
function hold() { if (loop) { left = ends - performance.now(); clearInterval(loop); loop = 0; } ac?.suspend?.(); window.speechSynthesis?.pause(); }
function go() {
  if (paused || document.hidden || game.hidden || !(left > 0)) return;
  ac?.resume?.(); window.speechSynthesis?.resume();
  ends = performance.now() + left; left = null; loop = setInterval(step, 50);
}
function setPaused(p) {
  paused = p;
  game.classList.toggle('paused', p);
  $('pause').setAttribute('aria-label', p ? 'Riprendi' : 'Pausa');
}
function replay(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

function start() {
  pick();
  deck = decks[cur];
  if (!deck.domande.length) return;
  played.clear();
  try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch {}
  try { navigator.audioSession.type = voiceOn ? 'playback' : 'ambient'; } catch {}   // iPhone: la voce si sente anche col tasto silenzioso
  game.style.setProperty('--a', deck.colori[0]); game.style.setProperty('--b', deck.colori[1]);
  $('deck-name').textContent = deck.titolo.join(' ');
  home.hidden = true; game.hidden = false; game.dataset.s = 'count';
  history.pushState({ game: 1 }, '');
  awake();
  run(3, n => { $('count').textContent = n; replay($('count'), 'tick'); beep(440, .15); buzz(30); }, question);
}
function question() {
  hush(); ac?.resume?.(); window.speechSynthesis?.resume();
  game.dataset.s = 'play';
  const q = draw();
  game.querySelectorAll('.half p').forEach(p => p.textContent = q);
  fit();
  replay($('card'), 'enter');
  speak(q);
  timer.classList.remove('hot');
  beep(880, .22);
  run(window.SECONDI, n => {
    num.textContent = n; replay(num, 'tick');
    timer.classList.toggle('hot', n <= 5);
    if (n <= 5) beep(620, .08);
  }, () => { hush(); game.dataset.s = 'over'; beep(170, .6, .3, 'sawtooth'); buzz([120, 60, 200]); });
}
function next() {
  const now = performance.now();
  if (now - lockTap < 450) return;   // evita di saltare una domanda col doppio tocco
  lockTap = now;
  question();
}
function fit() {   // un solo carattere per tutti i lati: il più grande che ci sta ovunque
  const halves = [...game.querySelectorAll('.half')].filter(h => h.offsetWidth);
  let s = Math.min(46, halves[0].clientWidth / 7);
  for (; s > 11; s--) {
    halves.forEach(h => h.firstElementChild.style.fontSize = s + 'px');
    if (halves.every(h => h.scrollHeight <= h.clientHeight && h.scrollWidth <= h.clientWidth)) break;
  }
}
function leave() {
  hush(); ac?.resume?.();
  clearInterval(loop); loop = 0; left = null;
  game.hidden = true; home.hidden = false;
  try { lock?.release(); } catch {}
}
$('start').onclick = start;
$('next').onclick = $('big-next').onclick = next;
$('pause').onclick = () => { if (paused) { setPaused(false); go(); } else { hold(); setPaused(true); } };
$('quit').onclick = () => history.back();
addEventListener('popstate', leave);
addEventListener('resize', () => { if (!game.hidden && game.dataset.s === 'play') fit(); if (!home.hidden) pick(); });
document.addEventListener('visibilitychange', () => {   // se esci dall'app il tempo si ferma
  if (document.hidden) hold();
  else {
    awake(); if (!paused) ac?.resume?.();
    go();
  }
});

/* ---------- anteprima: 3 pagine, solo al primo avvio ---------- */
const intro = $('intro'), pages = $('pages');
$('intro-n').textContent = new Set(decks.flatMap(d => d.domande)).size;
[-20, -10, 10, 20, 0].forEach(r => {
  const c = document.createElement('div');
  c.className = 'deck'; c.innerHTML = cards[0].innerHTML;
  c.style.cssText = cards[0].style.cssText + `;--r:${r}deg`;
  c.querySelector('.n').remove();
  document.querySelector('.fan').append(c);
});
window.ANTEPRIMA.forEach(q => {
  const c = document.createElement('div'), t = document.createElement('span'), n = document.createElement('b');
  t.textContent = q; n.textContent = window.SECONDI; c.append(t, n);
  document.querySelector('.four').append(c);
});
let page = 0;
function turn() {
  page = Math.round(pages.scrollLeft / pages.clientWidth) || 0;
  [...$('intro-dots').children].forEach((d, i) => d.classList.toggle('on', i === page));
  const end = page === 2;
  $('intro-next').textContent = end ? 'Inizia partita' : 'Avanti';
  $('intro-menu').classList.toggle('off', !end);
  $('intro-skip').style.visibility = end ? 'hidden' : '';
}
pages.addEventListener('scroll', turn, { passive: true });
function openIntro() { intro.hidden = false; home.inert = true; pages.scrollLeft = 0; turn(); }
function closeIntro() { store.set('anteprima', true); intro.hidden = true; home.inert = false; }
$('intro-next').onclick = () => {
  if (page < 2) pages.scrollTo({ left: (page + 1) * pages.clientWidth, behavior: 'smooth' });
  else { closeIntro(); start(); }
};
$('intro-skip').onclick = $('intro-menu').onclick = closeIntro;
$('intro-again').onclick = () => { $('help-box').close(); openIntro(); };
const firstTime = !store.get('anteprima', false);

/* ---------- finestre e installazione ---------- */
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('help').onclick = () => $('help-box').showModal();

const ua = navigator.userAgent;
const ios = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
// iPhone: Apple non permette ai siti di installare, quindi si guida la persona. I passi stanno in alto,
// così restano visibili quando si apre il menu Condividi; la freccia indica dove si trova.
function guideIphone() {
  const up = /CriOS|EdgiOS/.test(ua) || !/iPhone|iPod/.test(ua);
  const row = (icon, html) => `<li><i><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg></i><span>${html}</span></li>`;
  $('install-now').hidden = true;
  $('install-box').classList.add('guide');
  $('how').innerHTML = '<ul>'
    + row('<path d="M8 9H5v12h14V9h-3M12 15V2M8 6l4-4 4 4"/>', `Tocca <b>Condividi</b> ${up ? 'in alto' : 'in basso'}<small>Non lo vedi? È dentro il menu •••</small>`)
    + row('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/>', 'Scorri e tocca <b>Aggiungi alla schermata Home</b>')
    + row('<path d="M4 12l5 6L20 6"/>', 'Tocca <b>Aggiungi</b> e apri il gioco dalla Home')
    + `</ul><p class="tip">Manca “Aggiungi alla schermata Home”? Apri questa pagina in Safari e riprova.</p><div class="arrow${up ? ' up' : ''}" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3v17M5 13l7 7 7-7"/></svg></div>`;
}
function openInstall() {
  const e = window.installEvent;
  const auto = e || ios;
  $('install-now').hidden = !auto;
  $('install-box').classList.remove('guide');
  $('how').innerHTML = auto ? '<p style="margin-bottom:18px">Lo trovi tra le tue app. Funziona anche senza internet.</p>'
    : '<ol><li>Apri il menu <b>⋮</b> del browser (meglio Chrome).</li><li>Tocca <b>Installa app</b> o <b>Aggiungi a schermata Home</b>.</li><li>Conferma, poi apri il gioco dalla schermata Home.</li></ol>';
  if (!$('install-box').open) $('install-box').showModal();
}
if (!installed) {
  $('install-open').hidden = false;
  $('install-open').onclick = openInstall;
  if (ios || /Android/.test(ua)) {   // prima si installa, poi si vede l'anteprima (dentro l'app)
    if (firstTime) {
      $('install-box').classList.add('first');
      $('install-box').addEventListener('close', () => { $('install-box').classList.remove('first'); openIntro(); }, { once: true });
    }
    openInstall();
  } else if (firstTime) openIntro();
  addEventListener('install-ready', () => { if ($('install-box').open) openInstall(); });
}
else if (firstTime) openIntro();
$('install-now').onclick = async () => {
  if (ios) return guideIphone();
  const e = window.installEvent; if (!e) return;
  window.installEvent = null;
  e.prompt();
  const { outcome } = await e.userChoice;
  if (outcome === 'accepted') {
    $('install-open').hidden = $('install-now').hidden = true;
    $('install-title').textContent = 'Fatto!';
    $('how').innerHTML = '<p style="margin-bottom:18px">Tra qualche secondo trovi <b></b> tra le tue app. Aprilo da lì.</p>';
    $('how').querySelector('b').textContent = window.NOME_GIOCO;
    $('install-skip').textContent = 'Continua qui';
  } else openInstall();
};
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
