// 打卡的第一頁：現在誰在、要處理的、最近兩個禮拜的打卡、請假、員工、薪資。也管打開打卡頁、打卡後台
//
// 這台裝置連上打卡的後台以後，資料在 clock.js 的 C，每一格都能改。
// 還沒連上的時候只看得到薪資（記帳的後台讀得到「月結」），下面用 K.C 分兩種。
import { DEMO, esc, money, mon, monYear, icon, link, face, region, zoom, small, empty, skeleton, ymAdd, ymOf } from './ui.js';
import { sheet, linked } from './ledger.js';
import * as K from './clock.js';
import { grid, acts } from './times.js';
import { offLines } from './leave.js';
import { table as folks, hire } from './people.js';
import { table as wages, wageMonth } from './wage.js';

function page(name) {
  const p = K.door();
  if (!p) return DEMO && location.hostname === '127.0.0.1' ? (name ? '/punch-demo/demo.html' : '/punch-demo/打卡頁demo.html') : ''; // 示範頁只有在這台 Mac 上預覽才有
  const u = new URL(p.url);
  if (name) u.searchParams.set('page', name);
  if (p.d) u.searchParams.set('d', p.d);
  return u.href;
}

export async function load() {
  if (K.paired()) try { return { clock: await K.call('讀') }; } catch (e) {
    if (!e.gone) throw e;
    K.keepDoor({ url: K.door().url, d: '' }); // 後台不認得這台裝置了，要再連一次
  }
  if (!linked()) return { months: [] };
  const s = await sheet({ action: 'salary' }); // 不帶 write：只看，不會寫進帳本
  return { months: s.connected && s.people.length ? [{ ym: s.month, approved: !!s.approved, people: s.people.map(p => ({ name: p.name, type: p.type, pay: p.amount })) }] : [] };
}

/** 今天每個人在哪 */
const ORDER = ['在班', '還沒到', '下班了', '請假', '休息', '公休', '免打卡'];
export const now = () => !K.C ? [] : K.crew(K.C.today, K.C.today).filter(p => p.status === '在職').map(p => { const x = K.day(p, K.C.today); return { p, x, state: x.recs.length ? x.state === '在班' ? '在班' : '下班了' : x.off ? '請假' : x.state }; }).sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
export const onDuty = () => now().filter(x => x.state === '在班');
export const theSum = (d, ym) => K.C ? (K.month(ym)?.pay.people || []).reduce((t, x) => t + (x.pay || 0), 0) : (d?.months.find(x => x.ym === ym)?.people || []).reduce((t, p) => t + (p.pay || 0), 0);
export const faces = () => `<ul class="crew">${now().map(({ p, x, state }) => `<li class="${{ 在班: 'on', 還沒到: 'late' }[state] || ''}">${face(p.name)}<b>${esc(p.name)}</b><small>${state === '在班' ? `${x.first.at.slice(11)} 來` : state === '請假' ? esc(x.off.kind) : state}</small></li>`).join('')}</ul>`;

export function todos(d) {
  if (!K.C) {
    const go = page('admin') ? { href: page('admin') } : { ask: 'punch' };
    return d.months.filter(m => !m.approved).map(m => ({ icon: 'people', text: `${mon(m.ym)} 月薪資等老闆確認`, sub: `${m.people.length} 個人，總共 ${money(theSum(d, m.ym))}`, ...go }));
  }
  const word = { 缺下班: ['忘記打下班', x => `${x.x.first?.at.slice(11) || ''} 上班，點這裡補`], 缺上班: ['忘記打上班', () => '只有下班，點這裡補'], 沒打卡: ['沒打卡也沒請假', () => '先算他休假。補打卡，或登記請假'] };
  const out = K.gaps().map(x => ({ icon: 'clock', text: `${x.name} ${K.md(x.date)} ${word[x.state][0]}`, sub: word[x.state][1](x), ask: 'punchDay', id: `${x.who}|${x.date}` }));
  const ym = ymAdd(ymOf(new Date()), -1), m = K.month(ym), wait = m && !m.settled && m.pay.approved ? m.pay.people.filter(x => x.state !== '確認' && x.state !== '改好了') : [];
  for (const x of wait) out.push({ icon: 'wallet', text: `${K.nameOf(x.id)}的 ${mon(ym)} 月薪資${x.state === '要修改' ? '說要改' : '還沒確認'}`, sub: x.pay === null ? '金額還沒算出來' : money(x.pay), ask: x.state === '要修改' ? 'payDone' : 'payOne', id: `${ym}|${x.id}` });
  return out;
}
export const todoLines = list => `<ul class="lines">${list.map(t => `<li>${link({ ...t, icon: '', label: '', say: t.text }, 'ln', `<span class="tile sm k${t.k ?? 11}">${icon(t.icon)}</span><span class="l-t"><b>${esc(t.text)}</b><small>${esc(t.sub)}</small></span>${icon('next')}`)}</li>`).join('')}</ul>`;
/** 記帳那一頁下面的員工表 */
export function staff(d, ym) {
  if (K.C) return K.month(ym) ? wages(ym, true) : empty('打卡只看得到最近三個月。');
  const m = d.months.find(x => x.ym === ym); if (!m) return empty('這個月還看不到薪資。');
  return `<table class="t"><thead><tr><th scope="col">姓名</th><th scope="col" class="n">薪資</th></tr></thead><tbody>${m.people.map(p => `<tr><th scope="row">${face(p.name)} ${esc(p.name)}</th><td class="n">${money(p.pay)}</td></tr>`).join('')}<tr class="sum"><th scope="row">合計</th><td class="n">${money(theSum(d, ym))}</td></tr></tbody></table>`;
}
export const doors = () => { const has = page(); return has ? link({ href: has, label: '打卡頁', icon: 'clock' }, 'btn soft') + link({ href: page('admin'), label: '打卡後台', icon: 'link' }, 'btn soft') : ''; };
/** 還沒連上打卡時放的那一塊 */
const join = () => `<section class="join"><span class="tile">${icon('clock')}</span><h2>連上打卡</h2><p>連上以後，打卡、請假、員工、薪資都能在這裡直接改。每台手機、電腦連一次就好。</p>${link({ ask: 'punch', label: '開始連' }, 'btn')}</section>`;

function view(d, st, busy) {
  if (!d) return { acts: doors(), body: busy ? skeleton() : K.paired() ? empty('還沒有資料。') : `<div class="sheet">${join()}</div>` };
  if (!K.C) { // 這台裝置還沒連上打卡的後台
    const need = todos(d), ym = d.months.map(m => m.ym).sort().at(-1);
    return { acts: doors(), title: '打卡', body: `<div class="sheet">${join()}${ym ? region({ cls: need.length ? 'w8' : 'w12', ic: 'people', key: 'staff-full', title: `${monYear(ym)}薪資`, body: staff(d, ym) }) : ''}${need.length ? region({ cls: 'w4', ic: 'alert', title: `要處理的 ${need.length} 件`, body: todoLines(need) }) : ''}</div>` };
  }
  const t = K.C.today, all = now(), on = onDuty(), late = all.filter(x => x.state === '還沒到'), out = all.filter(x => x.state === '請假'), need = todos(d), ym = wageMonth(), m = K.month(ym), two = Array.from({ length: 14 }, (_, i) => K.addDay(t, -i)), days = small() ? two.slice(0, 7) : two, names = l => l.map(x => x.p.name).join('、');
  const hours = [...two].reverse().map(x => K.crew(x, x).reduce((n, p) => n + K.day(p, x).min, 0)), hi = Math.max(1, ...hours), pays = K.C.months.map(x => [x.ym, theSum(d, x.ym)]), top = Math.max(1, ...pays.map(x => x[1]));
  const bars = list => `<span class="spark" aria-hidden="true">${list.map(([v, mark], i) => `<i class="${mark ? 'on' : ''}" style="--h:${v.toFixed(3)};--i:${i}"></i>`).join('')}</span>`;
  const kpi = (ic, name, v, sub, cls = '', sp = '') => `<div class="kpi ${cls}"><p><span class="tile xs">${icon(ic)}</span>${name}</p><strong class="fig">${v}</strong><small>${sub}</small>${sp}</div>`;
  return { title: `今天 ${K.mdw(t)}`, acts: acts(),
    body: `<div class="sheet board"><div class="kpis k4 w12">
      ${kpi('clock', '現在在班', `${on.length} 人`, esc(names(on)) || '現在沒有人在')}
      ${kpi('alert', '還沒到', `${late.length} 人`, esc(names(late)) || (out.length ? `請假：${esc(names(out))}` : '都到了'), late.length ? 'loss' : '')}
      ${kpi('repeat', '兩個禮拜工時', `${Math.round(hours.reduce((a, b) => a + b, 0) / 60)} 小時`, '', '', bars(hours.map((v, i) => [v / hi, i === hours.length - 1])))}
      ${kpi('wallet', `${mon(ym)} 月薪資`, money(theSum(d, ym)), m.settled ? '結清了' : m.pay.approved ? `還差 ${m.pay.people.filter(x => x.state !== '確認').length} 個人確認` : '等老闆確認', '', bars(pays.map(([k, v]) => [v / top, k === ym])))}</div>
      ${region({ cls: 'w8 tall', ic: 'clock', key: 'p-grid', title: small() ? '最近 7 天的打卡' : '最近兩個禮拜的打卡', right: zoom('times', '打卡紀錄'), body: grid(days) })}
      <div class="col w4 tall">${region({ ic: 'alert', key: 'p-todo', title: need.length ? `要處理的 ${need.length} 件` : '要處理的', body: need.length ? todoLines(need) : `<div class="all-good">${icon('check')}<p>都處理好了</p></div>` })}${region({ cls: 'fit', ic: 'people', key: 'p-on', title: '今天', body: faces() })}</div>
      ${region({ cls: 'w8 mid', ic: 'wallet', key: 'p-wage', title: `${mon(ym)} 月薪資`, right: zoom('wage', '薪資'), body: wages(ym, true) })}
      ${region({ cls: 'w4 mid', ic: 'leave', key: 'p-off', title: '請假', right: zoom('leave', '請假'), body: offLines(K.offList(K.ymIn(t)).length ? K.ymIn(t) : K.ymIn(K.addDay(t, -14))) })}
      ${region({ cls: 'w12', ic: 'people', key: 'p-folk', title: '員工', right: hire.replace('class="btn"', 'class="chip"') + zoom('people', '員工'), body: folks(true) })}</div>` };
}
const forms = {
  /** 手機下面中間那顆 */
  punchAdd: () => ({ title: '要登記什麼？', body: `<div class="choose">${link({ ask: 'punchNew', label: '補打卡' }, 'big-act hot', `<span class="ic">${icon('clock')}</span><b>補打卡</b><small>忘記打上班、下班</small>`)}${link({ ask: 'off', label: '登記請假' }, 'big-act', `<span class="ic">${icon('leave')}</span><b>登記請假</b><small>請假、店休、颱風假</small>`)}</div>` }),
};
export default { id: 'punch', name: '全部', icon: 'grid', src: 'punch', view, forms, count: d => todos(d).length };
