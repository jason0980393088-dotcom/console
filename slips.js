// 單據：像試算表一樣一列一張，每一格點了就改。最上面空的那一列直接打就是新的一筆
import { addBtn, esc, money, icon, link, tile, tag, cell, sortHead, stepper, region, opts, amt, iso, dayOf, ymAdd, monYear, small, empty, skeleton } from './ui.js';
import * as L from './ledger.js';

const COLS = [['date', '日期'], ['vendor', '廠商'], ['category', '分類'], ['amount', '金額'], ['notes', '備註'], ['no', '單號']];
const find = id => L.D.slips.find(s => s.id === id);
export const signed = s => L.income(s) ? `<span class="plus">+${money(s.amount)}</span>` : money(s.amount);
export const months = () => [...new Set([...L.D.months.map(m => m.ym), L.nowYm()])].sort();
/** 月初還沒有單據時，先看上一個有單據的月份 */
export const firstMonth = () => { const now = L.nowYm(); return L.D.slips.some(s => s.ym === now) ? now : L.D.slips.map(s => s.ym).sort().at(-1) || now; };
/** 會計師的月份，月份旁邊寫一聲不能改 */
export const locked = ym => ym < L.OPEN ? `<span class="badge shut" title="${L.LOCKED}">${icon('lock')}會計師的數字，不能改</span>` : '';
export const theMonth = st => months().includes(st.month) ? st.month : firstMonth();

export function pick(ym, st) {
  const words = (st.q || '').normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean), [by, dir] = st.sort?.slips || ['date', -1];
  const all = L.D.slips.filter(s => (ym === 'all' || s.ym === ym) && (!st.vendor || s.vendor === st.vendor) && words.every(w => `${s.vendor} ${s.category} ${s.no} ${s.notes} ${s.amount} ${money(s.amount)} ${dayOf(s.date)}`.toLowerCase().includes(w)));
  const list = all.filter(s => !st.cat || s.category === st.cat).sort((a, b) => (by === 'amount' ? a.amount - b.amount : String(a[by]).localeCompare(String(b[by]), 'zh-Hant')) * dir || (a.date < b.date ? 1 : a.date > b.date ? -1 : b.row - a.row));
  return { all, list };
}
/** 每個分類花多少，大的在前面 */
export const byCat = list => Object.entries(list.filter(s => !L.income(s)).reduce((o, s) => { o[s.category] = (o[s.category] || 0) + s.amount; return o; }, {})).map(([name, v]) => ({ name, v })).sort((a, b) => b.v - a.v);

/** 空的那一列：打完按 Enter 就記下來 */
function blank(ym, st, full) {
  const d = st.draft ||= {}, now = L.nowYm(), at = ym === 'all' || ym === now ? iso(new Date()) : iso(new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0));
  const inp = (n, more) => `<input data-new="${n}" data-key="new-${n}" value="${esc(d[n] ?? '')}" autocomplete="off" enterkeyhint="done" ${more}>`;
  return `<tr class="new"><td class="date"><input type="date" data-new="date" data-key="new-date" value="${esc(d.date || at)}" aria-label="新的一筆，日期"></td><td class="vendor">${inp('vendor', 'list="dl-new" placeholder="新的一筆" aria-label="新的一筆，廠商"')}<datalist id="dl-new">${L.D.vendors.map(v => `<option value="${esc(v.name)}">`).join('')}</datalist></td>
    <td class="category"><select data-new="category" data-key="new-category" aria-label="新的一筆，分類">${opts([['', '選分類'], ...L.D.cats.map(c => c.name)], d.category || '')}</select></td><td class="amount">${inp('amount', 'inputmode="decimal" placeholder="金額" aria-label="新的一筆，金額"')}</td><td class="notes">${inp('notes', 'placeholder="備註" aria-label="新的一筆，備註"')}</td>${full ? `<td class="no">${inp('no', 'placeholder="單號" aria-label="新的一筆，單號"')}</td>` : ''}
    <td class="tools"><button class="btn mini-btn" data-add data-key="new-add">${icon('plus')}加</button></td></tr>`;
}
let twice = '';
/** 把空的那一列記下來。回傳 [哪一格, 錯在哪]，好了就回 null */
export function addDraft(d, date) {
  const x = { date: d.date || date, vendor: (d.vendor || '').trim(), category: d.category || '', amount: amt(d.amount), notes: (d.notes || '').trim(), no: (d.no || '').trim() }; x.ym = L.monthOf(x.date);
  if (!x.vendor) return ['vendor', '還沒打廠商'];
  if (!x.category) return ['category', '還沒選分類'];
  if (!x.amount) return ['amount', d.amount ? '金額只能打數字' : '還沒打金額'];
  const sig = x.date + x.vendor + x.amount;
  if (twice !== sig && L.D.slips.some(y => y.date + y.vendor + y.amount === sig)) { twice = sig; return ['amount', '這天已經記過一筆一樣的。真的是兩筆，就再按一次']; }
  const bad = L.addSlip(x); return bad ? ['date', bad] : null;
}

export function table(ym, rows, st, full) {
  const cols = full ? COLS : COLS.slice(0, 5), lockAll = ym !== 'all' && ym < L.OPEN;
  if (small()) return rows.length ? `<ul class="lines">${rows.map(line).join('')}</ul>` : empty('沒有單據。');
  return `<table class="t slips ${full ? 'full' : ''}"><thead><tr>${cols.map(c => sortHead('slips', c, st.sort?.slips || ['date', -1])).join('')}<th scope="col" class="tools"><span class="vh">照片、改、刪除</span></th></tr></thead><tbody>${lockAll ? '' : blank(ym, st, full)}${rows.map(s => {
    const lock = s.ym < L.OPEN, show = { date: dayOf(s.date) || esc(s.raw), vendor: `<b>${esc(s.vendor)}</b>`, category: tag(s.category), amount: signed(s), notes: esc(s.notes), no: esc(s.no) };
    return `<tr>${cols.map(([k, t]) => lock ? `<td class="${k}">${show[k]}</td>` : cell('slips', s.id, k, show[k], `${t} ${k === 'amount' ? money(s.amount) : s[k] || '空白'}`, k)).join('')}
      <td class="tools">${full && s.photo ? `<a class="round" href="${esc(s.photo)}" target="_blank" rel="noopener" aria-label="看${esc(s.vendor)}的照片（開新頁）">${icon('photo')}</a>` : ''}${lock ? icon('lock') : `<button class="round" data-ask="slip" data-id="${esc(s.id)}" aria-label="打開${esc(s.vendor)}，改全部">${icon('pen')}</button>${full ? `<button class="round del" data-ask="dropSlip" data-id="${esc(s.id)}" aria-label="刪掉${esc(s.vendor)} ${money(s.amount)}">${icon('trash')}</button>` : ''}`}</td></tr>`;
  }).join('')}</tbody></table>${rows.length ? '' : empty(st.q || st.cat || st.vendor ? '找不到這樣的單據。' : ym < L.OPEN ? '這個月只有會計師給的總數，沒有一張一張的單據。' : '這個月還沒有單據。')}`;
}
/** 手機：一張一列，按了從下面滑出來改 */
export function line(s) {
  const lock = s.ym < L.OPEN, inner = `${tile(s.category, 'sm')}<span class="l-t"><b>${esc(s.vendor)}</b><small>${[dayOf(s.date), s.category, s.notes].filter(Boolean).map(esc).join('，')}</small></span><span class="l-n">${signed(s)}</span>${icon(lock ? 'lock' : 'next')}`;
  return `<li>${lock ? `<div class="ln">${inner}</div>` : `<button class="ln" data-ask="slip" data-id="${esc(s.id)}" data-key="${esc(s.id)}">${inner}</button>`}</li>`;
}
export const finder = (say = '找廠商、金額、備註') => `<label class="find">${icon('search')}<span class="vh">搜尋</span><input type="search" data-q placeholder="${say}" autocomplete="off" enterkeyhint="search"></label>`;

function view(d, st, busy) {
  if (!d) return { body: busy ? skeleton() : empty('還沒有資料。') };
  const ym = st.month === 'all' ? 'all' : theMonth(st), { all, list } = pick(ym, st), cats = byCat(all), n = st.max || 120, sum = L.spent(list) || list.reduce((t, s) => t + s.amount, 0), inc = all.filter(L.income);
  const chip = (name, v) => `<button class="chip k" data-cat="${esc(name)}" data-key="c${esc(name)}" aria-pressed="${(st.cat || '') === name}">${name ? tile(name, 'xs') : ''}${esc(name || '全部')}<b>${money(v)}</b></button>`;
  return { title: ym === 'all' ? '全部的單據' : `${monYear(ym)}的單據`, tool: stepper(months(), ym, true), acts: link({ go: 'shoot', label: '拍單據', icon: 'camera' }, 'btn soft') + addBtn, bar: `${finder()}<div class="chips">${chip('', L.spent(all))}${cats.map(c => chip(c.name, c.v)).join('')}${inc.length ? chip(inc[0].category, inc.reduce((t, s) => t + s.amount, 0)) : ''}</div>`,
    body: `<div class="sheet">${region({ cls: 'w12', ic: 'receipt', key: 'slips-full', title: `${list.length} 張`, right: `${st.vendor ? link({ go: 'slips', set: { vendor: '' }, label: `只看${st.vendor}`, icon: 'x' }, 'chip') : ''}<b>${money(sum)}</b>`, body: `${ym !== 'all' && ym < L.OPEN ? `<p class="lock">${icon('lock')}${L.LOCKED}</p>` : ''}${table(ym, list.slice(0, n), st, true)}${list.length > n ? `<p class="center"><button class="btn soft" data-more>再看多一點，還有 ${list.length - n} 張</button></p>` : ''}` })}</div>` };
}
function edit(id, f) {
  const s = find(id); if (!s) return null;
  const go = v => L.changeSlip(s, v);
  if (f === 'date') return { type: 'date', value: s.date, save: v => go({ date: v }) };
  if (f === 'amount') return { type: 'num', value: String(s.amount), save: v => { const n = amt(v); return n === null ? '金額只能打數字' : go({ amount: n }); } };
  if (f === 'category') return { type: 'pick', value: s.category, options: [...new Set([...L.D.cats.map(c => c.name), s.category])], save: v => go({ category: v }) };
  if (f === 'vendor') return { type: 'combo', value: s.vendor, options: L.D.vendors.map(v => v.name), save: v => go({ vendor: v.trim() }) };
  return { type: 'text', value: s[f], save: v => go({ [f]: v.trim() }) };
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
    return { title: '要刪掉這張嗎？', ok: '刪掉', danger: true, back: { ask: 'slip', id }, body: `<ul class="lines">${line(s)}</ul><p class="note">試算表裡這一列也會刪掉${s.photo ? '，照片會留在雲端硬碟' : ''}。</p>`, save: () => { const bad = L.dropSlip(s); return bad ? ['', bad] : null; } };
  },
};
export default { id: 'slips', name: '單據', icon: 'receipt', src: 'books', view, forms, cell: edit };
