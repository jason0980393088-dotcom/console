// 總覽：最上面是三件最常做的事，下面一張一張卡片：花了多少、要處理的、賺賠、誰在班、最近記的
import { esc, money, mon, monYear, week, icon, link, tile, lookOf, face, card, empty, skeleton, splitBar } from './ui.js';
import * as L from './ledger.js';
import { firstMonth, row, recent, byCat } from './slips.js';
import { profitBars, pickMonth, word } from './money.js';
import { todos as punchTodos } from './punch.js';

const NEED = { [L.SALES]: '營收', [L.PAY]: '薪資', [L.INS]: '勞健保' };
function todos(d, punch) {
  const out = [];
  if (d.left) out.push({ tile: `<span class="tile hot">${icon('camera')}</span>`, text: `${d.left} 張單據還沒記完`, sub: d.sure ? '都看過了，按一下寫進試算表' : '拍好了，等你看一下', at: d.sure ? '#write' : '#review' });
  for (const [n, t] of Object.entries(NEED)) { const ms = L.missing().filter(x => x.n === n); if (ms.length) out.push({ tile: tile(n === L.SALES ? '收入' : n), text: `填 ${ms.map(x => mon(x.ym)).join('、')} 月${t}`, sub: n === L.INS ? '填了賺賠才會準' : '填了才知道賺多少', go: 'pay' }); }
  const p = punch ? punchTodos(punch) : [];
  if (p.length) out.push({ tile: `<span class="tile k11">${icon('clock')}</span>`, text: `打卡有 ${p.length} 件要看`, sub: p.map(x => x.text).slice(0, 2).join('、'), go: 'punch' });
  return out;
}
const hello = () => { const h = new Date().getHours(); return h < 5 ? '辛苦了' : h < 11 ? '早安' : h < 17 ? '午安' : '晚安'; };

function view(d, st, busy, all) {
  const n = new Date(), title = `${hello()}，三旬`, sub = `${n.getMonth() + 1} 月 ${n.getDate()} 日 星期${week(n)}`;
  if (!L.linked()) return { title, sub, hero: true, body: `<section class="card join"><span class="tile lg">${icon('link')}</span><h2>先連上你的試算表</h2><p>這台裝置連一次就好。之後在這裡改什麼，試算表就會跟著改。</p>${link({ at: '#settings', label: '去連線' }, 'btn')}</section>` };
  if (!d) return { title, sub, hero: true, body: busy ? skeleton() : empty('還沒有資料。') };
  const ym = firstMonth(), own = d.slips.filter(s => s.ym === ym), total = L.spent(own), last = L.spent(d.slips.filter(s => s.ym === (d.months[d.months.findIndex(m => m.ym === ym) - 1]?.ym))), more = total - last;
  const cats = byCat(own), order = [...cats].sort((a, b) => lookOf(a.name).n - lookOf(b.name).n), top = cats.slice(0, 5), rest = cats.slice(5), need = todos(d, all.punch), miss = L.missing().length;
  const rs = d.months.filter(m => m.ym <= L.nowYm()).map(L.result).slice(-6), r = pickMonth(rs, st), on = all.punch?.today?.people || [];
  return { title, hero: true, sub: `<span>${sub}</span><b>${need.length ? `有 ${need.length} 件事等你` : '都處理好了'}</b>`, body: `<div class="big-acts">
      ${link({ go: 'shoot', label: '' }, 'big-act hot', `<span class="ic">${icon('camera')}</span><b>拍單據</b><small>拍照就好，會自己讀</small>`)}
      ${link({ ask: 'slip', label: '' }, 'big-act', `<span class="ic">${icon('pen')}</span><b>記一筆</b><small>沒有單據的，自己打</small>`)}
      ${link({ go: 'pay', label: '' }, 'big-act', `<span class="ic">${icon('wallet')}</span><b>填營收薪資</b><small>${miss ? `還有 ${miss} 格沒填` : '都填好了'}</small>`)}</div>
    <div class="bento">
    ${card('s7 spend', `${monYear(ym)}花了`, `<p class="huge">${money(total)}</p>${last ? `<p class="versus">${more > 0 ? '比上個月多' : '比上個月少'} <b>${money(Math.abs(more))}</b></p>` : ''}${splitBar(order)}
      <ul class="legend">${top.map(c => `<li>${link({ go: 'slips', set: { month: ym, cat: c.name, vendor: '', q: '' }, label: '', say: `${c.name} ${money(c.v)}，看單據` }, 'leg', `${tile(c.name, 'sm')}<span>${esc(c.name)}</span><b>${money(c.v)}</b>`)}</li>`).join('')}${rest.length ? `<li>${link({ go: 'slips', set: { month: ym, cat: '', vendor: '', q: '' }, label: '', say: '看其他類' }, 'leg', `<span class="tile sm">${icon('more')}</span><span>其他 ${rest.length} 類</span><b>${money(rest.reduce((t, c) => t + c.v, 0))}</b>`)}</li>` : ''}</ul>`)}
    ${card('s5 to-do', need.length ? `要處理的 ${need.length} 件` : '要處理的', need.length ? `<ul class="list plain">${need.map(t => `<li>${link({ ...t, label: '' }, 'row', `${t.tile}<span class="r-t"><b>${esc(t.text)}</b><small>${esc(t.sub)}</small></span><span class="r-g">${icon('next')}</span>`)}</li>`).join('')}</ul>` : `<div class="all-good"><span>${icon('check')}</span><p>都處理好了</p></div>`)}
    ${card('s5', r?.sure ? `${mon(r.ym)} 月${word(r)}了 <em class="${r.profit < 0 ? 'bad' : 'good'}">${money(Math.abs(r.profit))}</em>` : `${mon(r.ym)} 月還算不出來`, profitBars(rs, r.ym), link({ go: 'pl', set: { pick: r.ym }, label: '看明細' }))}
    ${card('s7', '最近記的', own.length ? `<ul class="list plain">${recent(own, 5).map(s => row(s, true)).join('')}</ul>` : empty('這個月還沒有單據。'), link({ go: 'slips', set: { month: ym, cat: '', vendor: '', q: '' }, label: '看全部' }))}
    ${on.length ? card('s12', `現在有 ${on.filter(p => p.state === '在班').length} 個人在班`, `<ul class="crew">${on.map(p => `<li class="${{ 在班: 'on', 未到: 'late' }[p.state] || ''}">${face(p.name)}<b>${esc(p.name)}</b><small>${esc(p.state)}</small></li>`).join('')}</ul>`, link({ go: 'punch', label: '看打卡' })) : ''}</div>` };
}
export default { id: 'home', name: '總覽', icon: 'home', src: 'books', view, count: (d, all) => todos(d, all.punch).length };
