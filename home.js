// 全部：一整面。最上面一排大數字，下面是單據、要處理的、每個月、廠商、固定費用、員工，格子點了就改
import { esc, money, mon, monYear, icon, link, face, cell, region, zoom, small, empty, skeleton, stepper } from './ui.js';
import * as L from './ledger.js';
import { theMonth, months, locked, pick, table as slipTable, finder } from './slips.js';
import { table as vendorTable } from './vendors.js';
import { matrix, spark, spending, fixedTable, addFixed, fromPunch, until, word, nice } from './money.js';
import { todos as punchTodos, staff, onDuty, todoLines, theSum } from './punch.js';

export function todos(d, punch) {
  const out = [];
  if (d.left) out.push({ icon: 'camera', k: 6, text: `${d.left} 張單據還沒記完`, sub: d.sure ? '都看過了，按一下寫進試算表' : '拍好了，等你看一下', at: d.sure ? '#write' : '#review' });
  for (const x of L.missing().sort((a, b) => a.ym < b.ym ? 1 : -1)) out.push({ icon: x.n === L.SALES ? 'coin' : x.n === L.PAY ? 'people' : 'shield', k: x.n === L.SALES ? 13 : x.n === L.PAY ? 11 : 12, text: `填 ${mon(x.ym)} 月${nice(x.n)}`, sub: x.n === L.INS ? '填了賺賠才會準' : '填了才知道賺多少', ask: 'monthly', id: `${x.ym}|${x.n}` });
  return [...out, ...(punch ? punchTodos(punch) : [])];
}
function view(d, st, busy, all) {
  if (!L.linked()) return { title: '控制台', body: `<div class="sheet"><section class="join"><span class="tile">${icon('link')}</span><h2>先連上你的試算表</h2><p>這台裝置連一次就好。之後在這裡改什麼，試算表就會跟著改。</p>${link({ at: '#settings', label: '去連線' }, 'btn')}</section></div>` };
  if (!d) return { title: '控制台', body: busy ? skeleton() : empty('還沒有資料。') };
  const ym = theMonth(st), m = L.month(ym) || { ym, items: [] }, r = L.result(m), i = d.months.findIndex(x => x.ym === ym), prev = i > 0 ? L.result(d.months[i - 1]) : null, ms = until(ym, 6), lock = ym < L.OPEN, own = L.D.slips.filter(s => s.ym === ym);
  const { list } = pick(ym, { ...st, cat: '', vendor: '' }), need = todos(d, all.punch), on = onDuty(all.punch), n = small() ? 6 : st.max || 60;
  const vs = (now, was) => !now || !was ? '' : `<small>${now === was ? '跟上個月一樣' : `比上個月${now > was ? '多' : '少'} ${money(Math.abs(now - was))}`}</small>`;
  const kpi = (ic, k, t, v, sub, sp = '') => `<div class="kpi"><p>${`<span class="tile xs k${k}">${icon(ic)}</span>`}${t}</p>${v}${sub || '<small></small>'}${sp}</div>`;
  const fig = (v, id = '') => `<strong class="fig" data-fig="${id}">${v}</strong>`;
  const hand = (n, v) => lock ? fig(v ? money(v) : '沒有') : cell('pl', `${ym}|${n}`, 'k', v ? `<strong class="fig" data-fig="${esc(n)}">${money(v)}</strong>` : '<strong class="fig blank">點這裡填</strong>', `${monYear(ym)}${nice(n)} ${v ? money(v) : '空白'}`, 'k-c', 'div');
  const pct = v => r.sales && v ? `<small>占營收 ${Math.round(v / r.sales * 100)}%</small>` : '';
  const cost = spending(ym), lacks = [!r.sales && '營收', !r.pay && '薪資'].filter(Boolean).join('和');
  return { title: monYear(ym), tool: stepper(months(), ym) + locked(ym), acts: link({ go: 'shoot', label: '拍單據', icon: 'camera' }, 'btn') + link({ ask: 'slip', set: { month: ym }, label: '記一筆', icon: 'pen' }, 'btn soft'),
    body: `<div class="sheet board"><div class="kpis w12">
      ${kpi('coin', 13, '營收', hand(L.SALES, r.sales), prev && vs(r.sales, prev.sales), spark(ms, ym, x => x.sales))}
      ${kpi('bowl', 4, '食材', fig(money(r.food), 'food'), pct(r.food) || prev && vs(r.food, prev.food), spark(ms, ym, x => x.food))}
      ${kpi('people', 11, '薪資', hand(L.PAY, r.pay), pct(r.pay) || (all.punch && theSum(all.punch, ym) ? `<small>打卡算到 ${money(theSum(all.punch, ym))}</small>` : ''), spark(ms, ym, x => x.pay))}
      ${kpi('repeat', 9, '其他費用', fig(money(r.ins + r.rest), 'rest'), pct(r.ins + r.rest), spark(ms, ym, x => x.ins + x.rest))}
      <div class="kpi end ${r.sure ? r.profit < 0 ? 'loss' : 'win' : ''}"><p><span class="tile xs">${icon('chart')}</span>${r.sure ? word(r) + '了' : '賺賠'}</p>${r.sure ? fig(money(Math.abs(r.profit)), 'profit') : '<strong class="fig blank">還不能算</strong>'}<small>${r.sure ? ym >= L.OPEN && !(r.ins > 0) ? '還沒扣勞健保' : r.sales ? `每 100 元${word(r)} ${Math.abs(Math.round(r.profit / r.sales * 100))} 元` : '' : `先填${lacks}`}</small>${spark(ms, ym, x => x.sure ? x.profit : 0)}</div></div>
      ${region({ cls: 'w8 tall', ic: 'receipt', key: 'b-slips', title: `單據 ${own.length} 張`, right: `${finder('找單據')}<b class="only-big">${money(L.spent(own))}</b>${zoom('slips', '單據')}`, body: slipTable(ym, list.slice(0, n), st, false) + (list.length > n ? `<p class="center">${small() ? link({ go: 'slips', set: { cat: '', vendor: '' }, label: `看全部 ${list.length} 張` }, 'btn soft') : `<button class="btn soft" data-more>還有 ${list.length - n} 張</button>`}</p>` : '') })}
      <div class="col w4 tall">${region({ ic: 'alert', key: 'b-todo', title: need.length ? `要處理的 ${need.length} 件` : '要處理的', body: need.length ? todoLines(need) : `<div class="all-good">${icon('check')}<p>都處理好了</p></div>` })}
        ${all.punch?.today ? region({ cls: 'fit', ic: 'clock', key: 'b-on', title: `現在 ${on.length} 個人在班`, right: zoom('punch', '打卡'), body: `<ul class="crew">${all.punch.today.people.map(p => `<li class="${{ 在班: 'on', 未到: 'late' }[p.state] || ''}">${face(p.name)}<b>${esc(p.name)}</b><small>${esc(p.state)}</small></li>`).join('')}</ul>` }) : ''}</div>
      ${region({ cls: 'w12', ic: 'coin', key: 'b-spend', title: '錢花在哪裡', right: cost.sum ? `<b>共 ${money(cost.sum)}</b>` : '', body: cost.body })}
      ${region({ cls: 'w12', ic: 'chart', key: 'b-pl', title: '每個月', right: (lock ? '' : fromPunch(ym)) + zoom('pl', '每個月'), body: matrix(until(ym, 6), ym) })}
      ${region({ cls: 'w8 mid', ic: 'store', key: 'b-vendors', title: '廠商', right: zoom('vendors', '廠商'), body: vendorTable(ym, st, false) })}
      ${region({ cls: 'w4 mid', ic: 'repeat', key: 'b-fixed', title: '固定費用', right: addFixed + zoom('pl', '固定費用'), body: fixedTable() })}
      ${all.punch?.months.length || all.punch?.today ? region({ cls: 'w12', ic: 'people', key: 'b-staff', title: '員工', right: zoom('punch', '員工'), body: staff(all.punch, ym) }) : ''}</div>` };
}
export default { id: 'home', name: '全部', icon: 'grid', src: 'books', view, count: (d, all) => todos(d, all.punch).length };
