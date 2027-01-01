// SFH Emergency Medicine Question Bank.
// Data: data/subjects.json, data/index.json ([id, topic, source, flags]), data/<subject>.json (full questions),
// data/search.json (plain text), data/readings.json. Question text is the PDF's own, already escaped, with only <b> and <i> tags.
{
const $ = (s, r = document) => r.querySelector(s), main = $('#main');
const KEY = 'sfh-em-bank-v1', APP = 'sfh-em-bank';
const SRC = ['Other', 'Rosen’s', 'Tintinalli', 'First Part', 'Second Part', 'First Part 2025', 'Second Part 2025'];
const DUP = 1, PIC = 2, NOKEY = 4, FIXED = 8;
const FIX = {key: 'Answer corrected', text: 'Explanation corrected', conflict: 'Conflicting answers in the file', update: 'Guidance updated'};
const right = (q, l) => l === q.a || (q.a2 || []).includes(l);
const fmt = n => n.toLocaleString('en-US'), pct = (a, b) => b ? Math.round(a / b * 100) : 0;

/* ---------- saved progress ---------- */
// ans[id] = [choice, 1 right | 0 wrong | -1 unscored, times answered, last time in ms]
const blank = () => ({ans: {}, flag: {}, note: {}, read: {}, set: {subs: [], src: [], status: 'new', dup: true, pic: false, order: 'order', n: 20, mode: 'study'}, ses: null});
let P = blank();
const adopt = o => { const b = blank(); for (const k of ['ans', 'flag', 'note', 'read']) if (o?.[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) b[k] = o[k]; if (o?.set) Object.assign(b.set, o.set); if (o?.ses?.ids) b.ses = o.ses; return b; };
try { P = adopt(JSON.parse(localStorage.getItem(KEY))); } catch { /* storage blocked: progress lasts for this visit */ }
let saveT, storageOK = true;
const flush = () => { clearTimeout(saveT); try { localStorage.setItem(KEY, JSON.stringify(P)); storageOK = true; } catch { storageOK = false; } };
const save = () => { clearTimeout(saveT); saveT = setTimeout(flush, 250); };
addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => document.hidden && flush());

/* ---------- data ---------- */
let SUB = [], IDX = [], BY = new Map(), READ = [];
const cache = {};
const getJSON = u => cache[u] ||= fetch(u).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).catch(e => { delete cache[u]; throw e; });
const subOf = id => id.slice(0, id.lastIndexOf('-')), sub = c => SUB.find(s => s.c === c);
const topicName = q => q.topic === 'Other' ? `Other ${sub(q.s).n.toLowerCase()}` : q.topic;
async function getQ(id) { const l = await getJSON(`data/${subOf(id)}.json`); l.byId ||= new Map(l.map(q => [q.id, q])); return l.byId.get(id); }

/* ---------- small helpers ---------- */
let toastT; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); };
const bar = p => `<div class="bar"><i style="width:${p}%"></i></div>`;
const count = list => { let done = 0, ok = 0, scored = 0; for (const q of list) { const a = P.ans[q.id]; if (a) { done++; if (a[1] >= 0) { scored++; ok += a[1]; } } } return {n: list.length, done, ok, scored}; };
const go = h => { if (location.hash === '#' + h) route(); else location.hash = h; };
const pic = ([, src, w, h, width], alt) => `<button class="pic" data-zoom aria-label="Enlarge picture" style="width:${Math.max(width || 60, 45)}%"><img data-src="${src}" width="${w}" height="${h}" alt="${alt}" loading="lazy"></button>`;
// PDF blocks to HTML: 'p' paragraph, 'h' heading, 1-5 bullet level, 'c1'-'c5' text continuing a bullet, 'img' picture
function blocks(B, alt = 'Picture from the question bank') {
  let h = '', d = 0; const close = to => { while (d > to) { h += '</li></ul>'; d--; } };
  for (const b of B) {
    const k = b[0];
    if (k === 'img') { h += pic(b, alt); continue; }
    if (typeof k === 'number') {
      if (k > d) { while (d < k) { h += d + 1 < k ? '<ul><li style="list-style:none">' : '<ul><li>'; d++; } }
      else { close(k); h += '</li><li>'; }
      h += b[1];
    } else if (k[0] === 'c') h += d ? `<p>${b[1]}</p>` : `<p>${b[1]}</p>`;
    else { close(0); h += k === 'h' ? `<h4>${b[1]}</h4>` : `<p>${b[1]}</p>`; }
  }
  close(0); return h;
}

// Pictures sit eight to a file in data URIs: 'img/013.webp' is item 5 of pics/2.json
new MutationObserver(() => main.querySelectorAll('img[data-src]').forEach(async im => {
  const n = +im.dataset.src.match(/\d+/)[0] - 1; im.removeAttribute('data-src');
  try { im.src = (await getJSON(`pics/${(n >> 3) + 1}.json`))[n % 8]; } catch { im.alt = 'Picture did not load. Reopen the question to try again.'; }
})).observe(main, {childList: true, subtree: true});

/* ---------- navigation ---------- */
const I = {home: 'M12 3 2 12h3v8h5v-6h4v6h5v-8h3z', practice: 'M4 4h16v3H4zm0 6.5h16v3H4zM4 17h10v3H4z', library: 'M4 4h6a2 2 0 0 1 2 2 2 2 0 0 1 2-2h6v14h-6a2 2 0 0 0-2 2 2 2 0 0 0-2-2H4z', progress: 'M4 13h4v7H4zm6-5h4v12h-4zm6-4h4v16h-4z', about: 'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 10c5 0 8 2.5 8 6H4c0-3.5 3-6 8-6z'};
const NAV = [['home', 'Home'], ['practice', 'Practice'], ['library', 'Readings'], ['progress', 'Progress'], ['about', 'About']];
$('#nav').innerHTML = NAV.map(([h, n]) => `<a href="#${h}" data-n="${h}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[h]}"/></svg>${n}</a>`).join('');
function show(html, tab) { main.innerHTML = html; document.querySelectorAll('#nav a').forEach(a => a.dataset.n === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); scrollTo(0, 0); }

/* ---------- home ---------- */
function home() {
  const c = count(IDX), p = pct(c.done, c.n), L = 2 * Math.PI * 88 * .8, s = P.ses;
  show(`<section class="hero two glass"><div><h1>Emergency medicine question bank</h1>
    <p class="lead" style="margin-top:12px">${fmt(c.n)} questions in ${SUB.length} subjects, each with the SFH team’s explanation where one was written.</p>
    <div class="row">${s && !s.done ? `<a class="btn" href="#session">Continue: ${s.i + 1} of ${s.ids.length}</a>` : `<button class="btn" data-act="quick">Start 20 new questions</button>`}<a class="btn alt" href="#practice">Build a quiz</a><a class="btn alt" href="#search">Search</a></div></div>
    <div><div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="rg"><stop stop-color="#4f97f7"/><stop offset="1" stop-color="#b48bf0"/></linearGradient></defs><g fill="none" stroke-width="9" stroke-linecap="round" transform="rotate(126 100 100)"><circle cx="100" cy="100" r="88" stroke="#fff" stroke-dasharray="${L} 999"/>${p ? `<circle cx="100" cy="100" r="88" stroke="url(#rg)" stroke-dasharray="${L * p / 100} 999"/>` : ''}</g></svg><div><b>${p}<small>%</small></b><span>${fmt(c.done)} answered</span></div></div></div></section>
    <div class="stats"><div class="stat"><b>${c.scored ? pct(c.ok, c.scored) + '%' : '–'}</b>correct</div><div class="stat"><b>${fmt(c.scored - c.ok)}</b>to review</div><div class="stat"><b>${fmt(Object.keys(P.flag).length)}</b>flagged</div></div>
    <h2>Subjects</h2><div class="cards">${SUB.map(s => { const k = count(s.q); return `<a class="card" href="#s-${s.c}"><h3>${esc(s.n)}</h3><span class="small muted">${k.n} questions</span><span class="small" style="margin-bottom:8px">${k.done ? pct(k.done, k.n) + '% done' : 'Not started'}</span>${bar(pct(k.done, k.n))}</a>`; }).join('')}</div>`, 'home');
}

/* ---------- subject ---------- */
function subject(c) {
  const s = sub(c); if (!s) return home(); const k = count(s.q);
  const rd = READ.filter(r => r.s === c);
  show(`<section class="panel glass"><div class="row"><h1 class="grow">${esc(s.n)}</h1><a class="btn alt" href="#library-${c}">${rd.length} ${rd.length === 1 ? 'reading' : 'readings'}</a></div>
    <p class="muted" style="margin:10px 0">${k.done} of ${k.n} answered${k.scored ? `, ${pct(k.ok, k.scored)}% correct` : ''}</p>${bar(pct(k.done, k.n))}
    <div class="row" style="margin-top:16px"><button class="btn" data-act="start" data-s="${c}">Practise all ${k.n}</button><button class="btn alt" data-act="start" data-s="${c}" data-f="new">Unanswered only</button>${k.scored > k.ok ? `<button class="btn alt" data-act="start" data-s="${c}" data-f="wrong">Review ${k.scored - k.ok} wrong</button>` : ''}</div></section>
    <h2>Topics</h2><div class="list">${s.t.map((t, i) => { const l = s.q.filter(q => q.ti === i), n = count(l); return `<button class="item" data-act="start" data-s="${c}" data-t="${i}"><b>${esc(l[0] ? topicName(l[0]) : t)}</b><span class="small">${n.done}/${n.n}${n.scored ? ` · ${pct(n.ok, n.scored)}%` : ''}</span>${bar(pct(n.done, n.n))}</button>`; }).join('')}</div>`, 'home');
}

/* ---------- building a quiz ---------- */
const STATUS = {all: 'All', new: 'Not answered', wrong: 'Answered wrong', flag: 'Flagged', note: 'With my notes', fix: 'Corrected'};
const pass = (q, f) => f === 'new' ? !P.ans[q.id] : f === 'wrong' ? P.ans[q.id]?.[1] === 0 : f === 'flag' ? !!P.flag[q.id] : f === 'note' ? !!P.note[q.id] : f === 'fix' ? !!(q.f & FIXED) : true;
const pool = () => { const s = P.set; return IDX.filter(q => (!s.subs.length || s.subs.includes(q.s)) && (!s.src.length || s.src.includes(q.src)) && pass(q, s.status) && (!s.dup || !(q.f & DUP)) && (!s.pic || q.f & PIC)); };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
function begin(ids, mode, title, i = 0) { if (!ids.length) return toast('No questions match that choice'); P.ses = {ids, i, mode, title, a: {}, t0: Date.now(), done: 0}; save(); go('session'); }
function practice() {
  const s = P.set, pk = (type, name, v, label, on) => `<label class="pick"><input type="${type}" name="${name}" id="f-${name}-${v}" value="${v}" ${on ? 'checked' : ''}><span>${esc(label)}</span></label>`;
  show(`<section class="panel glass"><h1>Build a quiz</h1><form id="build" style="margin-top:18px">
    <fieldset><legend>Mode</legend><div class="row">${pk('radio', 'mode', 'study', 'Study: explanation after each answer', s.mode === 'study')}${pk('radio', 'mode', 'exam', 'Exam: answers at the end', s.mode === 'exam')}</div></fieldset>
    <fieldset><legend>Subjects <span class="small muted">none picked means all</span></legend><div class="row">${SUB.map(x => pk('checkbox', 'subs', x.c, x.n, s.subs.includes(x.c))).join('')}</div></fieldset>
    <fieldset><legend>Questions</legend><div class="row">${Object.entries(STATUS).map(([v, n]) => pk('radio', 'status', v, n, s.status === v)).join('')}</div></fieldset>
    <fieldset><legend>Source <span class="small muted">none picked means all</span></legend><div class="row">${SRC.map((n, i) => i ? pk('checkbox', 'src', i, n, s.src.includes(i)) : '').join('')}</div></fieldset>
    <fieldset><legend>Options</legend><div class="row">${pk('checkbox', 'dup', 1, 'Skip marked duplicates', s.dup)}${pk('checkbox', 'pic', 1, 'Only questions with pictures', s.pic)}${pk('checkbox', 'order', 1, 'Shuffle', s.order === 'mix')}</div></fieldset>
    <fieldset><legend><label for="f-n">How many</label></legend><input type="number" id="f-n" name="n" min="1" max="4000" inputmode="numeric" value="${s.n}" style="max-width:150px"></fieldset>
    <div class="row"><button class="btn" id="bgo"></button></div></form></section>`, 'practice');
  const F = $('#build'), upd = () => {
    const d = new FormData(F); Object.assign(s, {mode: d.get('mode') || 'study', subs: d.getAll('subs'), status: d.get('status') || 'all', src: d.getAll('src').map(Number), dup: d.has('dup'), pic: d.has('pic'), order: d.has('order') ? 'mix' : 'order', n: Math.max(1, +d.get('n') || 20)}); save();
    const k = pool().length, b = $('#bgo'); b.disabled = !k; b.textContent = k ? `Start ${fmt(Math.min(k, s.n))} of ${fmt(k)} matching` : 'No questions match';
  };
  F.addEventListener('input', upd); upd();
  F.addEventListener('submit', e => { e.preventDefault(); let l = pool().map(q => q.id); if (s.order === 'mix') shuffle(l); begin(l.slice(0, s.n), s.mode, s.mode === 'exam' ? 'Exam' : 'Quiz'); });
}

const fixBox = x => `<div class="fix"><b>${FIX[x.t]}${x.f ? `<span>${x.f[0] ? `File: ${esc(x.f[0])}` : 'File: none'} → ${x.f[1] ? `now ${esc(x.f[1])}` : 'not scored'}</span>` : ''}</b>${esc(x.w)}</div>`;

/* ---------- one question ---------- */
let tok = 0;
async function question(id, ses) {
  const my = ++tok, m = BY.get(id); if (!m) return home();
  const shell = `<section class="panel glass"><p class="muted">Loading ${esc(sub(m.s).n)}…</p></section>`;
  show(shell, 'practice');
  let q; try { q = await getQ(id); } catch { if (my === tok) show(`<section class="panel glass"><h2>This question did not load</h2><p>Check your connection, then try again.</p><button class="btn" data-act="reload">Try again</button></section>`, 'practice'); return; }
  if (my !== tok) return;
  const exam = ses?.mode === 'exam' && !ses.done, mine = ses ? ses.a[id] : undefined, old = P.ans[id];
  const open = !exam && (ses ? mine !== undefined : false);
  const rd = READ.find(r => r.tp.some(([a, b]) => a === m.s && b === m.topic));
  show(`<section class="panel glass" id="Q"><div class="qhead"><a class="chip" href="#s-${m.s}">${esc(sub(m.s).n)}</a><span class="chip">${esc(topicName(m))}</span>${q.src ? `<span class="chip">${q.src}</span>` : ''}${m.f & DUP ? '<span class="chip warn">Duplicate</span>' : ''}${m.f & FIXED ? '<span class="chip fixed">Correction</span>' : ''}<span class="grow"></span><button class="btn alt" data-act="flag" data-id="${id}" aria-pressed="${!!P.flag[id]}">${P.flag[id] ? 'Flagged ✓' : 'Flag'}</button></div>
    <div class="stem"><b class="muted">Question ${esc(q.n)}</b>${blocks(q.q, 'Picture for this question')}</div>
    <div id="opts">${q.o.map(([l, t, im]) => `<button class="opt" data-l="${l}"><b>${l}</b><span>${t}${(im || []).map(x => `<img data-src="${x[0]}" width="${x[1]}" height="${x[2]}" alt="Option ${l}" style="background:#fff;max-width:100%;height:auto;display:block;border-radius:12px;margin-top:6px">`).join('')}</span></button>`).join('')}</div>
    <div id="after"></div>${open || exam ? '' : `<button class="btn alt" id="reveal">Show answer</button>${old ? ` <span class="small muted">Last time you chose ${esc(old[0] || 'to see the answer')}${old[1] === 1 ? ', correct' : old[1] === 0 ? ', wrong' : ''}</span>` : ''}`}</section>
    <section class="panel glass"><label for="note"><h3 style="margin-bottom:8px">My note</h3></label><textarea id="note" placeholder="Write something to remember">${esc(P.note[id] || '')}</textarea>${rd ? `<p style="margin:12px 0 0"><a href="#${rd.id}">Further reading: ${esc(rd.t)}</a></p>` : ''}</section>
    ${ses ? `<div class="qnav glass"><button class="btn alt" data-act="move" data-d="-1" ${ses.i ? '' : 'disabled'} aria-label="Previous question">‹</button><button class="pos" data-act="map" aria-expanded="false">${ses.i + 1} of ${ses.ids.length}</button>${exam ? '<button class="btn alt" data-act="finish">Finish</button>' : ''}${ses.i < ses.ids.length - 1 ? '<button class="btn" data-act="move" data-d="1">Next</button>' : !exam ? '<button class="btn" data-act="finish">Results</button>' : ''}</div><section class="panel glass" id="map" hidden></section>` : ''}`, 'practice');
  $('#note').addEventListener('input', e => { const v = e.target.value; if (v.trim()) P.note[id] = v; else delete P.note[id]; save(); });
  const choose = l => {
    if (exam) { ses.a[id] = l; save(); mark(); return; }
    record(id, l, q); if (ses) { ses.a[id] = l; save(); } reveal(l);
  };
  const mark = () => $('#opts').querySelectorAll('.opt').forEach(b => { const on = b.dataset.l === ses.a[id]; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); });
  const reveal = async l => {
    $('#reveal')?.remove();
    $('#opts').querySelectorAll('.opt').forEach(b => { b.disabled = true; const x = b.dataset.l; if (q.a && right(q, x)) { b.classList.add('ok'); b.children[1].insertAdjacentHTML('beforeend', `<em>${x === l ? 'Your answer, ' : ''}${x === q.a ? 'correct answer' : 'also accepted'}</em>`); } else if (x === l) { b.classList.add(q.a ? 'no' : 'sel'); b.children[1].insertAdjacentHTML('beforeend', '<em>Your answer</em>'); } });
    const A = $('#after');
    A.innerHTML = `<p class="verdict ${!q.a || !l ? '' : right(q, l) ? 'ok' : 'no'}">${!q.a ? 'No answer key in the file' : !l ? `Answer: ${q.a}` : right(q, l) ? 'Correct' : `Not quite. The answer is ${[q.a, ...(q.a2 || [])].join(' or ')}`}</p>
      ${(q.fx || []).map(fixBox).join('')}${q.kn ? `<div class="note">${esc(q.kn)}</div>` : ''}${q.as ? `<div class="note">Answer as written in the file: ${q.as}</div>` : ''}${q.nt ? `<div class="note">${blocks(q.nt)}</div>` : ''}
      <div class="ex" id="ex">${q.e.length ? blocks(q.e, 'Picture from the explanation') : q.x ? '<p class="muted">Loading the matching explanation…</p>' : '<p class="muted">The file has no explanation for this question.</p>'}</div>
      <p class="small muted" style="margin:10px 0 0">PDF page ${fmt(q.pg)}. <span class="g">Gold</span> is most high yield, <b class="r">red</b> is high yield.</p>`;
    if (!q.e.length && q.x) { try { const o = await getQ(q.x); if (my === tok) $('#ex').innerHTML = `<p class="muted">This question has no explanation of its own. The closest match in the bank is ${esc(sub(o.s).n)} question ${esc(o.n)}:</p>${blocks(o.e, 'Picture from the explanation')}`; } catch { if (my === tok) $('#ex').textContent = 'The matching explanation did not load.'; } }
  };
  $('#opts').addEventListener('click', e => { const b = e.target.closest('.opt'); if (b && !b.disabled) choose(b.dataset.l); });
  $('#reveal')?.addEventListener('click', () => { if (ses) { ses.a[id] = ''; save(); } reveal(''); });
  if (exam) mark(); else if (open) reveal(mine);
  const nx = ses?.ids[ses.i + 1]; if (nx) getJSON(`data/${subOf(nx)}.json`).catch(() => {});
}
function record(id, l, q) { const o = P.ans[id]; P.ans[id] = [l, q.a ? +right(q, l) : -1, (o?.[2] || 0) + 1, Date.now()]; save(); }
function session() { const s = P.ses; if (!s) return go('practice'); if (s.done) return results(); question(s.ids[s.i], s); }
function map() {
  const s = P.ses, m = $('#map'), b = $('[data-act=map]'); m.hidden = !m.hidden; b.setAttribute('aria-expanded', !m.hidden); if (m.hidden) return;
  const exam = s.mode === 'exam' && !s.done;
  m.innerHTML = `<h3 style="margin-bottom:10px">${esc(s.title || 'Quiz')}</h3><div class="grid">${s.ids.map((id, i) => { const a = s.a[id], r = P.ans[id]; return `<button data-act="jump" data-i="${i}" ${i === s.i ? 'aria-current="true"' : ''} class="${a === undefined ? '' : exam || a === '' || r?.[1] === -1 ? 'done' : r?.[1] ? 'ok' : 'no'}">${i + 1}</button>`; }).join('')}</div>`;
  m.scrollIntoView({block: 'nearest', behavior: 'smooth'}); $('[aria-current=true]', m)?.scrollIntoView({block: 'nearest'});
}
async function finish() {
  const s = P.ses; if (!s) return;
  if (s.mode === 'exam' && !s.done) {
    const left = s.ids.filter(i => s.a[i] === undefined).length;
    if (left && !s.ask) { s.ask = 1; toast(`${left} not answered. Press Finish again to end the exam.`); setTimeout(() => { if (P.ses) delete P.ses.ask; }, 6000); return; }
    delete s.ask;
    try { for (const id of s.ids) if (s.a[id]) record(id, s.a[id], await getQ(id)); } catch { return toast('Could not load every answer. Check your connection and press Finish again.'); }
  }
  s.done = Date.now(); save(); if (location.hash === '#session') route(); else go('session');
}
async function results() {
  const s = P.ses, my = ++tok; show('<section class="panel glass"><p class="muted">Scoring…</p></section>', 'practice');
  const R = []; try { for (const id of s.ids) { const q = await getQ(id), a = s.a[id]; R.push({id, q, a, r: !a ? null : q.a ? right(q, a) : undefined}); } } catch { if (my === tok) show('<section class="panel glass"><h2>Results did not load</h2><button class="btn" data-act="reload">Try again</button></section>', 'practice'); return; }
  if (my !== tok) return;
  const sc = R.filter(x => x.r === true || x.r === false), ok = sc.filter(x => x.r).length, by = {}, min = Math.max(1, Math.round((s.done - s.t0) / 60000));
  sc.forEach(x => { const k = (by[BY.get(x.id).s] ||= [0, 0]); k[1]++; k[0] += x.r; });
  show(`<section class="hero glass"><h1>${sc.length ? `${ok} of ${sc.length} correct` : 'Finished'}</h1><p class="lead">${sc.length ? pct(ok, sc.length) + '%. ' : ''}${R.filter(x => !x.a).length} skipped or revealed. Started ${min < 600 ? min + ' min' : 'a while'} before finishing.</p>
    <div class="row">${sc.length > ok ? '<button class="btn" data-act="retry">Retry the wrong ones</button>' : ''}<a class="btn alt" href="#practice">New quiz</a><a class="btn alt" href="#home">Home</a></div></section>
    ${Object.keys(by).length > 1 ? `<section class="panel glass"><h2>By subject</h2><div class="list">${Object.entries(by).map(([c, [a, b]]) => `<div class="item"><b>${esc(sub(c).n)}</b><span>${a}/${b}</span>${bar(pct(a, b))}</div>`).join('')}</div></section>` : ''}
    <section class="panel glass"><h2>Review</h2><div class="list">${R.slice(0, 300).map(x => `<a class="item" href="#q-${x.id}"><span>${esc(plain(x.q.q).slice(0, 130))}…</span><b style="color:${x.r ? 'var(--ok)' : x.r === false ? 'var(--bad)' : 'inherit'}">${x.r ? 'Right' : x.r === false ? 'Wrong' : 'Skipped'}</b></a>`).join('')}</div></section>`, 'practice');
}
const plain = B => { const d = document.createElement('div'); d.innerHTML = B.filter(b => b[0] !== 'img').map(b => b[1]).join(' '); return d.textContent; };

/* ---------- search ---------- */
let term = '';
function search() {
  show(`<section class="panel glass"><h1>Search the bank</h1><div style="margin-top:14px"><input type="search" id="find" placeholder="Try: digoxin, tension pneumothorax, 27 mg/dL" value="${esc(term)}" aria-label="Search questions"></div><p class="muted small" id="fi" style="margin:10px 0 0">Searches question stems and options.</p></section><div class="list" id="hits"></div>`, 'practice');
  const f = $('#find'); let t; const run = async () => {
    term = f.value; const w = term.toLowerCase().split(/\s+/).filter(Boolean); if (term.trim().length < 2) { $('#hits').innerHTML = ''; $('#fi').textContent = 'Searches question stems and options.'; return; }
    $('#fi').textContent = 'Searching…'; let D; try { D = await getJSON('data/search.json'); } catch { $('#fi').textContent = 'Search did not load. Check your connection.'; return; }
    if (!$('#hits') || term !== f.value) return;
    const H = D.filter(([, s]) => { const l = s.toLowerCase(); return w.every(x => l.includes(x)); });
    $('#fi').textContent = H.length ? `${fmt(H.length)} found${H.length > 60 ? ', first 60 shown' : ''}` : 'Nothing found. Try fewer or shorter words.';
    $('#hits').innerHTML = (H.length > 1 ? `<button class="btn" data-act="hits">Practise these ${fmt(H.length)}</button>` : '') + H.slice(0, 60).map(([id, s]) => { const m = BY.get(id), at = Math.max(0, s.toLowerCase().indexOf(w[0]) - 60); return `<a class="item" href="#q-${id}"><span>${at ? '…' : ''}${esc(s.slice(at, at + 170))}…</span><span class="small muted">${esc(sub(m.s).n)}</span></a>`; }).join('');
    search.ids = H.map(x => x[0]);
  };
  f.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 220); }); if (term) run(); if (matchMedia('(hover:hover)').matches) f.focus();
}

/* ---------- readings ---------- */
const figCount = r => r.f.length;
function library(c) {
  const L = c ? SUB.filter(s => s.c === c) : SUB, rc = READ.filter(r => P.read[r.id]).length;
  show(`<section class="panel glass"><h1>Further readings</h1><p class="lead" style="margin:10px 0 16px">${READ.length} topic guides by subject, built around ${READ.reduce((n, r) => n + figCount(r), 0)} decision trees, pathways and comparison tables. ${rc ? `You have read ${rc}.` : ''}</p><input type="search" id="rf" placeholder="Filter topics" aria-label="Filter topics"><div class="tabs" style="margin-top:14px"><a class="chip" href="#library">All subjects</a>${SUB.filter(s => READ.some(r => r.s === s.c)).map(s => `<a class="chip" href="#library-${s.c}">${esc(s.n)}</a>`).join('')}</div></section><div id="rl" style="display:grid;gap:18px"></div>`, 'library');
  const draw = () => { const w = $('#rf').value.toLowerCase(); $('#rl').innerHTML = L.map(s => { const l = READ.filter(r => r.s === s.c && (r.t + ' ' + r.tp.map(x => x[1]).join(' ') + ' ' + r.sum + r.f.map(f => f.t).join(' ')).toLowerCase().includes(w)); return l.length ? `<section style="display:grid;gap:10px"><h2>${esc(s.n)}</h2><div class="cards" style="grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr))">${l.map(r => `<a class="card" href="#${r.id}"><h3>${esc(r.t)}</h3><span class="small">${esc(r.sum.split('. ')[0].replace(/\.$/, ''))}.</span><span class="small muted" style="margin-top:auto;padding-top:8px">${figCount(r)} diagrams${P.read[r.id] ? ' · Read ✓' : ''}</span></a>`).join('')}</div></section>` : ''; }).join('') || `<p class="panel glass">${c === 'ecg' && !w ? 'The ECG topics are covered with the heart readings. <a href="#library-cardio">Open cardiovascular readings</a>' : 'No topic matches that.'}</p>`; };
  $('#rf').addEventListener('input', draw); draw();
}
function reading(id) {
  const i = READ.findIndex(r => r.id === id), r = READ[i]; if (!r) return library();
  const qs = IDX.filter(q => r.tp.some(([a, b]) => a === q.s && b === q.topic)), nx = READ[i + 1], pv = READ[i - 1];
  show(`<section class="hero glass"><div class="row"><a class="chip" href="#library-${r.s}">${esc(sub(r.s).n)}</a></div><h1>${esc(r.t)}</h1><p class="lead" style="margin:0">${esc(r.sum)}</p><div class="row"><button class="btn" data-act="rq" data-id="${id}">Practise ${qs.length} questions</button><button class="btn alt" data-act="read" data-id="${id}">${P.read[id] ? 'Read ✓' : 'Mark as read'}</button></div></section>
    <div class="figs">${r.f.map(drawFigure).join('')}</div>
    <section class="panel glass"><h2>Key points</h2><ul class="keys">${r.k.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>
    ${r.w.map(x => `<div class="watch"><b>Watch out</b>${esc(x)}</div>`).join('')}
    ${r.b.length ? `<section class="panel glass"><h2>Go deeper in the bank</h2><p class="muted">Sections taken unchanged from the doctors’ own explanations.</p>${r.b.map((b, n) => `<details data-b="${n}"><summary>${esc(b[0])}</summary><div class="body"></div></details>`).join('')}</section>` : ''}
    ${r.u?.length ? `<div class="fix"><b>Updated</b><ul class="keys" style="margin:0">${r.u.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    <p class="small muted">Written by Claude as a study summary, guided by this bank’s topics and general emergency medicine references. It is not the SFH doctors’ text. Check doses and thresholds against Rosen’s, Tintinalli or your local protocol.</p>
    <div class="row">${pv ? `<a class="btn alt" href="#${pv.id}">‹ ${esc(pv.t)}</a>` : ''}<span class="grow"></span>${nx ? `<a class="btn alt" href="#${nx.id}">${esc(nx.t)} ›</a>` : ''}</div>`, 'library');
  main.querySelectorAll('details[data-b]').forEach(d => d.addEventListener('toggle', async () => {
    const o = $('.body', d); if (!d.open || o.innerHTML) return; o.textContent = 'Loading…'; const b = r.b[d.dataset.b];
    try { const q = await getQ(b[1]); o.innerHTML = `<div class="ex" style="padding:4px 0;background:none">${blocks(q.e.slice(b[2] + 1, b[3]))}</div><a href="#q-${q.id}">From ${esc(sub(q.s).n)} question ${esc(q.n)}</a>`; } catch { o.textContent = ''; toast('That section did not load'); d.open = false; }
  }));
}

/* ---------- progress: export and import ---------- */
const pack = () => JSON.stringify({app: APP, version: 1, exported: new Date().toISOString(), ans: P.ans, flag: P.flag, note: P.note, read: P.read, set: P.set, ses: P.ses});
function valid(t) {
  let o; try { o = JSON.parse(t); } catch { throw Error('That is not a progress file from this site.'); }
  if (o?.app !== APP || typeof o.ans !== 'object' || !o.ans) throw Error('That is not a progress file from this site.');
  const c = adopt(o), A = {}; for (const [id, a] of Object.entries(c.ans)) if (BY.has(id) && Array.isArray(a) && typeof a[0] === 'string' && [1, 0, -1].includes(a[1])) A[id] = [a[0].slice(0, 1), a[1], +a[2] || 1, +a[3] || 0];
  c.ans = A; for (const k of ['flag', 'note']) for (const id in c[k]) if (!BY.has(id)) delete c[k][id];
  for (const id in c.note) c.note[id] = String(c.note[id]); for (const id in c.read) if (!READ.some(r => r.id === id)) delete c.read[id];
  const D = blank().set, s = c.set; c.set = {subs: [].concat(s.subs || []).filter(x => sub(x)), src: [].concat(s.src || []).filter(x => SRC[x]), status: STATUS[s.status] ? s.status : D.status, dup: !!s.dup, pic: !!s.pic, order: s.order === 'mix' ? 'mix' : 'order', n: +s.n || 20, mode: s.mode === 'exam' ? 'exam' : 'study'};
  if (c.ses) { const e = c.ses, ids = [].concat(e.ids).filter(x => BY.has(x)); c.ses = ids.length ? {ids, i: Math.min(Math.max(0, e.i | 0), ids.length - 1), mode: e.mode === 'exam' ? 'exam' : 'study', title: String(e.title || 'Quiz'), a: Object.fromEntries(Object.entries(e.a || {}).filter(([k, v]) => BY.has(k) && typeof v === 'string')), t0: +e.t0 || Date.now(), done: +e.done || 0} : null; }
  return c;
}
function absorb(c, replace) {
  if (replace) P = c; else {
    for (const [id, a] of Object.entries(c.ans)) if (!P.ans[id] || a[3] > P.ans[id][3]) P.ans[id] = a;
    Object.assign(P.flag, c.flag); Object.assign(P.read, c.read);
    for (const [id, n] of Object.entries(c.note)) if (!P.note[id]) P.note[id] = n; else if (!P.note[id].includes(n)) P.note[id] += '\n' + n;
    P.ses ||= c.ses;
  } flush();
}
let DL = null, incoming = null;
function progress() {
  const c = count(IDX);
  show(`<section class="panel glass"><h1>Your progress</h1><div class="stats" style="margin-top:16px"><div class="stat"><b>${fmt(c.done)}</b>answered</div><div class="stat"><b>${c.scored ? pct(c.ok, c.scored) + '%' : '–'}</b>correct</div><div class="stat"><b>${Object.keys(P.read).length}</b>readings</div></div>
    <p class="small muted" style="margin:12px 0 0">${storageOK ? 'Saved in this browser only. Export a file to keep a backup or move to another device.' : 'This browser is blocking storage, so progress will be lost when you close the page. Export it first.'}</p></section>
    <section class="panel glass"><h2>Export</h2><p>Saves your answers, flags, notes, readings and current quiz.</p><div class="row"><button class="btn" id="ex1" ${DL ? '' : 'hidden'}>Export progress file</button><button class="btn alt" id="ex2">Copy as text</button></div><textarea id="ext" readonly hidden aria-label="Progress as text" style="margin-top:12px"></textarea></section>
    <section class="panel glass"><h2>Import</h2><p>Choose an exported file, or paste the text.</p><input type="file" id="im" accept=".json,.txt,application/json,text/plain" aria-label="Progress file" style="max-width:100%;min-height:48px"><textarea id="imt" placeholder="Or paste progress text here" aria-label="Progress text" style="margin-top:10px"></textarea><div class="row" style="margin-top:10px"><button class="btn alt" id="imc">Check pasted text</button></div><div id="imr"></div></section>
    <section class="panel glass"><h2>By subject</h2><div class="list">${SUB.map(s => { const k = count(s.q); return `<a class="item" href="#s-${s.c}"><b>${esc(s.n)}</b><span class="small">${k.done}/${k.n}${k.scored ? ` · ${pct(k.ok, k.scored)}% correct` : ''}</span>${bar(pct(k.done, k.n))}</a>`; }).join('')}</div></section>
    <section class="panel glass"><h2>Start over</h2><p>Erases every answer, flag, note and reading mark in this browser.</p><button class="btn alt bad" id="wipe">Erase my progress</button></section>`, 'progress');
  const d = new Date(), name = `em-bank-progress-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
  $('#ex1').onclick = async () => { try { await DL.save({filename: name, data: pack()}); toast('Progress file ready'); } catch { toast('Not saved. You can copy it as text instead.'); } };
  $('#ex2').onclick = async () => { const t = pack(); try { await navigator.clipboard.writeText(t); toast('Progress copied'); } catch { const x = $('#ext'); x.hidden = false; x.value = t; x.select(); toast('Copy the selected text'); } };
  const check = t => { const r = $('#imr'); try { incoming = valid(t); const n = Object.keys(incoming.ans).length; r.innerHTML = `<div class="note" style="margin-top:12px"><b>${fmt(n)} answers, ${Object.keys(incoming.flag).length} flags, ${Object.keys(incoming.note).length} notes found.</b> Merge keeps the newest answer to each question. Replace discards what is here now.</div><div class="row"><button class="btn" id="mg">Merge</button><button class="btn alt" id="rp">Replace</button></div>`; $('#mg').onclick = () => { absorb(incoming); progress(); toast('Progress merged'); }; $('#rp').onclick = () => { absorb(incoming, true); progress(); toast('Progress replaced'); }; } catch (e) { r.innerHTML = `<div class="note" style="margin-top:12px">${esc(e.message)}</div>`; } };
  $('#im').onchange = async e => { const f = e.target.files[0]; if (f) check(await f.text()); };
  $('#imc').onclick = () => check($('#imt').value.trim());
  let sure = 0; $('#wipe').onclick = e => { if (!sure) { sure = 1; e.target.textContent = 'Press again to erase everything'; setTimeout(() => { sure = 0; if (e.target.isConnected) e.target.textContent = 'Erase my progress'; }, 5000); return; } P = blank(); flush(); progress(); toast('Progress erased'); };
}

/* ---------- corrections list ---------- */
async function corrections() {
  const my = ++tok; show('<section class="panel glass"><h1>Corrections</h1><p class="muted">Loading…</p></section>', 'about');
  let C; try { C = await getJSON('data/corrections.json'); } catch { $('.muted').textContent = 'The list did not load. Check your connection.'; return; }
  if (my !== tok) return; const n = t => C.reduce((k, c) => k + c[1].filter(x => x.t === t).length, 0);
  show(`<section class="panel glass"><h1>Corrections</h1><p class="lead" style="margin:10px 0 14px">${C.length} questions carry a tagged correction. The team’s text stays in place: changed words are shown <del>struck out</del> <ins>next to the new wording</ins>, and every changed answer shows what the file said.</p>
    <p>These were made by Claude. Doses for more than 130 drugs and fluids were pulled out and compared, answer keys were compared with their explanations, and repeated questions were compared with each other. Explanations were not read line by line, so errors can remain. Please have the team confirm these before relying on them.</p>
    <div class="row"><button class="btn" data-act="fixes">Practise these ${C.length}</button></div></section>
    ${Object.entries(FIX).map(([t, name]) => `<section class="panel glass"><h2>${name} <span class="muted small">${n(t)}</span></h2><div class="list">${C.flatMap(([id, fx]) => fx.filter(x => x.t === t).map(x => `<a class="item" href="#q-${id}" style="grid-template-columns:1fr"><b>${esc(sub(subOf(id)).n)} ${esc(id.slice(id.lastIndexOf('-') + 1))}${x.f ? `: ${esc(x.f[0] || 'no key')} → ${esc(x.f[1] || 'not scored')}` : ''}</b><span class="small">${esc(x.w)}</span></a>`)).join('')}</div></section>`).join('')}`, 'about');
}

/* ---------- about ---------- */
const TEAM = ['Mohammad Bakarmom', 'Turki Alsulami', 'Turki Alqannas', 'Taif Alfayer', 'Faisal Alshahrani', 'Eman Alkhaldi', 'Abdullah Ateen', 'Rami Alyousef'];
const ini = n => n.split(' ').map(x => x[0]).join('');
function about() {
  show(`<section class="hero glass"><h1>The doctors behind this bank</h1><p class="lead" style="margin:0">Nine doctors, signing themselves the Super Fantastic Humans (SFH), gathered these questions, sorted them into subjects and topics, and wrote explanations across more than 6,000 pages. They made it to help colleagues prepare, and this website exists because of their effort.</p></section>
    <section class="panel glass"><h2>Project lead and team</h2><div class="people"><div class="person lead1"><span>MA</span><div><b>Dr. Mohammad Aljumah</b>Project lead</div></div>${TEAM.map(n => `<div class="person"><span>${ini(n)}</span><div><b>Dr. ${n}</b><div class="small muted">Contributing team</div></div></div>`).join('')}</div></section>
    <section class="panel glass"><h2>What they built</h2><div class="stats"><div class="stat"><b>${fmt(IDX.length)}</b>questions</div><div class="stat"><b>${SUB.length}</b>subjects</div><div class="stat"><b>${SUB.reduce((n, s) => n + s.t.length, 0)}</b>topics</div></div>
      <p style="margin-top:16px">Their sources were Rosen’s Emergency Medicine (10th edition), Tintinalli’s Emergency Medicine (9th edition), and First and Second Part exam recalls from 2016 to 2025.</p>
      <p>Their color code is kept in the explanations: <span class="g">gold</span> for the most high-yield points, <b class="r">red</b> for high yield, and <b>bold</b> for key terms.</p><p style="margin:0">Each section carries their wish to the reader: “Unleash your potential.”</p></section>
    <section class="panel glass"><h2>Please read</h2><p>The team notes that the material may contain errors and asks readers to verify information with primary medical resources. It is a study aid, not clinical guidance.</p>
      <p>Recall questions are remembered by candidates, so some are incomplete or repeated. Repeats the team marked carry a “Duplicate” tag and can be skipped when you build a quiz.</p></section>
    <section class="panel glass"><h2>What changed in this website version</h2><ul class="keys"><li>The PDF states 3,855 questions. This site lists ${fmt(IDX.length)} because unnumbered questions found inside other questions are listed separately. Neurology questions 107 and 114 do not appear in the PDF.</li><li><a href="#corrections">${IDX.filter(q => q.f & FIXED).length} questions carry a tagged correction</a>: a wrong or missing answer key, a wrong explanation, a clash between repeats, or older guidance.</li><li>${IDX.filter(q => q.f & NOKEY).length} questions cannot be answered from the file and are not scored.</li><li>A question without its own explanation shows the one from its closest match, and says so.</li><li>The further readings and their diagrams were written by Claude, not by the SFH team. Only the “Go deeper in the bank” sections there are the team’s own text.</li></ul></section>`, 'about');
}

/* ---------- events ---------- */
const ACT = {
  quick: () => begin(IDX.filter(q => !P.ans[q.id] && !(q.f & DUP)).map(q => q.id).sort(() => Math.random() - .5).slice(0, 20), 'study', 'New questions'),
  start: d => { const s = sub(d.s), t = d.t === undefined ? null : +d.t, l = s.q.filter(q => (t === null || q.ti === t) && pass(q, d.f)); if (d.f || t === null) return begin(l.map(q => q.id), 'study', s.n); begin(l.map(q => q.id), 'study', topicName(l[0]), Math.max(0, l.findIndex(q => !P.ans[q.id]))); },
  rq: d => { const r = READ.find(x => x.id === d.id); begin(IDX.filter(q => r.tp.some(([a, b]) => a === q.s && b === q.topic)).map(q => q.id), 'study', r.t); },
  read: (d, b) => { P.read[d.id] ? delete P.read[d.id] : P.read[d.id] = 1; save(); b.textContent = P.read[d.id] ? 'Read ✓' : 'Mark as read'; },
  flag: (d, b) => { P.flag[d.id] ? delete P.flag[d.id] : P.flag[d.id] = 1; save(); b.textContent = P.flag[d.id] ? 'Flagged ✓' : 'Flag'; b.setAttribute('aria-pressed', !!P.flag[d.id]); },
  move: d => { const s = P.ses; s.i = Math.min(s.ids.length - 1, Math.max(0, s.i + +d.d)); save(); session(); },
  jump: d => { P.ses.i = +d.i; save(); session(); }, map, finish, reload: () => route(),
  retry: async () => { const s = P.ses, l = []; for (const id of s.ids) { const q = await getQ(id); if (s.a[id] && q.a && !right(q, s.a[id])) l.push(id); } begin(l, 'study', 'Wrong answers'); },
  fixes: () => begin(IDX.filter(q => q.f & FIXED).map(q => q.id), 'study', 'Corrected questions'),
  hits: () => begin(search.ids, 'study', 'Search: ' + term)
};
document.addEventListener('click', e => {
  const z = e.target.closest('[data-zoom]'); if (z) { const d = $('#zoom'); $('img', d).src = $('img', z).src; d.showModal(); return; }
  const b = e.target.closest('[data-act]'); if (b) ACT[b.dataset.act](b.dataset, b);
});
$('#zoom').addEventListener('click', e => { if (e.target.id === 'zoom' || e.target.closest('.x')) $('#zoom').close(); });
addEventListener('keydown', e => {
  if (e.target.closest('input,textarea,select,dialog') || e.metaKey || e.ctrlKey || e.altKey) return;
  const o = $(`.opt[data-l="${e.key.toUpperCase()}"]`) || (/^[1-9]$/.test(e.key) && document.querySelectorAll('.opt')[e.key - 1]);
  if (o && !o.disabled) o.click(); else if (e.key === 'ArrowRight') $('[data-act=move][data-d="1"]')?.click(); else if (e.key === 'ArrowLeft') $('[data-act=move][data-d="-1"]:not(:disabled)')?.click();
});

/* ---------- routing and start ---------- */
function route() {
  ++tok; if ($('#zoom').open) $('#zoom').close(); const h = location.hash.slice(1) || 'home';
  if (h === 'practice') practice(); else if (h === 'session') session(); else if (h === 'search') search(); else if (h === 'progress') progress(); else if (h === 'about') about(); else if (h === 'corrections') corrections();
  else if (h === 'library') library(); else if (h.startsWith('library-')) library(h.slice(8)); else if (h.startsWith('s-')) subject(h.slice(2)); else if (h.startsWith('q-')) question(h.slice(2), null);
  else if (/-r\d+$/.test(h)) reading(h); else home();
}
async function start(hot) {
  if (hot?.P) P = adopt(hot.P);
  try {
    const [s, x, r] = await Promise.all(['subjects', 'index', 'readings'].map(f => getJSON(`data/${f}.json`)));
    SUB = s; READ = r; SUB.forEach(z => z.q = []);
    IDX = x.map(([id, ti, src, f]) => { const z = sub(subOf(id)), q = {id, s: z.c, ti, topic: z.t[ti], src, f}; z.q.push(q); BY.set(id, q); return q; });
  } catch { show('<section class="hero glass"><h1>The bank did not load</h1><p class="lead">Check your connection and try again.</p><div><button class="btn" data-act="again">Try again</button></div></section>', 'home'); ACT.again = () => start(); return; }
  addEventListener('hashchange', route); route();
  try {
    // Inside Claude, files are saved through its own helper. On an ordinary website the browser downloads them.
    DL = window.claude ? await window.claude.use?.('downloads') || null : {save: async ({filename, data}) => { const u = URL.createObjectURL(new Blob([data], {type: 'application/json'})), l = document.createElement('a'); l.href = u; l.download = filename; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); }};
    const b = $('#ex1'); if (b && DL) b.hidden = false; } catch { /* copy stays available */ }
}
window.claude?.hot?.snapshot?.(() => ({P}));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
}
