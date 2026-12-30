// 廠商：一家一張卡片。按下去看這個月進了什麼、對帳單對不對得上、改分類
import { esc, money, icon, link, tile, lookOf, amt, monYear, empty, skeleton, monthPills } from './ui.js';
import * as L from './ledger.js';
import { firstMonth, row, recent, catPick } from './slips.js';

function rowsOf(ym) {
  const m = L.month(ym), by = {}, own = L.D.slips.filter(s => s.ym === ym);
  const at = (n, c) => by[n] ||= { name: n, category: L.vendorCat(n) || c || '', alias: L.D.vendors.find(v => v.name === n)?.alias || '', known: L.D.vendors.some(v => v.name === n), count: 0, sum: 0, bill: m?.bills[n] ?? null };
  L.D.vendors.forEach(v => at(v.name));
  (m?.regular || []).filter(n => !own.some(s => s.vendor === n && L.income(s))).forEach(n => at(n)); // 額外收入不是廠商
  own.filter(s => !L.income(s)).forEach(s => { const v = at(s.vendor, s.category); v.count++; v.sum += s.amount; });
  return Object.values(by).map(v => ({ ...v, diff: v.bill === null ? null : v.bill - v.sum })).sort((a, b) => b.sum - a.sum || a.name.localeCompare(b.name, 'zh-Hant'));
}
const state = v => v.diff === null ? '' : Math.abs(v.diff) < 1 ? `<span class="badge good">${icon('check')}對帳單對上了</span>` : `<span class="badge bad">${icon('alert')}跟對帳單差 ${money(Math.abs(v.diff))}</span>`;

function view(d, st, busy) {
  if (!d) return { body: busy ? skeleton() : empty('還沒有資料。') };
  const list = [...new Set([...d.months.map(m => m.ym), L.nowYm()])], ym = list.includes(st.month) ? st.month : firstMonth(), q = (st.q || '').toLowerCase();
  const all = rowsOf(ym), rows = all.filter(v => `${v.name} ${v.alias} ${v.category}`.toLowerCase().includes(q)), on = rows.filter(v => v.count), off = rows.filter(v => !v.count), max = Math.max(1, ...all.map(v => v.sum));
  const one = v => `<li><button class="shop card" data-ask="vendor" data-id="${esc(`${ym}|${v.name}`)}" data-key="v${esc(v.name)}">${tile(v.category)}<span class="r-t"><b>${esc(v.name)}</b><small>${esc(v.category || '還沒分類')}${v.count ? `，${v.count} 張` : ''}</small></span>${v.count ? `<strong>${money(v.sum)}</strong><i class="k${lookOf(v.category).n}" style="--w:${Math.max(.02, v.sum / max).toFixed(3)}"></i>` : ''}${state(v)}</button></li>`;
  return { tool: monthPills(list, ym), bar: `<div class="find"><label>${icon('search')}<span class="vh">搜尋</span><input type="search" data-q placeholder="找廠商" autocomplete="off" enterkeyhint="search"></label>${L.canVendor() ? link({ ask: 'vendorAdd', label: '加一家', icon: 'plus' }, 'chip') : ''}</div>`,
    body: !rows.length ? empty('找不到這家廠商。') : `${on.length ? `<h3 class="day"><span>${monYear(ym)}有進貨的 ${on.length} 家</span><span>${money(on.reduce((t, v) => t + v.sum, 0))}</span></h3><ul class="shops">${on.map(one).join('')}</ul>` : ''}${off.length ? `<h3 class="day"><span>這個月還沒進貨</span></h3><ul class="shops few">${off.map(one).join('')}</ul>` : ''}` };
}
const cats = () => L.D.cats.filter(c => c.group !== '收入').map(c => c.name);
const alias = v => `<div class="f"><label for="f-a">單據上印的名字</label><input id="f-a" name="alias" autocomplete="off" value="${esc(v)}"><p class="note">拍單據時，看到這個名字就知道是這家。沒有就空著。</p></div>`;
const forms = {
  vendor(id) {
    const ym = id.slice(0, 7), name = id.slice(8), v = rowsOf(ym).find(x => x.name === name), lock = ym < L.OPEN, can = v.known && L.canVendor(), own = L.D.slips.filter(s => s.ym === ym && s.vendor === name);
    return { title: esc(name), ok: lock && !can ? '' : '存起來',
      body: `<div class="sum-up">${tile(v.category, 'lg')}<div><small>${monYear(ym)}總共</small><b>${money(v.sum)}</b></div>${state(v)}</div>
        ${own.length ? `<ul class="list plain">${recent(own, 5).map(s => row(s, true)).join('')}</ul>${own.length > 5 ? link({ go: 'slips', set: { month: ym, vendor: name, cat: '', q: '' }, label: `看全部 ${own.length} 張` }, 'btn soft wide') : ''}` : ''}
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
export default { id: 'vendors', name: '廠商', icon: 'store', src: 'books', view, forms };
