// 每個月：營收、薪資、食材、費用、賺賠排在同一張表，一個月一欄。下面是每個月固定要付的
import { addBtn, esc, money, wan, mon, icon, link, tile, lookOf, cell, region, opts, amt, ymAdd, monYear, empty, skeleton, stepper } from './ui.js';
import * as L from './ledger.js';
import { bigAmt, theMonth, months } from './slips.js';

const { SALES, PAY, INS, EXTRA, OPEN } = L;
const NICE = { [SALES]: '營收', [PAY]: '薪資', [INS]: '勞健保' };
export const nice = n => NICE[n] || n;
export const word = r => r.profit < 0 ? '賠' : '賺';
export const until = (ym, n) => L.D.months.filter(m => m.ym <= L.nowYm() && (m.ym <= ym || n > 6)).slice(-n);

/** 一格數字。能改的點了就改；單據加出來的點了去看單據 */
function num(m, n) {
  const x = m.items.find(i => i.n === n), v = x?.v || 0, lock = m.ym < OPEN, say = `${monYear(m.ym)}${nice(n)} ${v ? money(v) : '空白'}`, late = !v && !lock && m.ym < L.nowYm() && L.isMonthly(n);
  const html = v ? money(v) : late ? '<em class="need">填</em>' : '<em>－</em>';
  if (lock) return `<td class="n">${v ? money(v) : ''}</td>`;
  if (L.isMonthly(n)) return cell('pl', `${m.ym}|${n}`, 'm', html, say, 'n');
  if (L.D.fixed.some(f => f.name === n)) return `<td class="n">${link({ ask: 'fixed', id: n, set: { from: m.ym }, label: '', say }, 'cell', html)}</td>`;
  return `<td class="n">${v ? link({ go: 'slips', set: { month: m.ym, cat: n, vendor: '', q: '' }, label: '', say: say + '，看單據' }, 'cell', html) : ''}</td>`;
}
const total = (t, ms, f, cls = '') => `<tr class="sum ${cls}"><th scope="row">${t}</th>${ms.map(m => { const r = L.result(m); return `<td class="n">${f(r)}</td>`; }).join('')}</tr>`;
const profit = r => r.sure ? `${r.ym >= OPEN && !(r.ins > 0) ? '<small>還沒扣勞健保</small>' : ''}<b class="${r.profit < 0 ? 'bad' : 'good'}">${r.profit < 0 ? '-' : ''}${money(Math.abs(r.profit))}</b>` : '<em>還不能算</em>';
/** 一個月一欄。full 是每一項都列，不然只列合計 */
export function matrix(ms, ym, full) {
  const names = g => [...new Set(ms.flatMap(m => m.items.filter(x => x.g === g && (x.v || L.isMonthly(x.n))).map(x => x.n)))].sort((a, b) => L.isMonthly(b) - L.isMonthly(a));
  const row = n => `<tr><th scope="row">${tile(n === SALES ? '收入' : n, 'xs')}${esc(nice(n))}</th>${ms.map(m => num(m, n)).join('')}</tr>`;
  return `<div class="wide-x"><table class="t matrix" style="--n:${ms.length}"><colgroup><col class="first">${ms.map(m => `<col class="${m.ym === ym ? 'on' : ''}">`).join('')}</colgroup><thead><tr><th scope="col"><span class="vh">項目</span></th>${ms.map(m => `<th scope="col" class="n ${m.ym === ym ? 'on' : ''}">${m.ym < OPEN ? icon('lock') : ''}${monYear(m.ym)}</th>`).join('')}</tr></thead><tbody>
    ${full ? names('收入').map(row).join('') + names('食材').map(row).join('') + total('食材合計', ms, r => money(r.food)) + names('費用').map(row).join('') + total('費用合計', ms, r => money(r.fee))
      : row(SALES) + total('食材', ms, r => r.food ? money(r.food) : '', 'thin') + row(PAY) + row(INS) + total('其他費用', ms, r => r.rest ? money(r.rest) : '', 'thin')}
    ${total('賺賠', ms, profit, 'end')}</tbody></table></div>`;
}
/** 小長條：最近幾個月，這個月是亮的。滑過去看得到數字 */
export function spark(ms, ym, f) {
  const v = ms.map(m => f(L.result(m))), hi = Math.max(1, ...v.map(x => Math.abs(x || 0)));
  return `<span class="spark" aria-hidden="true">${ms.map((m, i) => `<i class="${m.ym === ym ? 'on' : ''} ${v[i] < 0 ? 'neg' : ''}" style="--h:${(Math.abs(v[i] || 0) / hi).toFixed(3)};--i:${i}" title="${mon(m.ym)} 月 ${v[i] ? money(v[i]) : '還沒有'}"></i>`).join('')}</span>`;
}
/** 錢花在哪裡：每一類占這個月花費的幾成，多的排前面。有單據的點了去看單據 */
export function spending(ym) {
  const cost = y => (L.month(y)?.items || []).filter(x => (x.g === '食材' || x.g === '費用') && x.v > 0), list = cost(ym).sort((a, b) => b.v - a.v), sum = list.reduce((t, x) => t + x.v, 0);
  if (!sum) return { sum, body: empty('這個月還沒有花費。') };
  const past = ymAdd(ym, -1), was = cost(past), live = ym === L.nowYm(), lacks = ym < OPEN ? [] : [PAY, INS].filter(n => !list.some(x => x.n === n)).map(nice);
  const vs = x => {
    const p = was.find(y => y.n === x.n)?.v; if (!p || (x.g === '食材' && past < OPEN && ym >= OPEN)) return ''; // 會計師的月份食材沒有細分，不能比
    return live ? `上個月整月 ${money(p)}` : p === x.v ? '跟上個月一樣' : `比上個月${x.v > p ? '多' : '少'} ${money(Math.abs(x.v - p))}`;
  };
  const row = (x, i) => {
    const p = x.v / sum * 100, part = p < 1 ? '不到 1%' : `${Math.round(p)}%`, html = `${tile(x.n, 'sm')}<span class="s-n"><b>${esc(nice(x.n))}</b><small>${vs(x)}</small></span><span class="s-b"><i style="--w:${(x.v / list[0].v).toFixed(3)};--i:${i}"></i></span><b class="s-p">${part}</b><span class="s-v">${money(x.v)}</span>`;
    return `<li class="k${lookOf(x.n).n}">${L.D.slips.some(s => s.ym === ym && s.category === x.n) ? link({ go: 'slips', set: { month: ym, cat: x.n, vendor: '', q: '' }, label: '', say: `${nice(x.n)} ${part}，${money(x.v)}，看單據` }, 'sp', html) : `<div class="sp">${html}</div>`}</li>`;
  };
  return { sum, body: `<ul class="spend" style="--r:${Math.ceil(list.length / 2)}">${list.map(row).join('')}</ul>${lacks.length ? `<p class="note pad">還沒填${lacks.join('、')}，填了比例會再變。</p>` : ''}` };
}
export function fixedTable() {
  const now = L.nowYm(), list = L.D.fixed.map(x => ({ ...x, amount: L.fixedAt(x, now), next: x.list.filter(y => y.from > now) }));
  return `<table class="t fixed"><thead><tr><th scope="col">項目</th><th scope="col" class="n">每個月</th><th class="tools"><span class="vh">打開</span></th></tr></thead><tbody>${list.map(x => `<tr><th scope="row">${tile(x.name, 'xs')}<span>${esc(x.name)}${x.next.map(y => `<small>${monYear(y.from)}起${y.amount ? ' ' + money(y.amount) : '不用付'}</small>`).join('')}</span></th>${cell('pl', x.name, 'fixed', x.amount ? money(x.amount) : '<em>停掉了</em>', `${x.name} 每個月 ${money(x.amount)}`, 'n')}<td class="tools"><button class="round" data-ask="fixed" data-id="${esc(x.name)}" aria-label="打開${esc(x.name)}">${icon('pen')}</button></td></tr>`).join('')}
    <tr class="sum"><th scope="row">合計</th><td class="n">${money(list.reduce((t, x) => t + x.amount, 0))}</td><td></td></tr></tbody></table>`;
}
export const addFixed = link({ ask: 'fixedAdd', label: '', say: '加一項固定費用' }, 'round', icon('plus'));
export const fromPunch = ym => link({ ask: 'pay', set: { month: ym }, label: '從打卡帶薪資', icon: 'people' }, 'chip');

function view(d, st, busy) {
  if (!d) return { body: busy ? skeleton() : empty('還沒有資料。') };
  const ym = theMonth(st), ms = until(ym, 12);
  return { title: '每個月', tool: stepper(months(), ym), acts: fromPunch(ym) + link({ at: '#home', label: '營收用報表上傳', icon: 'upload' }, 'chip') + addBtn,
    body: `<div class="sheet">${region({ cls: 'w12', ic: 'chart', key: 'pl-full', title: '收入、花費、賺賠', right: ms.some(m => m.ym < OPEN) ? `<span class="note">${icon('lock')}9 月以前是會計師的數字，不能改</span>` : '', body: matrix(ms, ym, true) })}
      ${region({ cls: 'w12', ic: 'repeat', key: 'fixed-full', title: '每個月固定要付的', right: addFixed, body: fixedTable() })}</div>` };
}
const edit = (id, f) => {
  if (f === 'fixed') { const x = L.D.fixed.find(y => y.name === id); return x && { type: 'num', value: String(L.fixedAt(x, L.nowYm())), save: v => { const a = amt(v); return a === null || a < 0 ? '金額只能打數字' : L.setFixed(id, { from: L.nowYm(), amount: a }); } }; }
  const [ym, n] = id.split('|'), was = L.handOf(ym, n);
  return { type: 'num', value: was ? String(was) : '', save: v => { const a = amt(v); return a === null || a < 0 ? '金額只能打數字' : L.setMonthly(ym, n, a); } };
};
const froms = () => { const o = []; for (let m = OPEN; m <= ymAdd(L.nowYm(), 12); m = ymAdd(m, 1)) o.push([m, monYear(m) + (m === L.nowYm() ? '（這個月）' : '')]); return o; };
const forms = {
  monthly(id) {
    const [ym, n] = id.split('|'), was = L.handOf(ym, n), all = L.item(ym, n)?.v || 0;
    return { title: `${monYear(ym)}${nice(n)}`, ok: '存起來', body: `${bigAmt(was || '')}${all !== was ? `<p class="note">另外有單據 ${money(all - was)}，會自動加上去。</p>` : ''}
      ${n === PAY ? link({ ask: 'pay', set: { month: ym }, label: '從打卡帶進來，不用自己打', icon: 'people' }, 'btn soft wide') : n === SALES ? link({ at: '#home', label: '用報表上傳，不用自己打', icon: 'upload' }, 'btn soft wide') : ''}`,
      save(f) { const a = amt(f.namedItem('amount').value); if (a === null || a < 0) return ['amount', '金額只能打數字']; const bad = L.setMonthly(ym, n, a); return bad ? ['amount', bad] : null; } };
  },
  pay(id, set) { // 先問打卡系統，看過再帶進來
    const past = []; for (let ym = ymAdd(L.nowYm(), -1); ym >= OPEN; ym = ymAdd(ym, -1)) past.push(ym);
    const first = past.includes(set?.month) ? set.month : L.missing().filter(x => x.n === PAY).at(-1)?.ym || past[0] || L.nowYm(); let got = null;
    const look = async (box, ym) => {
      got = null; box.dataset.ym = ym; box.innerHTML = '<p class="note">正在看打卡算好的薪資…</p>'; let j;
      try { j = await L.askPay(ym); } catch (e) { box.innerHTML = `<p class="form-bad">${esc(e.message)}</p>`; return; }
      if (box.dataset.ym !== ym || !box.isConnected) return;
      if (!j.connected || !j.people.length) { box.innerHTML = `<p class="note">${esc(j.error || (j.connected ? `打卡系統還沒算好 ${monYear(ym)}的薪資。` : '記帳的試算表還沒連到打卡系統。'))}</p>`; return; }
      got = { ym, total: j.total };
      box.innerHTML = `<p class="ask-what"><small>${j.people.length} 個人總共${j.approved ? '，老闆確認過了' : '，老闆還沒確認'}</small>${money(j.total)}</p><ul class="who">${j.people.map(p => `<li><span>${esc(p.name)}</span><small>${esc(p.type || '')}</small><b>${money(p.amount)}</b></li>`).join('')}</ul>`;
    };
    return { title: '從打卡帶薪資進來', ok: '帶進來', body: `<div class="picks text">${past.map(ym => `<label><input type="radio" name="ym" value="${ym}" ${ym === first ? 'checked' : ''}><span>${monYear(ym)}</span></label>`).join('')}</div><div id="pay-box" role="status"></div>`,
      open(f, form) { look(form.querySelector('#pay-box'), first); },
      input(e, f, form) { if (e.type === 'change' && e.target.name === 'ym') look(form.querySelector('#pay-box'), e.target.value); },
      save() { if (!got) return ['', '這個月還沒有可以帶的薪資']; const bad = L.takePay(got.ym, got.total); return bad ? ['', bad] : null; } };
  },

  fixed(id, set) {
    const x = L.D.fixed.find(f => f.name === id), now = L.fixedAt(x, L.nowYm()), next = x.list.filter(y => y.from > L.nowYm() && !L.month(y.from));
    const from = set?.from || L.nowYm(), slips = L.D.slips.filter(s => s.ym === from && s.category === id);
    return { title: esc(id), ok: '存起來', body: `${bigAmt(now || '', 'amount', '每個月多少')}<p class="note mid">每個月。不用付了就打 0。</p>
        ${next.map(y => `<p class="set-up"><span>已經排好：${monYear(y.from)}起${y.amount ? '改成 ' + money(y.amount) : '不用付'}</span><button type="button" class="chip" value="act" data-act="${y.from}">不改了</button></p>`).join('')}
        <div class="f"><label for="f-f">從哪個月開始</label><select id="f-f" name="from">${opts(froms(), from)}</select><p class="note">那個月以後都照新的算，以前的不動。</p></div>
        ${slips.length ? link({ go: 'slips', set: { month: from, cat: id, vendor: '', q: '' }, label: `${monYear(from)}另外有 ${slips.length} 張單據，${money(L.spent(slips))}` }, 'btn soft wide') : ''}`,
      act: when => L.setFixed(id, { drop: when }),
      save(f) {
        const a = amt(f.namedItem('amount').value), m = f.namedItem('from').value;
        if (a === null || a < 0) return ['amount', '金額只能打數字'];
        if (a === L.fixedAt(x, m) && !x.list.some(y => y.from > m)) return null;
        L.setFixed(id, { from: m, amount: a }); return null;
      },
      drop: !now && !next.length && { label: '拿掉這項', ask: 'fixedDrop', id } };
  },
  fixedAdd: () => ({ title: '加一項固定費用', ok: '加進去', body: `${bigAmt('', 'amount', '每個月多少')}<p class="note mid">每個月要付的錢</p><div class="f"><label for="f-w">是什麼費用</label><input id="f-w" name="name" maxlength="20" autocomplete="off" placeholder="例如 保全"></div><div class="f"><label for="f-f">從哪個月開始</label><select id="f-f" name="from">${opts(froms(), L.nowYm())}</select></div>`,
    save(f) {
      const name = f.namedItem('name').value.trim(), a = amt(f.namedItem('amount').value);
      if (!(a > 0)) return ['amount', '先打金額'];
      if (!name) return ['name', '還沒寫是什麼費用'];
      if (L.D.fixed.some(x => x.name === name)) return ['name', '已經有這一項了'];
      if (/合計$|率$|賺賠|^毛利|^營業|^食材/.test(name) || [PAY, INS, EXTRA].includes(name)) return ['name', '這個名稱試算表在用，換一個'];
      L.setFixed(name, { add: true, from: f.namedItem('from').value, amount: a }); return null;
    } }),
  fixedDrop: id => ({ title: '要拿掉這項嗎？', ok: '拿掉', danger: true, body: `<p class="ask-what">${esc(id)}</p><p class="note">以前月份的數字都會留著。</p>`, save: () => { L.setFixed(id, { remove: true }); return null; } }),
};
export default { id: 'pl', name: '每個月', icon: 'chart', src: 'books', view, forms, cell: edit, count: () => L.missing().length };
