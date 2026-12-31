// 廠商：一家一列，這個月進了多少、對帳單對不對得上
import { addBtn, esc, money, icon, link, tile, tag, cell, sortHead, stepper, region, amt, monYear, small, empty, skeleton } from './ui.js';
import * as L from './ledger.js';
import { locked, theMonth, months, line, catPick, finder } from './slips.js';

const COLS = [['name', '廠商'], ['category', '分類'], ['count', '張數'], ['sum', '這個月'], ['bill', '對帳單'], ['diff', '結果']];
function rowsOf(ym) {
  const m = L.month(ym), by = {}, own = L.D.slips.filter(s => s.ym === ym);
  const at = (n, c) => by[n] ||= { name: n, category: L.vendorCat(n) || c || '', alias: L.D.vendors.find(v => v.name === n)?.alias || '', known: L.D.vendors.some(v => v.name === n), count: 0, sum: 0, bill: m?.bills[n] ?? null };
  L.D.vendors.forEach(v => at(v.name));
  (m?.regular || []).filter(n => !own.some(s => s.vendor === n && L.income(s))).forEach(n => at(n)); // 額外收入不是廠商
  own.filter(s => !L.income(s)).forEach(s => { const v = at(s.vendor, s.category); v.count++; v.sum += s.amount; });
  return Object.values(by).map(v => ({ ...v, diff: v.bill === null ? null : v.bill - v.sum })).sort((a, b) => b.sum - a.sum || a.name.localeCompare(b.name, 'zh-Hant'));
}
const state = v => v.diff === null ? '' : Math.abs(v.diff) < 1 ? `<span class="badge good">${icon('check')}對上了</span>` : `<span class="badge bad">${icon('alert')}差 ${money(Math.abs(v.diff))}</span>`;

export function table(ym, st, full) {
  const [by, dir] = st.sort?.vendors || ['sum', -1], q = full ? (st.q || '').toLowerCase() : '', lock = ym < L.OPEN;
  const rows = rowsOf(ym).filter(v => (full || v.count) && `${v.name} ${v.alias} ${v.category}`.toLowerCase().includes(q)).sort((a, b) => (['name', 'category'].includes(by) ? a[by].localeCompare(b[by], 'zh-Hant') : (a[by] ?? -1e12) - (b[by] ?? -1e12)) * dir || b.sum - a.sum), max = Math.max(1, ...rows.map(v => v.sum));
  if (!rows.length) return empty(q ? '找不到這家廠商。' : '這個月還沒有進貨。');
  if (small()) return `<ul class="lines">${rows.slice(0, full ? 999 : 6).map(v => `<li><button class="ln" data-ask="vendor" data-id="${esc(`${ym}|${v.name}`)}" data-key="v${esc(v.name)}">${tile(v.category, 'sm')}<span class="l-t"><b>${esc(v.name)}</b><small>${v.count ? `${v.count} 張` : '還沒進貨'}</small>${state(v)}</span><span class="l-n">${v.count ? money(v.sum) : ''}</span>${icon('next')}</button></li>`).join('')}</ul>${!full && rows.length > 6 ? `<p class="center">${link({ go: 'vendors', label: `看全部 ${rows.length} 家` }, 'btn soft')}</p>` : ''}`;
  const see = v => ({ go: 'slips', set: { month: ym, vendor: v.name, cat: '', q: '' } }), cols = full ? COLS : COLS.filter(c => c[0] !== 'category');
  return `<table class="t vendors ${full ? 'full' : ''}"><thead><tr>${cols.map(c => sortHead('vendors', c, [by, dir])).join('')}<th scope="col" class="tools"><span class="vh">打開</span></th></tr></thead><tbody>${rows.map(v => `<tr class="${v.count ? '' : 'idle'}"><td class="name">${full ? '' : tile(v.category, 'xs')}<b>${esc(v.name)}</b></td>
    ${!full ? '' : v.known && L.canVendor() ? cell('vendors', v.name, 'category', v.category ? tag(v.category) : '<em>選分類</em>', `${v.name}的分類 ${v.category}`, 'category') : `<td class="category">${v.category ? tag(v.category) : ''}</td>`}
    <td class="count">${v.count ? link({ ...see(v), label: `${v.count} 張`, say: `看${v.name}的 ${v.count} 張單據` }) : ''}</td><td class="sum"><span class="bar k" style="--w:${(v.sum / max).toFixed(3)}">${v.count ? money(v.sum) : ''}</span></td>
    ${lock ? `<td class="bill">${v.bill === null ? '' : money(v.bill)}</td>` : cell('vendors', `${ym}|${v.name}`, 'bill', v.bill === null ? '<em>填</em>' : money(v.bill), `${v.name}的對帳單 ${v.bill === null ? '空白' : money(v.bill)}`, 'bill')}<td class="diff">${state(v)}</td>
    <td class="tools"><button class="round" data-ask="vendor" data-id="${esc(`${ym}|${v.name}`)}" aria-label="打開${esc(v.name)}">${icon('pen')}</button></td></tr>`).join('')}</tbody></table>`;
}
function view(d, st, busy) {
  if (!d) return { body: busy ? skeleton() : empty('還沒有資料。') };
  const ym = theMonth(st), all = rowsOf(ym);
  return { title: `${monYear(ym)}的廠商`, tool: stepper(months(), ym) + locked(ym), acts: (L.canVendor() ? link({ ask: 'vendorAdd', label: '加一家', icon: 'plus' }, 'btn soft') : '') + addBtn, bar: finder('找廠商'),
    body: `<div class="sheet">${region({ cls: 'w12', ic: 'store', key: 'vendors-full', title: `${all.filter(v => v.count).length} 家有進貨`, right: `<b>${money(all.reduce((t, v) => t + v.sum, 0))}</b>`, body: `${ym < L.OPEN ? `<p class="lock">${icon('lock')}${L.LOCKED}</p>` : ''}${table(ym, st, true)}` })}</div>` };
}
const edit = (id, f) => f === 'category'
  ? { type: 'pick', value: L.vendorCat(id), options: [...new Set([...cats(), L.vendorCat(id)].filter(Boolean))], save: v => L.setVendor(id, { category: v }) }
  : { type: 'num', value: String(L.month(id.slice(0, 7))?.bills[id.slice(8)] ?? ''), save: v => { const n = amt(v); return n === null ? '金額只能打數字' : L.setBill(id.slice(0, 7), id.slice(8), n); } };
const cats = () => L.D.cats.filter(c => c.group !== '收入').map(c => c.name);
const alias = v => `<div class="f"><label for="f-a">單據上印的名字</label><input id="f-a" name="alias" autocomplete="off" value="${esc(v)}"><p class="note">拍單據時，看到這個名字就知道是這家。沒有就空著。</p></div>`;
const forms = {
  vendor(id) {
    const ym = id.slice(0, 7), name = id.slice(8), v = rowsOf(ym).find(x => x.name === name), lock = ym < L.OPEN, can = v.known && L.canVendor(), own = L.D.slips.filter(s => s.ym === ym && s.vendor === name);
    return { title: esc(name), ok: lock && !can ? '' : '存起來',
      body: `<div class="sum-up">${tile(v.category, 'lg')}<div><small>${monYear(ym)}總共</small><b>${money(v.sum)}</b></div>${state(v)}</div>
        ${own.length ? `<ul class="lines">${own.sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 5).map(line).join('')}</ul>${own.length > 5 ? link({ go: 'slips', set: { month: ym, vendor: name, cat: '', q: '' }, label: `看全部 ${own.length} 張` }, 'btn soft wide') : ''}` : ''}
        ${lock ? '' : `<div class="f"><label for="f-b">${monYear(ym)}的對帳單寫多少</label><div class="cash"><i>$</i><input id="f-b" name="bill" inputmode="decimal" autocomplete="off" placeholder="收到再填" value="${v.bill ?? ''}"></div></div>`}
        ${can ? `<details><summary>改分類、單據上的名字</summary><fieldset class="f"><legend>哪一類</legend>${catPick([...new Set([...cats(), v.category].filter(Boolean))], v.category)}</fieldset>${alias(v.alias)}</details>` : ''}`,
      save(f) {
        const t = (f.namedItem('bill')?.value || '').trim(), n = amt(t), g = k => (f.namedItem(k)?.value || '').trim();
        if (t && n === null) return ['bill', '金額只能打數字'];
        if (can && (g('category') !== v.category || g('alias') !== v.alias)) L.setVendor(name, { category: g('category'), alias: g('alias') });
        const bad = t && n !== v.bill ? L.setBill(ym, name, n) : '';
        return bad ? ['bill', bad] : null;
      },
      drop: can && !own.length && { label: '拿掉這家', ask: 'dropVendor', id: name } };
  },
  vendorAdd: () => ({ title: '加一家廠商', ok: '加進去', body: `<div class="f"><label for="f-w">廠商名稱</label><input id="f-w" name="name" autocomplete="off" maxlength="30"></div><fieldset class="f"><legend>賣什麼的</legend>${catPick(cats())}</fieldset>${alias('')}`,
    save(f) {
      const g = k => (f.namedItem(k).value || '').trim(), name = g('name');
      if (!name) return ['name', '還沒寫廠商名稱'];
      if (L.D.vendors.some(x => x.name === name)) return ['name', '已經有這家了'];
      if (!g('category')) return ['name', '還沒選賣什麼的'];
      L.setVendor(name, { add: true, category: g('category'), alias: g('alias') }); return null;
    } }),
  dropVendor: id => ({ title: '要拿掉這家嗎？', ok: '拿掉', danger: true, body: `<p class="ask-what">${esc(id)}</p><p class="note">以前記過的單據都會留著，只是不再出現在廠商裡。</p>`, save: () => { L.setVendor(id, { remove: true }); return null; } }),
};
export default { id: 'vendors', name: '廠商', icon: 'store', src: 'books', view, forms, cell: edit };
