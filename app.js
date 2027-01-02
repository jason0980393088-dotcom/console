// 控制台的外框：選單、畫面、旁邊滑出來改東西的那一塊、打開記帳 App。有哪些項目寫在 modules.js，存資料寫在 ledger.js
import { BIG, MODULES, SOURCES } from './modules.js';
import { DEMO, THEMES, esc, icon, money, small } from './ui.js';
import { addDraft } from './slips.js';
import { waiting, listen, use } from './ledger.js';
import * as ledger from './ledger.js';
import * as clock from './clock.js';

const $ = s => document.querySelector(s);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('hub.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('hub.' + k, JSON.stringify(v)); } catch { toast('這台裝置存不進去，可能是無痕模式', null, true); } },
};
const CACHE = DEMO ? 'v5.demo' : 'v5';

const cache = store.get(CACHE, {}); // { books: { at, d }, punch: … }
if (cache.books) use(cache.books.d);
if (cache.punch) clock.use(cache.punch.d);
const st = {}; // 每一頁現在選的分類、搜尋、排序
let month = ''; // 看哪個月，整個控制台一起換
const wrong = {}; // 這次沒更新到的原因
let busy = false, editing = null, hit = '', saved = 0, late = false;

const where = () => { const id = location.hash.slice(1); return MODULES.find(x => x.id === id && shown(x)) || MODULES[0]; };
const shown = x => !x.on || x.on();
const data = () => Object.fromEntries(Object.entries(cache).map(([k, c]) => [k, c.d]));
const when = t => { const d = new Date(t), hm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; return d.toDateString() === new Date().toDateString() ? hm : `${d.getMonth() + 1}/${d.getDate()} ${hm}`; };
const my = id => { const s = st[id] ||= {}; s.month = month; return s; };
/** 正在格子裡打字，或空的那一列打到一半 */
const typing = () => !!editing || document.activeElement?.dataset?.new !== undefined;

// ───────── 顏色 ─────────
function paint(id = document.documentElement.dataset.theme) {
  const t = THEMES.find(x => x[0] === id) || THEMES[0];
  const root = document.documentElement; root.classList.add('still'); // 換顏色時不要一塊一塊慢慢變
  root.dataset.theme = t[0]; $('meta[name=theme-color]').content = t[2];
  getComputedStyle(document.body).color; setTimeout(() => root.classList.remove('still'), 60);
  document.querySelectorAll('[data-theme-to]').forEach(b => b.setAttribute('aria-pressed', b.dataset.themeTo === t[0]));
}

// ───────── 畫面 ─────────
/** 這一頁有幾件要處理 */
const count = x => x.src && cache[x.src] && SOURCES[x.src].ready() ? x.count?.(cache[x.src].d) || 0 : 0;
const badge = n => n ? `<i class="n" aria-label="${n} 件要處理">${n}</i>` : '';
const tab = (x, name, ic, on, n) => `<a href="#${x.id}" ${on ? 'aria-current="page"' : ''}>${icon(ic)}<span>${esc(name)}</span>${badge(n)}</a>`;

/** move：這次為什麼重畫，決定怎麼動。page 換頁、prev／next 換月份、pick 換看的東西，其他不動 */
function render(move = '') {
  const m = where(), c = cache[m.src], every = data(), ready = !m.src || SOURCES[m.src].ready(), top = BIG.find(b => [...b.pages, ...(b.more || [])].includes(m));
  const big = BIG.map(b => tab(b.pages[0], b.name, b.icon, b === top, b.pages.reduce((t, x) => t + count(x), 0)));
  put($('#menu'), big.join('')); put($('#tabs'), `${big[0]}<button class="plus-tab" data-ask="${(top?.plus || ['add'])[0]}">${icon('plus')}<span>${clock.C && top?.plus?.[1] || '記一筆'}</span></button>${big.slice(1).join('')}`);
  const own = (top?.pages || []).filter(shown), subs = own.length > 1 ? own : [];
  put($('#subs'), subs.map(x => tab(x, x.name, x.icon, x === m, count(x))).join('')); $('#subs').setAttribute('aria-label', top?.name || ''); $('#top').classList.toggle('two', subs.length > 0);
  if (m.id === 'settings') $('#gear').setAttribute('aria-current', 'page'); else $('#gear').removeAttribute('aria-current');
  status();
  document.title = `${top && top.name !== m.name ? `${top.name} ` : ''}${m.name}｜三旬控制台`;
  $('#stage').hidden = !m.frame; $('#main').hidden = !!m.frame; document.body.classList.toggle('framed', !!m.frame);
  for (const [k, f] of frames) f.hidden = k !== m.id;
  if (m.frame || editing) return; // 正在改一格，不要把輸入框洗掉

  const v = m.src && !ready ? MODULES[0].view(undefined, {}, false, every) : m.view(c?.d, my(m.id), busy, every);
  put($('#title'), esc(v.title || m.name)); put($('#tool'), v.tool || ''); put($('#acts'), v.acts || ''); put($('#bar'), v.bar || '');
  const q = $('#bar [data-q]'); if (q && q !== document.activeElement && q.value !== (st[m.id].q || '')) q.value = st[m.id].q || '';
  $('#page').dataset.move = move;
  const fresh = put($('#page'), (wrong[m.src] && ready ? `<p class="wrong" role="alert">${icon('alert')}沒更新到：${esc(wrong[m.src])}${c ? `。下面是 ${when(c.at)} 的數字` : ''}</p>` : '') + v.body);
  if (fresh) roll(move);
  if (hit) { document.querySelector(`#page [data-key="${CSS.escape(hit)}"]`)?.parentElement.classList.add('hit'); hit = ''; }
}
/** 大數字從舊的跑到新的。時間到一定寫成對的數字，不靠動畫跑完 */
const last = {};
function roll(move) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden;
  for (const el of document.querySelectorAll('#page .fig[data-fig]')) {
    const to = Number(el.textContent.replace(/[^\d-]/g, '')), id = el.dataset.fig, from = move === 'page' ? 0 : last[id] ?? to, end = el.textContent;
    if (!/^-?\$/.test(end)) continue;
    last[id] = to; if (from === to || still) continue;
    const t0 = performance.now(), ms = 560, step = now => { const k = Math.min(1, (now - t0) / ms); if (k < 1 && el.isConnected) { el.textContent = money(from + (to - from) * (1 - (1 - k) ** 4)); requestAnimationFrame(step); } else el.textContent = end; };
    requestAnimationFrame(step); setTimeout(() => { el.textContent = end; }, ms + 80);
  }
}
/** 右上角：存到哪了 */
function status() {
  const m = where(), c = cache[m.src], ready = m.src && SOURCES[m.src].ready(), n = waiting(), just = !n && !doubt.length && Date.now() - saved < 6000, on = n > 0 || doubt.length > 0;
  $('#demo').hidden = !DEMO;
  $('#fresh').textContent = !ready ? '' : n ? `存到試算表${n > 1 ? `，還有 ${n} 筆` : ''}` : doubt.length ? '看看有沒有存到' : just ? '存好了，試算表也改了' : busy ? '更新中' : c ? `已同步 ${when(c.at)}` : '';
  const p = $('.sync-pill'); p.hidden = !$('#fresh').textContent; p.classList.toggle('on', on || busy && !just); p.classList.toggle('ok', just);
  $('#refresh').hidden = !ready; $('#refresh').disabled = busy || n > 0;
}
/** 內容一樣就不要重畫，焦點、捲動位置、打到一半的字才不會不見 */
/** 橫的表格：同一個月就留在原來的地方，換月份就捲到那個月 */
const wide = el => [...el.querySelectorAll('.wide-x')].map(x => [x, x.querySelector('th.on')]);
function put(el, html) {
  if (el._html === html) return false;
  const a = el.contains(document.activeElement) ? document.activeElement : null, key = a?.dataset.key, half = a?.dataset.new !== undefined ? a.value : null, at = [...el.querySelectorAll('[data-scroll]')].map(x => [x.dataset.scroll, x.scrollTop]);
  const was = wide(el).map(([x, on]) => [on?.textContent, x.scrollLeft]);
  el._html = html; el.innerHTML = html;
  wide(el).forEach(([x, on], i) => { if (on) x.scrollLeft = was[i]?.[0] === on.textContent ? was[i][1] : on.offsetLeft + on.offsetWidth - x.clientWidth; });
  for (const [k, y] of at) if (y) { const x = el.querySelector(`[data-scroll="${CSS.escape(k)}"]`); if (x) x.scrollTop = y; }
  if (key) {
    const b = el.querySelector(`[data-key="${CSS.escape(key)}"]:not(:disabled)`);
    b?.focus({ preventScroll: true });
    if (b && half !== null) b.value = half;
  }
  return true;
}

/** 先顯示上次的資料，背景再拿新的；一個拿不到，不影響別的 */
async function refresh(olderThan = 0) {
  const go = Object.entries(SOURCES).filter(([k, s]) => s.ready() && Date.now() - (cache[k]?.at || 0) >= olderThan && !(s.use && waiting()));
  if (busy || !go.length) return;
  busy = true; render();
  await Promise.all(go.map(async ([k, s]) => {
    const at = ledger.seq;
    try {
      const d = await s.load();
      if (s.use && (ledger.seq !== at || editing || $('#dlg').open)) { late = true; return; } // 讀的時候有人改了，這份是舊的
      const first = !cache[k];
      cache[k] = { d, at: Date.now() }; s.use?.(d); store.set(CACHE, cache); delete wrong[k];
      if (first && where().src === k) { render('page'); return; }
    } catch (e) { wrong[k] = e.message; }
    render();
  }));
  busy = false; render(); again(); tellDoubt();
}
/** 剛才那份是舊的：等手邊的事做完再拿一次 */
function again() { if (late && !editing && !$('#dlg').open && !waiting() && !busy) { late = false; refresh(); } }

/** 沒收到「存好了」的那些：試算表剛拿回來，看它到底有沒有存到，再告訴人 */
const doubt = []; let calm;
function tellDoubt() {
  if (late || busy || waiting()) return;
  for (const [op, why] of doubt.splice(0)) {
    if (!wrong[op.src || 'books'] && op.landed?.()) { saved = Date.now(); setTimeout(status, 6100); toast(`${op.did || '存好了'}：${op.name}`); }
    else toast(`${op.not || '沒存到'}：${op.name}。${why}`, op.again && { label: '再試一次', do: op.again }, true);
  }
  status();
}
listen((what, op, why) => {
  if (what === 'saved') { saved = Date.now(); setTimeout(status, 6100); if (!waiting()) toast(`${op.did || '存好了'}：${op.name}`, op.undo && { label: '復原', do: op.undo }); }
  if (what === 'bad') doubt.push([op, why]);
  render();
  clearTimeout(calm); if (what === 'idle') calm = setTimeout(refresh, 900); // 連著改好幾個時，等停手再對一次
});

// ───────── 按格子就改 ─────────
function edit(b) {
  const c = MODULES.find(m => m.id === b.dataset.in)?.cell(b.dataset.cell, b.dataset.f), td = b.parentElement, key = b.dataset.key;
  if (!c) return toast('這一格剛被改過，再按一次');
  td.classList.add('on');
  td.innerHTML = c.type === 'pick' ? `<select aria-label="${esc(b.getAttribute('aria-label'))}">${c.options.map(o => `<option ${o === c.value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`
    : `<input aria-label="${esc(b.getAttribute('aria-label'))}" value="${esc(c.value)}" ${{ date: 'type="date"', num: 'inputmode="decimal" autocomplete="off"', text: 'autocomplete="off"', time: 'inputmode="numeric" autocomplete="off" placeholder="22:10"', combo: 'list="dl-cell" autocomplete="off"' }[c.type]} enterkeyhint="done">${c.type === 'combo' ? `<datalist id="dl-cell">${c.options.map(o => `<option value="${esc(o)}">`).join('')}</datalist>` : ''}`;
  const el = td.firstElementChild, keys = [...document.querySelectorAll('#page [data-cell], #page .c.on')].map(x => x.dataset.key || key);
  const shut = to => { editing = null; $('#page')._html = null; render(); document.querySelector(`#page [data-key="${CSS.escape(to)}"]`)?.focus({ preventScroll: true }); again(); };
  const end = (save, step = 0) => {
    if (editing !== el) return;
    let more = null;
    if (save && el.value !== c.value) {
      editing = null; // save 會馬上重畫
      const bad = c.save(el.value);
      if (bad?.ask) { more = bad; step = null; }
      else if (bad) { toast(bad, null, true); if (step !== null) { editing = el; el.focus(); el.select?.(); return; } }
      else hit = key;
    }
    const to = step ? keys[keys.indexOf(key) + step] : key;
    shut(step === null ? '' : to || key);
    if (more) return ask(more.ask, more.id, more.set);
    if (step && to) document.querySelector(`#page [data-key="${CSS.escape(to)}"]`)?.click();
  };
  editing = el; el.focus(); if (c.type !== 'pick') el.select?.();
  if (c.type === 'pick' || c.type === 'date') try { el.showPicker?.(); } catch { /* 有的瀏覽器不給自動打開 */ }
  el.addEventListener('keydown', e => {
    if (e.isComposing) return; // 注音還沒選字
    if (e.key === 'Enter') { e.preventDefault(); end(true); }
    if (e.key === 'Escape') { e.preventDefault(); end(false); }
    if (e.key === 'Tab') { e.preventDefault(); end(true, e.shiftKey ? -1 : 1); }
  });
  if (c.type === 'pick') el.addEventListener('change', () => end(true));
  el.addEventListener('blur', () => setTimeout(() => end(true, null), 0)); // 按到別的地方也算打完
}

/** 空的那一列：打完按 Enter 或「加」就記下來，游標回到廠商，可以一直打下去 */
function addRow() {
  const d = my(where().id).draft ||= {}, bad = addDraft(d, $('[data-new=date]').value);
  if (bad) { toast(bad[1], null, true); const el = $(`[data-new=${bad[0]}]`); el?.focus(); el?.select?.(); return; }
  st[where().id].draft = { date: d.date }; $('#page')._html = null; render(); $('[data-new=vendor]')?.focus();
}
document.addEventListener('input', e => {
  const n = e.target.dataset?.new; if (n === undefined) return;
  const d = my(where().id).draft ||= {}; d[n] = e.target.value;
  if (n === 'category') d.own = true;
  if (n === 'vendor' && !d.own) { const c = ledger.vendorCat(e.target.value.trim()); if (c) { d.category = c; $('[data-new=category]').value = c; } }
});

// ───────── 換頁 ─────────
const frames = new Map();
/** 記帳 App 開過就留著，切回來照片不會不見 */
function open(m, at = '') {
  let f = frames.get(m.id);
  if (!f) {
    f = document.createElement('iframe');
    f.title = m.name; f.src = m.frame + at;
    $('#frames').append(f); frames.set(m.id, f);
  } else if (at) f.contentWindow.location.hash = at;
}
function go(id, set) {
  if (set?.month) month = set.month;
  if (set) Object.assign(st[id] ||= {}, set);
  if (location.hash === '#' + id) render('pick'); else location.hash = '#' + id;
  if (set?.q !== undefined) { const q = $('#bar [data-q]'); if (q) q.value = set.q; } // iPad 按按鈕不會離開搜尋框，要自己清
}
function route() {
  const m = where();
  if (m.frame) open(m);
  const turn = route.at !== m.id;
  if (turn) window.scrollTo(0, 0);
  render(turn ? 'page' : '');
  if (turn && route.at && !m.frame) $('#page').focus({ preventScroll: true }); // 換頁後，讀螢幕的人和鍵盤從新的內容開始
  if (!m.frame) refresh(MODULES.find(x => x.id === route.at)?.frame ? 0 : 300000); // 剛從記帳 App 回來，數字可能變了
  if (!m.frame) route.back = m.id;
  route.at = m.id;
}
$('#back').onclick = () => { location.hash = '#' + (route.back || 'home'); };

// ───────── 旁邊滑出來的那一塊 ─────────
const FORMS = {
  ...Object.assign({}, ...MODULES.map(m => m.forms || {})),
  /** 連上打卡：先貼網址，再選名字、打個人密碼（跟打卡後台第一次登入一樣） */
  punch: () => ({
    title: '連上打卡', ok: '下一步', mini: true,
    body: `<div class="f"><label for="f-u">把打卡網址貼在這裡</label><input id="f-u" name="url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://script.google.com/…" value="${esc(clock.door()?.url || '')}"><p class="note">打卡後台的「人員管理」，按「複製打卡網址」，回來這裡貼上。</p></div>`,
    async save(f) {
      const p = clock.readUrl(f.namedItem('url').value), old = clock.door();
      if (DEMO) return ['url', '示範不用連'];
      if (!p) return ['url', '這不是打卡的網址，回打卡後台再複製一次'];
      const d = p.d || (old?.url === p.url ? old.d : ''); // 網址裡帶著裝置代碼，或這台連過了：先試試看能不能直接用
      if (d) try { await clock.post({ url: p.url, d }, '讀', { 月: new Date().toLocaleDateString('sv').slice(0, 7) }); return hello({ url: p.url, d, who: old?.d === d ? old.who : '' }); } catch (e) { if (!e.gone) throw e; }
      return { ask: 'punchWho', id: p.url, set: (await clock.post({ url: p.url, d: '' }, '名單')).名單 };
    },
  }),
  punchWho: (url, list) => ({
    title: '你是誰？', ok: '連上', mini: true,
    body: `<fieldset class="f"><legend>選你的名字</legend><div class="picks text">${list.map((x, i) => `<label><input type="radio" name="who" value="${esc(x.員工ID)}" ${list.length === 1 && !i ? 'checked' : ''}><span>${esc(x.姓名)}</span></label>`).join('')}</div></fieldset>
      <div class="f"><label for="f-c">你的個人密碼（6 個數字）</label><input id="f-c" name="code" inputmode="numeric" autocomplete="off" maxlength="6"><p class="note">跟打卡用的是同一組。忘記的話，打卡後台的「人員管理」看得到。</p></div>`,
    async save(f) {
      const who = f.namedItem('who').value, code = f.namedItem('code').value.normalize('NFKC').trim(), d = clock.newDevice();
      if (!who) return ['who', '還沒選名字'];
      if (!/^\d{6}$/.test(code)) return ['code', '密碼是 6 個數字'];
      try { const r = await clock.post({ url, d }, '連上', { 員工ID: who, 碼: code, 裝置: navigator.userAgent.match(/iPhone|iPad|Android|Macintosh|Windows/)?.[0] || '' }); return hello({ url, d, who: r.姓名 }); } catch (e) { return ['code', e.message]; }
    },
  }),
  item(id) {
    const x = store.get('items', []).find(i => i.id === id) || { name: '', href: '' };
    return {
      title: id ? '改這個網站' : '加一個常用網站', ok: '存起來',
      body: `<div class="f"><label for="f-w">叫什麼名字</label><input id="f-w" name="name" maxlength="6" autocomplete="off" placeholder="例如 行銷" value="${esc(x.name)}"></div>
        <div class="f"><label for="f-u">網址</label><input id="f-u" name="href" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://" value="${esc(x.href)}"><p class="note">放在設定裡，按了開新頁。只有這台裝置看得到。</p></div>`,
      save(f) {
        const v = k => f.namedItem(k).value.trim(), name = v('name'), raw = v('href');
        if (!name) return ['name', '還沒寫名字'];
        let u = null;
        try { u = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : 'https://' + raw); } catch { /* 下面會說 */ }
        if (!u || !/^https?:$/.test(u.protocol) || !u.hostname.includes('.') && u.hostname !== 'localhost') return ['href', '網址不對，複製整串再貼一次'];
        const next = { id: id || 'x' + Date.now().toString(36), name, href: u.href }, list = store.get('items', []);
        store.set('items', id ? list.map(i => i.id === id ? next : i) : [...list, next]);
        toast(id ? '改好了' : `「${name}」加好了`);
      },
      drop: id && { label: '拿掉', ask: 'dropItem', id },
    };
  },
  dropItem: id => ({ title: '要拿掉這個嗎？', ok: '拿掉', danger: true, body: `<p class="ask-what">${esc(store.get('items', []).find(i => i.id === id)?.name)}</p>`, save() { store.set('items', store.get('items', []).filter(i => i.id !== id)); } }),
};
/** 連上打卡了：記住這台裝置，去拿資料 */
function hello(p) { clock.keepDoor(p); toast(`連上打卡了${p.who ? `，${p.who}` : ''}`); late = true; setTimeout(again, 0); return null; }
let form = null;
const FREE = ['add', 'punch', 'punchWho', 'item', 'dropItem']; // 這幾個不用連試算表也能開
const CLOCK = new Set(MODULES.filter(m => m.src === 'punch').flatMap(m => Object.keys(m.forms || {}))); // 這些用打卡的資料
function ask(kind, id, set) {
  if (CLOCK.has(kind) ? !clock.C : !ledger.D && !FREE.includes(kind)) { $('#dlg').close(); return toast(ledger.linked() ? '還在拿資料，等一下再按' : '要先連上試算表', ledger.linked() ? null : { label: '去連線', do() { open(MODULES.find(m => m.frame), '#settings'); go('shoot'); } }, true); }
  form = { ...FORMS[kind](id, set), kind, id, set };
  const f = $('#dlg-form'), d = form.drop, b = form.back, dlg = $('#dlg');
  dlg.className = form.mini || form.danger || !form.ok ? 'mini' : '';
  f.innerHTML = `<header><h2 id="dlg-t">${form.title}</h2><button class="round" type="button" value="close" aria-label="關掉">${icon('x')}</button></header><div class="in">${form.body}</div>
    <footer><p class="form-bad" id="dlg-bad" role="alert"></p>${form.ok ? `<button class="btn ${form.danger ? 'red' : ''}" value="save">${form.ok}</button>` : ''}${form.more ? `<button class="btn soft" value="more">${form.more}</button>` : ''}
    ${form.danger ? `<button class="btn soft" type="button" ${b ? `data-ask="${b.ask}" data-id="${esc(b.id)}"` : 'value="close"'}>不要</button>` : ''}${d ? `<button class="lnk red" type="button" data-ask="${d.ask}" data-id="${esc(d.id)}">${icon('trash')}${d.label}</button>` : ''}</footer>`;
  if (!dlg.open) dlg.showModal();
  f.querySelector('.in').scrollTop = 0;
  if (kind === 'monthly' || kind === 'slip' && !id || kind === 'fixedAdd') { const a = f.elements.namedItem('amount'); a?.focus(); a?.select(); }
  form.open?.(f.elements, f);
}
const say = t => { $('#dlg-bad').textContent = t; $('#dlg-form').classList.toggle('shake', !!t); };
$('#dlg-form').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target.elements, more = e.submitter?.value === 'more', now = form, ok = $('#dlg-form [value=save]');
  let bad = form.save(f);
  if (bad?.then) { // 要等後台回答的：按鈕先鎖住，不會送兩次
    ok.disabled = true; ok.textContent = '等一下'; say('');
    bad = await bad.catch(x => ['', x.message]);
    if (form !== now || !$('#dlg').open) return;
    ok.disabled = false; ok.textContent = now.ok;
  }
  if (bad?.ask) return ask(bad.ask, bad.id, bad.set);
  if (bad) { say(''); void $('#dlg-form').offsetWidth; say(bad[1]); const at = f.namedItem(bad[0]); (at?.[0] || at)?.focus?.(); return; }
  if (more) { ask(form.kind, form.id, { month: f.namedItem('month').value }); return; }
  $('#dlg').close();
});
for (const t of ['input', 'change']) $('#dlg-form').addEventListener(t, e => { say(''); form.input?.(e, e.currentTarget.elements, e.currentTarget); });
$('#dlg').addEventListener('click', e => {
  const b = e.target.closest('button[type="button"]');
  if (b?.dataset.fill) { const el = $('#dlg-form').elements.namedItem(b.dataset.fill); el.value = b.dataset.v; el.dispatchEvent(new Event('input', { bubbles: true })); }
  else if (b?.value === 'act') { const bad = form.act(b.dataset.act); $('#dlg').close(); if (bad) toast(bad, null, true); }
  else if (e.target === $('#dlg') || b?.value === 'close' || e.target.closest('.menu a')) $('#dlg').close();
});
$('#dlg').addEventListener('close', () => { render(); again(); });

let toastTimer;
/** act：後面接一顆按鈕（復原、再試一次）。bad 的留久一點 */
function toast(t, act, bad) {
  const el = $('#toast'); el.hidden = true; el.innerHTML = `<b class="ic">${icon(bad ? 'alert' : 'check')}</b><span>${esc(t)}</span>${act ? `<button>${act.label}</button>` : ''}`; el.classList.toggle('bad', !!bad); void el.offsetWidth; el.hidden = false;
  if (act) el.querySelector('button').onclick = () => { el.hidden = true; const why = act.do(); if (why) toast(why, null, true); };
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, bad ? 12000 : act ? 7000 : 2800);
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-open],[data-go],[data-ask],[data-month],[data-cat],[data-more],[data-theme-to],[data-cell],[data-sort],[data-add]');
  if (!b) return;
  const d = b.dataset, s = st[where().id] ||= {}, set = d.set && JSON.parse(d.set);
  if (d.cell) return edit(b);
  if (d.add !== undefined) return addRow();
  if (d.themeTo) { store.set('theme', d.themeTo); paint(d.themeTo); return; }
  if ((d.go || d.open) && $('#dlg').open) $('#dlg').close();
  if (d.open) { open(MODULES.find(m => m.frame), d.open); go('shoot'); }
  if (d.go) go(d.go, set);
  if (d.ask) ask(d.ask, d.id, set);
  if (d.month) { month = d.month; s.max = 0; render(d.move); }
  if (d.cat !== undefined) { s.cat = s.cat === d.cat ? '' : d.cat; s.max = 0; render('pick'); }
  if (d.sort) { const o = s.sort ||= {}, was = o[d.in]; o[d.in] = [d.sort, was?.[0] === d.sort ? -was[1] : ['name', 'vendor', 'category', 'notes', 'no'].includes(d.sort) ? 1 : -1]; render(); } // 數字先看大的
  if (d.more !== undefined) { s.max = (s.max || 80) + 80; render(); }
});
document.addEventListener('input', e => { if (e.target.dataset?.q !== undefined) { const s = st[where().id] ||= {}; s.q = e.target.value.trim(); s.max = 0; render(); } });
document.addEventListener('keydown', e => { if (e.target.dataset?.new !== undefined && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addRow(); } });
$('#refresh').onclick = () => refresh();
window.addEventListener('hashchange', route);
let was = small();
window.addEventListener('resize', () => { if (small() !== was) { was = small(); render(); } });
window.addEventListener('beforeunload', e => { if (waiting() || editing) e.preventDefault(); }); // 還沒存完，先問一下
const awake = () => document.visibilityState === 'visible' && !where().frame && !typing() && !$('#dlg').open;
document.addEventListener('visibilitychange', () => { if (awake()) { render(); refresh(60000); } });
setInterval(() => { if (awake()) refresh(120000); }, 30000); // 試算表那邊改了，最慢兩分半這裡也會變
paint(); route();
