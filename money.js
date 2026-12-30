// 賺賠、營收薪資、固定費用。三頁改的是同一份數字，放在一起
import { esc, money, wan, mon, icon, link, tile, opts, amt, ymAdd, monYear, card, empty, skeleton } from './ui.js';
import * as L from './ledger.js';
import { bigAmt } from './slips.js';

const { SALES, PAY, INS, EXTRA, OPEN } = L;
const pct = (a, b) => b > 0 && a ? `${Math.round(a / b * 100)}%` : '';
const NICE = { [SALES]: '營收', [PAY]: '薪資', [INS]: '勞健保' }, nice = n => NICE[n] || n;
const done = () => L.D.months.filter(m => m.ym <= L.nowYm()).map(L.result);
export const word = r => r.profit < 0 ? '賠' : '賺';
/** 還差哪幾個才算得出賺賠 */
const lacks = r => [[SALES, r.sales], [PAY, r.pay]].filter(x => !x[1]).map(x => x[0]);

/** 每個月賺多少的長條，往上是賺、往下是賠，按了就看那個月 */
export function profitBars(rs, cur) {
  const v = rs.filter(r => r.sure).map(r => r.profit), hi = Math.max(1, ...v), lo = Math.min(0, ...v), y = n => (hi - n) / (hi - lo) * 100;
  return `<div class="profit" role="group" aria-label="每個月賺賠，按了看那個月" style="--zero:${y(0).toFixed(1)}%">${rs.map((r, i) => { const say = r.sure ? `${word(r)} ${money(Math.abs(r.profit))}` : '還算不出來'; return `<button data-pick="${r.ym}" data-key="p${r.ym}" aria-pressed="${r.ym === cur}" aria-label="${monYear(r.ym)}${say}"><span class="plot" style="--i:${i}">${r.sure ? `<i class="${r.profit < 0 ? 'loss' : 'win'}" style="top:${y(Math.max(0, r.profit)).toFixed(1)}%;height:${(Math.abs(r.profit) / (hi - lo) * 100).toFixed(1)}%"><b>${wan(Math.abs(r.profit))}</b></i>` : '<i class="wait"><b>沒填完</b></i>'}</span><span>${mon(r.ym)} 月</span></button>`; }).join('')}</div>`;
}
export const pickMonth = (rs, st) => rs.find(r => r.ym === st.pick) || rs.filter(r => r.sure).at(-1) || rs.at(-1);

// ───────── 賺賠 ─────────
function plView(d, st, busy) {
  if (!d) return { body: busy ? skeleton() : empty('還沒有資料。') };
  const rs = done().slice(-8), r = pickMonth(rs, st), m = L.month(r.ym), lock = r.ym < OPEN, need = lacks(r);
  const line = x => {
    const slips = d.slips.filter(s => s.ym === r.ym && s.category === x.n), say = `${nice(x.n)} ${x.v ? money(x.v) : '還沒填'}`;
    const go = lock ? null : L.isMonthly(x.n) ? { ask: 'monthly', id: `${r.ym}|${x.n}` } : d.fixed.some(f => f.name === x.n) ? { ask: 'fixed', id: x.n, set: { from: r.ym } } : slips.length ? { go: 'slips', set: { month: r.ym, cat: x.n, vendor: '', q: '' } } : x.v ? (d.can.includes('hand') ? { ask: 'monthly', id: `${r.ym}|${x.n}` } : null) : null;
    const how = L.isMonthly(x.n) ? '一個月一個數字' : d.fixed.some(f => f.name === x.n) ? (slips.length ? `固定的，加 ${slips.length} 張單據` : '每個月固定') : slips.length ? `${slips.length} 張單據` : '';
    const inner = `${tile(x.n)}<span class="r-t"><b>${esc(nice(x.n))}</b><small>${how}</small></span><span class="r-n">${x.v ? money(x.v) : '<em>還沒填</em>'}<small>${pct(x.v, r.sales)}</small></span><span class="r-g">${icon(lock ? 'lock' : go ? 'next' : 'more')}</span>`;
    return `<li>${go ? link({ ...go, label: '', say, key: 'l' + x.n }, 'row', inner) : `<div class="row">${inner}</div>`}</li>`;
  };
  const of = g => m.items.filter(x => x.g === g && (x.v || L.isMonthly(x.n) && !lock)).sort((a, b) => (L.isMonthly(b.n) - L.isMonthly(a.n)) || b.v - a.v).map(line).join('');
  const eq = (t, v, cls = '') => `<li class="${cls}"><span>${t}</span><b>${v}</b></li>`;
  return { body: `<div class="bento">
    ${card('s7', '每個月賺多少', profitBars(rs, r.ym))}
    <section class="card s5 result ${r.sure ? r.profit < 0 ? 'loss' : 'win' : ''}">${r.sure ? `<p>${monYear(r.ym)}${word(r)}了</p><strong>${money(Math.abs(r.profit))}</strong><ul>${eq('收進來', money(r.sales + r.extra))}${eq('買食材', '-' + money(r.food))}${eq('薪資、勞健保', '-' + money(r.pay + r.ins))}${eq('其他費用', '-' + money(r.rest))}</ul>`
      : `<p>${monYear(r.ym)}</p><strong class="txt">還算不出來</strong><p>把${need.map(nice).join('和')}填上去，就知道賺多少。</p><div class="acts">${need.map(n => link({ ask: 'monthly', id: `${r.ym}|${n}`, label: '填' + nice(n) }, 'btn')).join('')}</div>`}</section>
    ${lock ? `<p class="lock s12">${icon('lock')}${L.LOCKED}</p>` : ''}
    ${card('s6', '收進來', `<ul class="list plain">${of('收入')}</ul>`)}${card('s6', '買食材', `<ul class="list plain">${of('食材') || '<li class="none">這個月還沒有</li>'}</ul>`, `<b>${money(r.food)}</b>`)}
    ${card('s12', '薪資和其他費用', `<ul class="list plain cols">${of('費用')}</ul>`, `<b>${money(r.fee)}</b>`)}</div>` };
}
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
};
export const pl = { id: 'pl', name: '賺賠', icon: 'chart', src: 'books', view: plView, forms };

// ───────── 營收薪資：看得到框框，直接打 ─────────
function payView(d, st, busy) {
  if (!d) return { body: busy ? skeleton() : empty('還沒有資料。') };
  const rs = done().reverse(), now = L.nowYm();
  const box = (r, n, v) => `<label class="box ${v ? 'ok' : r.ym < now ? 'need' : ''}"><span>${tile(n, 'sm')}${nice(n)}${v ? icon('check') : ''}</span><span class="cash"><i>$</i><input data-box="${r.ym}|${n}" data-key="b${r.ym}${n}" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="${r.ym < now ? '還沒填' : '月底再填'}" value="${v ? Number(v).toLocaleString('en-US') : ''}"></span></label>`;
  const one = r => {
    const left = [r.sales, r.pay, r.ins].filter(v => !v).length;
    return `<section class="card month"><header><h2>${monYear(r.ym)}</h2>${r.ym === now ? '<span class="badge">這個月還沒過完</span>' : left ? `<span class="badge warm">還差 ${left} 格</span>` : `<span class="badge good">${icon('check')}填好了</span>`}${r.sure ? `<b class="${r.profit < 0 ? 'bad' : 'good'}">${word(r)} ${money(Math.abs(r.profit))}</b>` : ''}</header>
      <div class="boxes">${box(r, SALES, L.handOf(r.ym, SALES))}${box(r, PAY, L.handOf(r.ym, PAY))}${box(r, INS, L.handOf(r.ym, INS))}</div>${!r.pay && r.ym < now ? `<div class="chips">${link({ ask: 'pay', set: { month: r.ym }, label: '薪資從打卡帶進來', icon: 'people' }, 'chip')}${r.sales ? '' : link({ at: '#home', label: '營收用報表上傳', icon: 'upload' }, 'chip')}</div>` : ''}</section>`;
  };
  const old = rs.filter(r => r.ym < OPEN);
  return { body: `<div class="stack">${rs.filter(r => r.ym >= OPEN).map(one).join('')}${old.length ? `<details class="card old"><summary>${icon('lock')}9 月以前，會計師的數字</summary><ul class="who">${old.map(r => `<li><span>${monYear(r.ym)}</span><small>營收 ${wan(r.sales)}，薪資 ${wan(r.pay)}</small><b class="${r.profit < 0 ? 'bad' : ''}">${word(r)} ${money(Math.abs(r.profit))}</b></li>`).join('')}</ul></details>` : ''}</div>` };
}
/** 框框打完要怎麼存。回傳錯誤訊息，空的就是好了 */
const boxOf = (id, text) => { const [ym, n] = id.split('|'), a = amt(text); return a === null || a < 0 ? '金額只能打數字' : L.setMonthly(ym, n, a); };
export const pay = { id: 'pay', name: '營收薪資', icon: 'wallet', src: 'books', view: payView, box: boxOf, count: () => L.missing().length };

// ───────── 固定費用 ─────────
function fixedView(d, st, busy) {
  if (!d) return { body: busy ? skeleton() : empty('還沒有資料。') };
  const now = L.nowYm(), list = d.fixed.map(x => ({ ...x, amount: L.fixedAt(x, now), next: x.list.filter(y => y.from > now) }));
  return { body: `<p class="lead">每個月固定要付 <b>${money(list.reduce((t, x) => t + x.amount, 0))}</b>，會自動算進賺賠，不用拍單據。</p>
    <ul class="shops">${list.map(x => `<li><button class="shop card" data-ask="fixed" data-id="${esc(x.name)}" data-key="f${esc(x.name)}">${tile(x.name)}<span class="r-t"><b>${esc(x.name)}</b><small>${x.next.map(y => `${monYear(y.from)}起${y.amount ? '改 ' + money(y.amount) : '不用付'}`).join('，') || (x.amount ? '每個月' : '停掉了')}</small></span><strong>${x.amount ? money(x.amount) : '不用付'}</strong></button></li>`).join('')}<li>${link({ ask: 'fixedAdd', label: '', say: '加一項固定費用' }, 'shop card new', `<span class="tile">${icon('plus')}</span><span class="r-t"><b>加一項</b><small>像保全、清潔費</small></span>`)}</li></ul>` };
}
const froms = () => { const o = []; for (let m = OPEN; m <= ymAdd(L.nowYm(), 12); m = ymAdd(m, 1)) o.push([m, monYear(m) + (m === L.nowYm() ? '（這個月）' : '')]); return o; };
const fixedForms = {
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
export const fixed = { id: 'fixed', name: '固定費用', icon: 'repeat', src: 'books', view: fixedView, forms: fixedForms };
