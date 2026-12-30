// 單據：照日期一張一張排，左邊的圖示就是分類。按一張，旁邊跳出來改
import { esc, money, icon, link, tile, lookOf, opts, amt, iso, dayOf, dayName, ymAdd, monYear, empty, skeleton, monthPills } from './ui.js';
import * as L from './ledger.js';

const find = id => L.D.slips.find(s => s.id === id);
export const signed = s => L.income(s) ? `<span class="plus">+${money(s.amount)}</span>` : money(s.amount);
const months = () => [...new Set([...L.D.months.map(m => m.ym), L.nowYm()])].sort();
/** 月初還沒有單據時，先看上一個有單據的月份 */
export const firstMonth = () => { const now = L.nowYm(); return L.D.slips.some(s => s.ym === now) ? now : L.D.slips.map(s => s.ym).sort().at(-1) || now; };
const newest = (a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.row - a.row;

/** 一張單據一列 */
export function row(s, day) {
  const lock = s.ym < L.OPEN, sub = [day && dayOf(s.date), s.category, s.notes].filter(Boolean).map(esc).join('，');
  const inner = `${tile(s.category)}<span class="r-t"><b>${esc(s.vendor)}</b><small>${sub}</small></span><span class="r-n">${signed(s)}</span><span class="r-g">${icon(lock ? 'lock' : 'next')}</span>`;
  return `<li>${lock ? `<div class="row">${inner}</div>` : `<button class="row" data-ask="slip" data-id="${esc(s.id)}" data-key="${esc(s.id)}" aria-label="${esc(`${s.vendor} ${money(s.amount)}，按了可以改`)}">${inner}</button>`}</li>`;
}
export const recent = (list, n) => [...list].sort(newest).slice(0, n);
/** 每個分類花多少，大的在前面 */
export const byCat = list => Object.entries(list.filter(s => !L.income(s)).reduce((o, s) => { o[s.category] = (o[s.category] || 0) + s.amount; return o; }, {})).map(([name, v]) => ({ name, v })).sort((a, b) => b.v - a.v);

function view(d, st, busy) {
  if (!d) return { body: busy ? skeleton() : empty('還沒有資料。') };
  const ym = st.month || firstMonth(), words = (st.q || '').normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
  const inMonth = d.slips.filter(s => ym === 'all' || s.ym === ym), base = inMonth.filter(s => (!st.vendor || s.vendor === st.vendor) && words.every(w => `${s.vendor} ${s.category} ${s.no} ${s.notes} ${s.amount} ${money(s.amount)} ${dayOf(s.date)}`.toLowerCase().includes(w)));
  const list = base.filter(s => !st.cat || s.category === st.cat).sort(st.big ? (a, b) => b.amount - a.amount : newest), cats = byCat(base), max = Math.max(1, ...cats.map(c => c.v));
  const inc = base.filter(L.income), n = st.max || 80, shown = list.slice(0, n);
  let html = '';
  if (st.big) html = `<ul class="list card">${shown.map(s => row(s, true)).join('')}</ul>`;
  else for (let i = 0; i < shown.length;) { const day = shown[i].date, own = []; while (i < shown.length && shown[i].date === day) own.push(shown[i++]); const [d1, d2] = dayName(day); html += `<section class="oneday"><h3>${d1}<small>${d2}</small>${own.length > 1 ? `<small>${money(L.spent(own))}</small>` : ''}</h3><ul class="list card">${own.map(s => row(s)).join('')}</ul></section>`; }
  const chip = (name, label, v) => `<button data-cat="${esc(name)}" data-key="c${esc(name)}" aria-pressed="${(st.cat || '') === name}">${name ? tile(name, 'sm') : ''}<span>${esc(label)}</span><b>${money(v)}</b>${name ? `<i class="k${lookOf(name).n}" style="--w:${Math.max(.02, v / max).toFixed(3)}"></i>` : ''}</button>`;
  return { tool: monthPills(months(), ym, true),
    bar: `<div class="find"><label>${icon('search')}<span class="vh">搜尋</span><input type="search" data-q placeholder="找廠商、金額、備註" autocomplete="off" enterkeyhint="search"></label><button class="chip" data-toggle="big" data-key="big" aria-pressed="${!!st.big}">金額大的在前面</button></div>`,
    body: `<div class="two-col"><div class="main-col">
      ${st.vendor || st.cat || st.q ? `<p class="now-on">正在看${[st.vendor, st.cat, st.q && `「${st.q}」`].filter(Boolean).map(esc).join('、')}，${list.length} 張，共 <b>${money(L.spent(list) || list.reduce((t, s) => t + s.amount, 0))}</b>${link({ go: 'slips', set: { cat: '', vendor: '', q: '' }, label: '看全部', icon: 'x' }, 'chip')}</p>` : ''}
      ${ym !== 'all' && ym < L.OPEN ? `<p class="lock">${icon('lock')}${L.LOCKED}</p>` : ''}
      ${html || empty(st.q || st.cat || st.vendor ? '找不到這樣的單據。' : '這個月還沒有單據。', link({ ask: 'slip', label: '記一筆', icon: 'pen' }, 'btn'))}
      ${list.length > n ? `<p class="center"><button class="btn soft" data-more>再看多一點，還有 ${list.length - n} 張</button></p>` : ''}</div>
      <aside class="cats card"><h2 class="wide">花在哪一類</h2><div class="cat-list">${chip('', '全部', L.spent(base))}${cats.map(c => chip(c.name, c.name, c.v)).join('')}${inc.length ? chip(inc[0].category, '額外收入', inc.reduce((t, s) => t + s.amount, 0)) : ''}</div></aside></div>` };
}

/** 選分類：一格一格的圖示，按了就選 */
export const catPick = (list, now, name = 'category') => `<div class="picks">${list.map(c => `<label><input type="radio" name="${name}" value="${esc(c)}" ${c === now ? 'checked' : ''}><span>${tile(c)}${esc(c)}</span></label>`).join('')}</div>`;
export const bigAmt = (v, name = 'amount', label = '多少錢') => `<label class="amt"><span class="vh">${label}</span><i>$</i><input name="${name}" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(v ?? '')}"></label>`;

const forms = {
  add: () => ({ title: '要記什麼？', body: `<div class="choose">${link({ go: 'shoot', label: '拍單據' }, 'big-act hot', `<span class="ic">${icon('camera')}</span><b>拍單據</b><small>拍照就好，會自己讀</small>`)}${link({ ask: 'slip', label: '自己打' }, 'big-act', `<span class="ic">${icon('pen')}</span><b>自己打</b><small>沒有單據的，像計程車、手續費</small>`)}</div>` }),
  slip(id, set = {}) {
    const s = id && find(id), now = L.nowYm(), at = !s && set.month && set.month !== 'all' && set.month >= L.OPEN && set.month < now ? set.month : now;
    const today = iso(new Date()), yest = iso(new Date(Date.now() - 864e5)), date = s ? s.date : at === now ? today : iso(new Date(Number(at.slice(0, 4)), Number(at.slice(5)), 0));
    const ms = []; for (let m = L.OPEN; m <= ymAdd(now, 1); m = ymAdd(m, 1)) ms.push([m, monYear(m)]);
    const ownCat = { v: !!s || !!set.cat }, ownMon = { v: !!s && s.ym !== L.monthOf(s.date) }; let twice = '';
    const often = Object.entries(L.D.slips.filter(x => x.ym >= ymAdd(now, -2) && !L.income(x)).reduce((o, x) => { o[x.vendor] = (o[x.vendor] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]);
    return {
      title: s ? '改這張單' : '記一筆', ok: s ? '存起來' : '記好了', more: s ? '' : '記好，再記一筆',
      body: `${bigAmt(s?.amount)}
        <div class="f"><label for="f-v">跟誰買的</label><input id="f-v" name="vendor" list="dl-vendor" autocomplete="off" placeholder="打廠商或項目的名字" value="${esc(s?.vendor || set.vendor || '')}"><datalist id="dl-vendor">${L.D.vendors.map(v => `<option value="${esc(v.name)}">`).join('')}</datalist>
          ${s ? '' : `<div class="chips">${often.map(v => `<button type="button" class="chip" data-fill="vendor" data-v="${esc(v)}">${esc(v)}</button>`).join('')}</div>`}</div>
        <fieldset class="f"><legend>哪一類</legend>${catPick([...new Set([...L.D.cats.map(c => c.name), ...(s ? [s.category] : [])])], s?.category || set.cat)}</fieldset>
        <div class="f"><label for="f-d">哪一天</label><div class="line"><input id="f-d" name="date" type="date" value="${esc(date)}"><button type="button" class="chip" data-fill="date" data-v="${today}">今天</button><button type="button" class="chip" data-fill="date" data-v="${yest}">昨天</button></div></div>
        <details ${s && (s.no || s.notes || s.ym !== L.monthOf(s.date)) ? 'open' : ''}><summary>備註、單號、算在哪個月</summary>
          <div class="f"><label for="f-n">備註</label><input id="f-n" name="notes" autocomplete="off" value="${esc(s?.notes || '')}"></div>
          <div class="half"><div class="f"><label for="f-o">單號</label><input id="f-o" name="no" autocomplete="off" autocapitalize="characters" value="${esc(s?.no || '')}"></div><div class="f"><label for="f-m">算在哪個月</label><select id="f-m" name="month">${opts(ms, s?.ym || at)}</select></div></div></details>
        ${s?.photo ? link({ href: s.photo, label: '看這張的照片', icon: 'photo' }, 'btn soft wide') : ''}<p class="note">退貨的話，金額前面加減號。</p>`,
      input(e, f) {
        const n = e.target.name, v = k => f.namedItem(k);
        if (n === 'category') ownCat.v = true;
        if (n === 'month') ownMon.v = true;
        if (n === 'vendor' && !ownCat.v) { const c = L.vendorCat(v('vendor').value.trim()); if (c) v('category').value = c; }
        if (n === 'date' && !ownMon.v && v('date').value) v('month').value = L.monthOf(v('date').value);
      },
      save(f) {
        const v = k => (f.namedItem(k).value || '').trim(), x = { date: v('date'), ym: v('month'), vendor: v('vendor'), category: v('category'), no: v('no'), notes: v('notes'), amount: amt(v('amount')) };
        if (x.amount === null || !x.amount) return ['amount', '先打金額'];
        if (!x.vendor) return ['vendor', '還沒寫跟誰買的'];
        if (!x.category) return ['vendor', '還沒選是哪一類'];
        const sig = x.date + x.vendor + x.amount;
        if (!s && twice !== sig && L.D.slips.some(y => y.date + y.vendor + y.amount === sig)) { twice = sig; return ['amount', '這天已經記過一筆一樣的。真的是兩筆，就再按一次']; }
        const bad = s ? L.changeSlip(s, x) : L.addSlip(x);
        return bad ? ['date', bad] : null;
      },
      drop: s && { label: '刪掉', ask: 'dropSlip', id },
    };
  },
  dropSlip(id) {
    const s = find(id);
    return { title: '要刪掉這張嗎？', ok: '刪掉', danger: true, back: { ask: 'slip', id }, body: `<ul class="list plain">${row(s, true)}</ul><p class="note">試算表裡這一列也會刪掉${s.photo ? '，照片會留在雲端硬碟' : ''}。</p>`, save: () => { const bad = L.dropSlip(s); return bad ? ['', bad] : null; } };
  },
};
export default { id: 'slips', name: '單據', icon: 'receipt', src: 'books', view, forms };
