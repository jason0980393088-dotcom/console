// 控制台的外框：左邊選單、右邊畫面、打開記帳。有哪些項目寫在 modules.js
import { MODULES } from './modules.js';
import { DEMO, jz, esc, icon, link, lead } from './ui.js';
import { readPunchUrl, savePunch, punchNow } from './punch.js';

const $ = s => document.querySelector(s);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('hub.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('hub.' + k, JSON.stringify(v)); } catch { toast('這台裝置存不進去，可能是無痕模式'); } },
};
const CACHE = DEMO ? 'data.demo' : 'data';

// 自己按「加一個項目」加的：只有名稱、網址、說明，按了開新頁
const mine = () => store.get('items', []).map(x => ({
  id: x.id, name: x.name, icon: 'link',
  view: () => ({ acts: link({ ask: 'item', id: x.id, label: '修改' }, 'btn ghost') + link({ href: x.href, label: '打開' }, 'btn'), body: `<div class="grid">${lead({ span: 12, cap: '自己加的項目', big: x.name, sub: x.note })}</div>` }),
}));
const all = () => [...MODULES, ...mine()];
const cache = store.get(CACHE, {}); // { id: { at, d } }
const st = {}; // 每個項目現在看哪個月
const wrong = {}; // 這次沒更新到的原因
let busy = false;

const where = () => { const [, id, app] = location.hash.match(/^#([\w-]+)(\/app)?$/) || []; const m = all().find(x => x.id === id) || MODULES[0]; return { m, app: !!(app && m.frame) }; };
const when = t => { const d = new Date(t), hm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; return d.toDateString() === new Date().toDateString() ? hm : `${d.getMonth() + 1}/${d.getDate()} ${hm}`; };

// ───────── 畫面 ─────────
/** move：這次為什麼重畫，決定要動哪裡。page 換頁、prev／next 換月份、pick 換圖，其他不動 */
function render(move = '') {
  const { m, app } = where(), c = cache[m.id];
  put($('#menu'), all().map(x => {
    const n = cache[x.id] && !x.setup?.() ? x.count?.(cache[x.id].d) : 0;
    return `<a href="#${esc(x.id)}" ${x.id === m.id ? 'aria-current="page"' : ''}>${icon(x.icon)}<span>${esc(x.name)}</span>${n ? `<i aria-label="${n} 件要處理">${n}</i>` : ''}</a>`;
  }).join('') + `<button class="add" data-ask="item">${icon('plus')}<span>加一個項目</span></button>`);

  const off = !m.load || m.setup?.(), v = m.view(off ? undefined : c?.d, st[m.id] ||= {}, busy);
  put($('#title'), esc(m.name)); put($('#tool'), v.tool || ''); put($('#acts'), v.acts || '');
  $('#demo').hidden = !DEMO;
  $('#fresh').textContent = off ? '' : busy ? '更新中…' : c ? `資料 ${when(c.at)}` : '';
  $('#refresh').hidden = !!off; $('#refresh').disabled = busy;
  $('#page').dataset.move = move;
  put($('#page'), (wrong[m.id] ? `<p class="wrong" role="alert">${icon('alert')}沒更新到：${esc(wrong[m.id])}${c ? `。下面是 ${when(c.at)} 的數字` : ''}</p>` : '') + v.body);

  $('#stage').hidden = !app;
  $('#main').inert = app;
  for (const [k, f] of frames) f.hidden = k !== m.id;
  $('#back').href = '#' + m.id;
  put($('#back'), `${icon('prev')}回${esc(m.name)}總覽`);
  document.title = `${m.name}｜三旬控制台`;
}
/** 內容一樣就不要重畫，焦點和捲動位置才不會跑掉 */
function put(el, html) {
  if (el._html === html) return;
  const key = el.contains(document.activeElement) && document.activeElement.dataset.key;
  el._html = html; el.innerHTML = html;
  if (key) (el.querySelector(`[data-key="${key}"]:not(:disabled)`) || el.querySelector('[data-key]:not(:disabled)'))?.focus({ preventScroll: true });
}

/** 先顯示上次的資料，背景再拿新的；一個拿不到，不影響別的 */
async function refresh(olderThan = 0) {
  const go = MODULES.filter(m => m.load && !m.setup?.() && Date.now() - (cache[m.id]?.at || 0) >= olderThan);
  if (busy || !go.length) return;
  busy = true; render();
  await Promise.all(go.map(async m => {
    try { cache[m.id] = { d: await m.load(), at: Date.now() }; store.set(CACHE, cache); delete wrong[m.id]; }
    catch (e) { wrong[m.id] = e.message; }
    render();
  }));
  busy = false; render();
}

// ───────── 在控制台裡面打開記帳（開過的留著，切回來照片不會不見） ─────────
const frames = new Map();
function open(m, at = '') {
  let f = frames.get(m.id);
  if (!f) {
    f = document.createElement('iframe');
    f.title = m.name; f.src = m.frame + at;
    $('#frames').append(f); frames.set(m.id, f);
  } else if (at) f.contentWindow.location.hash = at;
  if (location.hash !== `#${m.id}/app`) location.hash = `#${m.id}/app`;
  return f;
}
const wait = async (get, ms) => { for (const end = Date.now() + ms; Date.now() < end; await new Promise(r => setTimeout(r, 120))) { const x = get(); if (x) return x; } };
/** 打開記帳的「看帳」，切到某一個分頁（slips 是單據） */
async function openTab(m, at) {
  const [hash, tab] = at.split(':'), f = open(m, hash), find = q => f.contentDocument?.querySelector(q);
  if (tab) (await wait(() => find('#bk-body')?.children.length && find(`#bk-tabs [data-tab="${tab}"]`), 20000))?.click();
  const search = async text => { const box = await wait(() => find('#bk-q'), 20000); if (box && box.value !== text) { box.value = text; box.dispatchEvent(new f.contentWindow.Event('input', { bubbles: true })); } return !!box; };
  if (tab === 'slips') await search(''); // 上次找過的字不要留著
  return { find, search };
}
/** 打開某一張單的「改這張」：用記帳自己的搜尋找到它，再按它的按鈕，改的規則都跟記帳一樣 */
async function openSlip(key) {
  const m = where().m, [ym, row] = key.split('|'), s = cache[m.id].d.slips.find(x => x.ym === ym && String(x.row) === row);
  if (DEMO && jz('cfg')?.url !== 'demo') return toast('這是示範數字，不能改');
  const { find, search } = await openTab(m, '#books:slips');
  const edit = await search(`${s.vendor} ${Math.round(s.amount)}`) && await wait(() => find(`#slip-results [data-slip-edit][data-m="${CSS.escape(ym)}"][data-row="${CSS.escape(row)}"]`), 15000);
  if (edit) edit.click(); else toast('找不到這張單，回總覽按「更新」再試一次');
}

function route() {
  const { m, app } = where();
  if (app && !frames.has(m.id)) open(m);
  const turn = route.at !== m.id;
  if (turn) window.scrollTo(0, 0);
  render(turn ? 'page' : '');
  if (turn && route.at) $('#page').focus({ preventScroll: true }); // 換頁後，讀螢幕的人和鍵盤從新的內容開始
  route.at = m.id;
  if (!app) refresh(route.app ? 0 : 300000); // 剛從記帳回來，數字可能變了
  route.app = app;
}

// ───────── 對話框 ─────────
const FORMS = {
  punch: () => ({
    title: '打卡網址',
    body: `<label>網址<input name="url" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(punchNow())}"></label>
      <p class="note">打開平常用的打卡頁，複製上面的網址貼進來。只存在這台裝置。</p>`,
    save(f) {
      const p = readPunchUrl(f.namedItem('url').value);
      if (!p) return ['url', '這不是打卡的網址。要 https://script.google.com 開頭、/exec 結尾'];
      savePunch(p); toast('打卡網址存好了');
    },
  }),
  item: id => {
    const x = store.get('items', []).find(i => i.id === id) || { name: '', href: '', note: '' };
    return {
      title: id ? '修改項目' : '加一個項目',
      body: `<label>名稱<input name="name" maxlength="6" autocomplete="off" placeholder="例如 行銷" value="${esc(x.name)}"></label>
        <label>網址<input name="href" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://" value="${esc(x.href)}"></label>
        <label>說明（可以不填）<input name="note" maxlength="30" autocomplete="off" value="${esc(x.note)}"></label>
        <p class="note">只會出現在這台裝置，按了會開新頁。</p>`,
      save(f) {
        const v = k => f.namedItem(k).value.trim(), name = v('name'), raw = v('href');
        if (!name) return ['name', '請填名稱'];
        let u = null;
        try { u = new URL(/^[a-z][a-z\d+.-]*:/i.test(raw) ? raw : 'https://' + raw); } catch { /* 下面會說 */ }
        if (!u || !/^https?:$/.test(u.protocol) || !u.hostname.includes('.') && u.hostname !== 'localhost') return ['href', '網址不對，複製整串再貼一次'];
        const next = { id: id || 'x' + Date.now().toString(36), name, href: u.href, note: v('note') }, list = store.get('items', []);
        store.set('items', id ? list.map(i => i.id === id ? next : i) : [...list, next]);
        toast(id ? '改好了' : `「${name}」加好了`);
        location.hash = '#' + next.id;
      },
      drop: id && (() => { store.set('items', store.get('items', []).filter(i => i.id !== id)); toast(`「${x.name}」拿掉了`); location.hash = '#' + MODULES[0].id; }),
    };
  },
};
let form = null;
function ask(kind, id) {
  form = FORMS[kind](id);
  $('#dlg-form').innerHTML = `<h2 id="dlg-t">${form.title}</h2>${form.body}<p class="form-bad" id="dlg-bad" role="alert"></p>
    <div class="acts"><button class="btn" value="save">儲存</button><button class="lnk" value="close" type="button">取消</button>${form.drop ? '<button class="lnk" value="drop" type="button">拿掉這個項目</button>' : ''}</div>`;
  $('#dlg').showModal();
}
$('#dlg-form').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target.elements, bad = form.save(f);
  if (bad) { $('#dlg-bad').textContent = bad[1]; f.namedItem(bad[0]).focus(); return; }
  $('#dlg').close(); render(); refresh(60000);
});
$('#dlg').addEventListener('click', e => {
  const v = e.target === $('#dlg') ? 'close' : e.target.closest('button[type="button"]')?.value;
  if (!v) return;
  if (v === 'drop') form.drop();
  $('#dlg').close(); render();
});

let toastTimer;
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 2800); }

document.addEventListener('click', e => {
  const b = e.target.closest('[data-open],[data-slip],[data-ask],[data-month],[data-pick],[data-sort]');
  if (!b) return;
  const { open: at, slip, ask: kind, month, move, pick, sort, id } = b.dataset, m = where().m, s = st[m.id];
  if (at) openTab(m, at);
  if (slip) openSlip(slip);
  if (kind) ask(kind, id);
  if (month) { s.month = month; render(move); }
  if (pick) { s.pick = pick; render('pick'); }
  if (sort) { s.sort = [sort, s.sort?.[0] === sort ? -s.sort[1] : sort === 'name' ? 1 : -1]; render(); } // 數字先看大的
});
$('#refresh').onclick = () => refresh();
window.addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !where().app) { render(); refresh(300000); } });
route();
