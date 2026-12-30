// 記帳：資料從記帳 App 的後端拿（只讀），要拍單據、改單據就在控制台裡打開記帳 App
import { DEMO, jz, esc, money, wan, ymOf, mon, icon, link, lead, panel, todoPanel, empty, skeleton, stepper } from './ui.js';

const linked = () => DEMO || !!(jz('cfg')?.url && jz('cfg')?.token);

/** 問記帳的後端。打卡的薪資也從這裡拿（它會去讀打卡的「月結」） */
export async function sheet(body) {
  if (DEMO) return (await import('./demo.js')).answer(body);
  const c = jz('cfg');
  let j;
  try {
    const r = await fetch(c.url, { method: 'POST', body: JSON.stringify({ ...body, token: c.token }), signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error('試算表回應 ' + r.status);
    j = await r.json();
  } catch (e) {
    throw new Error(e.name === 'TimeoutError' ? '試算表太久沒回應' : e instanceof TypeError ? '連不到試算表，看一下網路' : e.message);
  }
  if (!j.ok) throw new Error(j.error || '試算表回報錯誤');
  return j;
}
export const canAsk = linked;

const SALES = '營業收入', PAY = '薪資', INS = '勞健保（公司負擔）';
// 跟記帳 App 的 missingMonths 同一套：從 2026.10 起，過完的月份該有而沒有的
const FIRST_NEW = '2026.10';
const MONTHLY = [[SALES, '營收', '營收報表還沒上傳', '去上傳', 'upload'], [PAY, '薪資', '從打卡帶進來就好', '去帶入', 'people'], [INS, '勞健保', '帳單金額還沒填', '去填', 'shield']];

async function load() {
  const [b, s] = await Promise.all([sheet({ action: 'books' }), sheet({ action: 'sync', since: 0 })]);
  const now = ymOf(new Date());
  const slips = [], months = b.months.map(m => {
    const v = Object.fromEntries(m.pl.filter(r => r[1]).map(r => [r[1], r[2] || 0]));
    for (const x of m.slips) {
      const n = String(x.date).match(/\d+/g) || [], [mm, dd] = n.length > 2 ? n.slice(-2) : n; // 2026/10/03 或 10/3
      slips.push({ ym: m.month, row: x.row, day: dd ? `${Number(mm)}/${Number(dd)}` : '', sort: `${n.length > 2 ? n[0] : m.month.slice(0, 4)}.${String(mm || 0).padStart(2, '0')}.${String(dd || 0).padStart(2, '0')}`,
        vendor: x.vendor, category: x.category, amount: x.amount });
    }
    const food = v['營業成本合計'] || 0, fee = v['營業費用合計'] || 0, profit = v['營業利益'] || 0;
    return { ym: m.month, sales: profit + food + fee, has: v[SALES] > 0, food, pay: v[PAY] || 0, ins: v[INS] || 0, rest: fee - (v[PAY] || 0) - (v[INS] || 0), profit, v: { [SALES]: v[SALES], [PAY]: v[PAY], [INS]: v[INS] } };
  }).sort((a, c) => a.ym < c.ym ? -1 : 1);
  slips.sort((a, c) => a.sort < c.sort ? 1 : a.sort > c.sort ? -1 : c.row - a.row);

  const todo = [], left = s.items.map(x => x.item.status).filter(x => ['ready', 'error', 'confirmed'].includes(x));
  if (left.length) {
    const sure = left.every(x => x === 'confirmed');
    todo.push({ icon: 'receipt', text: `${left.length} 張單據還沒記完`, sub: sure ? '都確認好了，等寫入' : '拍好了，等你確認', go: sure ? '去寫入' : '去確認', at: sure ? '#write' : '#review' });
  }
  const past = [];
  for (let [y, m] = FIRST_NEW.split('.').map(Number); ;) {
    const ym = `${y}.${String(m).padStart(2, '0')}`;
    if (ym >= now) break;
    past.push(ym);
    if (++m > 12) { m = 1; y++; }
  }
  for (const [key, name, sub, go, icon] of MONTHLY) {
    const miss = past.filter(ym => !(months.find(m => m.ym === ym)?.v[key] > 0));
    if (miss.length) todo.push({ icon, text: `${miss.map(mon).join('、\u2060')} 月${name}還沒補`, sub, go, at: '#home' });
  }
  return { months, slips, todo };
}

function view(d, st, busy) {
  if (!linked()) return { body: `<div class="grid">${lead({ span: 12, cap: '還沒連線', big: '記帳', sub: '這台裝置還沒連上記帳的試算表。連一次，控制台和記帳都能用。', more: `<div class="acts">${link({ at: '#settings', label: '去連線' }, 'btn')}</div>` })}</div>` };
  const acts = link({ at: '#books:pl', label: '看帳' }, 'btn ghost') + link({ at: '#home', label: '拍單據', icon: 'camera' }, 'btn');
  if (!d) return { acts, body: busy ? skeleton() : `<div class="grid">${lead({ span: 12, cap: '還沒有資料', big: '記帳' })}</div>` };

  // 大字：這個月單據總共。月初還沒有單據時，先看上一個有單據的月份
  const now = ymOf(new Date()), list = [...new Set([...d.slips.map(s => s.ym), now])].sort();
  const ym = list.includes(st.month) ? st.month : d.slips.some(s => s.ym === now) ? now : list.at(-2) || now;
  const of = m => d.slips.filter(s => s.ym === m), add = l => l.reduce((t, s) => t + s.amount, 0);
  const own = of(ym), total = add(own), before = list[list.indexOf(ym) - 1];
  const by = Object.entries(own.reduce((o, s) => { o[s.vendor] = (o[s.vendor] || 0) + s.amount; return o; }, {})).map(([name, sum]) => ({ name, sum })).sort((a, b) => b.sum - a.sum);

  return { tool: stepper(list, ym), acts, body: `<div class="grid">
    ${lead({ cap: `${ym === now ? '這個月' : mon(ym) + ' 月'}單據總共`, big: money(total), sub: own.length ? `${own.length} 張單據，${by.length} 家廠商${before ? `。${mon(before)} 月整個月是 ${money(add(of(before)))}` : ''}` : '這個月還沒有單據' })}
    ${todoPanel('還沒補的資料', d.todo, '資料都補齊了')}
    ${panel(7, '最近的單據', d.slips.length ? `<ul class="rows">${d.slips.slice(0, 7).map(slipHtml).join('')}</ul>` : empty('還沒有單據。拍第一張，這裡就會出現。'), link({ at: '#books:slips', label: '看全部' }))}
    ${panel(5, `${mon(ym)} 月花在哪`, by.length ? barsHtml(by, total) : empty('這個月還沒有單據。'), '', 'spend')}
    ${plHtml(d.months.filter(m => m.ym < now || m.has && m.pay).slice(-6).reverse(), st)}</div>` };
}

const slipHtml = s => `<li><button class="slip" data-slip="${esc(s.ym)}|${esc(s.row)}"><time>${esc(s.day)}</time><b>${esc(s.vendor)}</b><small>${esc(s.category)}</small><span class="num">${money(s.amount)}</span><span class="ed">${icon('edit')}<span class="vh">改這張</span></span></button></li>`;

function barsHtml(by, total) {
  const top = by.length > 7 ? by.slice(0, 6) : by, rest = by.slice(top.length), max = Math.max(by[0].sum, 1), pc = n => total > 0 ? `${Math.round(n / total * 100)}%` : '';
  const li = (name, sum, cls = '') => `<li class="${cls}"><span class="b-n">${esc(name)}</span><span class="num">${money(sum)}</span><span class="b-p">${pc(sum)}</span><i style="--w:${Math.max(.004, Math.min(1, sum / max)).toFixed(3)}"></i></li>`;
  return `<ol class="bars">${top.map(v => li(v.name, v.sum)).join('')}${rest.length ? li(`其他 ${rest.length} 家`, rest.reduce((t, v) => t + v.sum, 0), 'rest') : ''}</ol>`;
}

// 每個月賺賠：左邊一張圖看選到的那個月錢去哪了，右邊是每個月的數字，按月份就換圖
function plHtml(ms, st) {
  if (!ms.length) return panel(12, '每個月賺賠', empty('過完一個月，補好營收和薪資，這裡就會算賺賠。'));
  const sure = m => m.has && m.pay > 0, cur = ms.find(m => m.ym === st.pick) || ms.find(sure) || ms[0];
  const td = (n, has = n) => `<td>${has ? money(n) : '<span class="none">沒填</span>'}</td>`;
  const table = `<div class="scroll" tabindex="0" role="region" aria-label="每個月的數字"><table><thead><tr>${['月份', '營收', '進貨', '薪資', '勞健保', '其他', '賺賠'].map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${ms.map(m => `<tr class="${m === cur ? 'cur' : ''}"><th scope="row"><button data-pick="${esc(m.ym)}" data-key="p${esc(m.ym)}" aria-pressed="${m === cur}">${mon(m.ym)} 月</button></th>${td(m.sales, m.has)}${td(m.food)}${td(m.pay)}${td(m.ins)}${td(m.rest)}
    <td class="${sure(m) && m.profit < 0 ? 'bad' : ''}">${sure(m) ? `<b>${m.profit < 0 ? '賠' : '賺'} ${money(Math.abs(m.profit))}</b>` : '<span class="none">還不能算</span>'}</td></tr>`).join('')}</tbody></table></div>`;
  return panel(12, '每個月賺賠', `<div class="pl"><div>${sure(cur) ? fallHtml(cur) : `<div class="fall no"><p>${mon(cur.ym)} 月還缺${[!cur.has && '營收', !(cur.pay > 0) && '薪資'].filter(Boolean).join('、')}，補好才能算賺賠。</p>${link({ at: '#home', label: '去補' }, 'btn')}</div>`}</div><div><p class="note">按月份，上面的圖就換成那個月。</p>${table}</div></div>`);
}

/** 瀑布圖：從營收一路扣，最後剩下的就是賺的 */
function fallHtml(m) {
  let left = m.sales;
  const bars = [{ t: '營收', v: m.sales, a: m.sales, b: 0, c: 'in' }, ...[['進貨', m.food], ['薪資', m.pay], ['勞健保', m.ins], ['其他', m.rest]].map(([t, v]) => ({ t, v, a: left, b: left -= v, c: 'out', none: !v })), { t: m.profit < 0 ? '賠' : '賺', v: m.profit, a: Math.max(m.profit, 0), b: Math.min(m.profit, 0), c: m.profit < 0 ? 'loss' : 'win' }];
  const hi = Math.max(...bars.map(x => x.a)), lo = Math.min(0, ...bars.map(x => x.b)), y = n => ((hi - n) / (hi - lo || 1) * 100).toFixed(2);
  return `<figure class="fall"><figcaption>${mon(m.ym)} 月的錢去哪了</figcaption><div class="plot" style="--zero:${y(0)}%">${bars.map((x, i) => {
    const say = `${money(Math.abs(x.v))}${i ? `，營收的 ${Math.round(Math.abs(x.v) / m.sales * 100)}%` : ''}`;
    return `<div class="col ${x.c}" tabindex="0" role="img" aria-label="${x.t} ${x.none ? '沒填' : say}" style="--t:${y(x.a)}%;--h:${(y(x.b) - y(x.a)).toFixed(2)}%;--i:${i}">${x.none ? '' : '<i></i>'}<b>${x.none ? '沒填' : wan(Math.abs(x.v))}</b>${i < 5 ? `<u style="top:${y(i ? x.b : x.a)}%"></u>` : ''}<span class="tip">${x.none ? '還沒填' : say}</span></div>`;
  }).join('')}</div><div class="x" aria-hidden="true">${bars.map(x => `<span>${x.t}</span>`).join('')}</div></figure>`;
}

export default { id: 'books', name: '記帳', icon: 'receipt', frame: '/jizhang/', load, view, count: d => d.todo.length, setup: () => linked() ? null : 1 };
