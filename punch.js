// 打卡：這裡只看，要改就開打卡後台（新頁）。
//
// 打卡後端要給的資料長這樣（feed），現在還沒有這個入口，所以真的資料只看得到薪資，示範才全部都有：
//   today:  { people: [{ name, role, state, in, out, hours }] }   state：在班 已下班 未到 請假 休息 公休 免打卡
//   issues: [{ kind, name, day, text }]                            kind：缺下班 缺上班 沒打卡
//   months: [{ ym, people: [{ name, type, days, hours, pay, ok }], approved, offs: [{ day, week, name, kind, why }] }]
import { DEMO, esc, money, mon, icon, link, lead, panel, todoPanel, empty, skeleton, stepper } from './ui.js';
import { sheet, canAsk } from './books.js';

const KEY = 'hub.punch'; // 網址存在這台裝置，不寫進程式（程式碼是公開的）
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
export const savePunch = p => localStorage.setItem(KEY, JSON.stringify(p));
export const punchNow = () => saved() ? page() : '';
/** 貼上的打卡網址 → { url, d }。iPhone 專屬網址帶的裝置 ID（d）要留著，後台才認得人 */
export function readPunchUrl(text) {
  let u;
  try { u = new URL(String(text).trim()); } catch { return null; }
  if (u.origin !== 'https://script.google.com' || !/^\/(a\/[^/]+\/)?macros\/(u\/\d+\/)?s\/[\w-]+\/exec$/.test(u.pathname)) return null;
  const d = u.searchParams.get('d') || '';
  return { url: u.origin + u.pathname, d: /^D[0-9a-z]{6,40}$/.test(d) ? d : '' };
}
function page(name) {
  const p = saved();
  if (!p) return DEMO && location.hostname === '127.0.0.1' ? (name ? '/punch-demo/demo.html' : '/punch-demo/打卡頁demo.html') : ''; // 示範頁只有在這台 Mac 上預覽才有
  const u = new URL(p.url);
  if (name) u.searchParams.set('page', name);
  if (p.d) u.searchParams.set('d', p.d);
  return u.href;
}

async function load() {
  if (DEMO) return (await import('./demo.js')).punch();
  if (!canAsk()) return { today: null, issues: null, months: [] };
  const s = await sheet({ action: 'salary' }); // 不帶 write：只看，不會寫進帳本
  return { today: null, issues: null, months: s.connected && s.people.length ? [{ ym: s.month, approved: !!s.approved, offs: null, people: s.people.map(p => ({ name: p.name, type: p.type, pay: p.amount })) }] : [] };
}

const DO = { 缺下班: ['忘記打下班', '去補下班'], 缺上班: ['忘記打上班', '去補上班'], 沒打卡: ['沒打卡也沒請假', '去登記'] };
function todos(d) {
  const admin = page('admin'), go = admin ? { href: admin } : { ask: 'punch' }, out = [];
  for (const x of d.issues || []) { out.push({ icon: 'alert', text: x.name + (DO[x.kind]?.[0] || x.kind), sub: `${x.day}，${x.text}`, go: DO[x.kind]?.[1] || '去看', ...go }); }
  for (const m of d.months) {
    if (m.running) continue;
    const wait = m.people.filter(p => p.ok === false);
    if (!m.approved) out.push({ icon: 'people', text: `${mon(m.ym)} 月薪資等老闆確認`, sub: `${m.people.length} 個人，總共 ${money(sum(m))}`, go: '去看月結', ...go });
    else if (wait.length) out.push({ icon: 'people', text: `${mon(m.ym)} 月薪資還沒確認完`, sub: `還差${wait.map(p => p.name).join('、')}`, go: '去看月結', ...go });
  }
  return out;
}
const sum = m => m.people.reduce((t, p) => t + (p.pay || 0), 0);

const TONE = { 在班: 'on', 未到: 'late' };
const person = p => `<li class="person ${TONE[p.state] || ''}"><b>${esc(p.name)}</b><small>${esc(p.role)}</small><span class="state">${p.state === '未到' ? icon('alert') : ''}${esc(p.state)}</span>
  ${p.in ? `<span class="line"><span>${esc(p.in)}${p.out ? `～${esc(p.out)}` : ' 上班'}</span><span>${esc(p.hours)}</span></span>` : ''}</li>`;

function view(d, st, busy) {
  const has = page();
  const acts = has ? (saved() ? link({ ask: 'punch', label: '改網址' }) : '') + link({ href: has, label: '打卡頁' }, 'btn ghost') + link({ href: page('admin'), label: '打卡後台' }, 'btn') : link({ ask: 'punch', label: '貼上打卡網址' }, 'btn');
  if (!d) return { acts, body: busy ? skeleton() : `<div class="grid">${lead({ span: 12, cap: '還沒有資料', big: '打卡' })}</div>` };

  const need = todos(d), ppl = d.today?.people || [], n = s => ppl.filter(p => p.state === s).length;
  const list = d.months.map(m => m.ym).sort(), ym = list.includes(st.month) ? st.month : list.at(-1), m = d.months.find(x => x.ym === ym);
  // 還讀不到漏打卡時，不能說「都沒問題」
  const side = d.issues ? todoPanel('有問題的打卡', need, '打卡都沒問題') : need.length ? todoPanel('等著處理的', need) : '';
  return { acts, body: `<div class="grid">
    ${d.today ? lead({ cap: '現在在班', big: String(n('在班')), unit: '人', sub: ['未到', '已下班', '請假'].filter(n).map(s => `${s} ${n(s)} 人`).join('\n'), aside: `<ul class="people">${ppl.map(person).join('')}</ul>` })
      : lead({ span: side ? 7 : 12, cap: '今天誰在班，還看不到', big: '打卡', sub: '要先在打卡後端加一段給控制台讀的程式。' })}
    ${side}
    ${panel(m?.offs ? 7 : 12, '工時和薪資', m ? payHtml(m, st) : empty('還沒有月結的薪資。'), m && list.length > 1 ? stepper(list, ym) : m ? `<b>${mon(ym)} 月</b>` : '', 'pay')}
    ${m?.offs ? panel(5, `${mon(ym)} 月請假和店休`, offHtml(m), '', 'offs') : ''}</div>` };
}

const mins = t => { const [, h, , m] = String(t || '').match(/(\d+) 小時( (\d+) 分)?/) || []; return (Number(h) || 0) * 60 + (Number(m) || 0); };
function payHtml(m, st) {
  const full = m.people.some(p => p.hours !== undefined), done = full && !m.running;
  const cols = [['name', '姓名'], ...(full ? [['days', '上班'], ['hours', '工時']] : []), ['pay', '薪資'], ...(done ? [['ok', '確認']] : [])];
  const val = { name: p => p.name, days: p => p.days ?? -1, hours: p => mins(p.hours), pay: p => p.pay, ok: p => p.ok ? 1 : 0 };
  const [by, dir] = val[st.sort?.[0]] ? st.sort : [], rows = by ? [...m.people].sort((a, b) => (by === 'name' ? a.name.localeCompare(b.name, 'zh-Hant') : val[by](a) - val[by](b)) * dir) : m.people;
  const cell = { days: p => p.days == null ? '<span class="none">不用打卡</span>' : `${p.days} 天`, hours: p => p.hours ? esc(p.hours) : '', pay: p => `<b>${money(p.pay)}</b>`, ok: p => p.ok ? `<span class="yes">${icon('check')}有</span>` : `<span class="bad no">${icon('alert')}還沒</span>` };
  return `${m.running ? '<p class="note">算到今天，月底才會定。</p>' : ''}<div class="scroll" tabindex="0" role="region" aria-label="工時和薪資"><table><thead><tr>${cols.map(([k, t]) => `<th scope="col" class="${k}" ${by === k ? `aria-sort="${dir > 0 ? 'ascending' : 'descending'}"` : ''}><button data-sort="${k}" data-key="s${k}">${t}<i aria-hidden="true"></i></button></th>`).join('')}</tr></thead>
    <tbody>${rows.map(p => `<tr><th scope="row">${esc(p.name)}<small>${esc(p.type)}${full ? `<span class="ph">，${p.days == null ? '不用打卡' : p.days + ' 天'}${done && !p.ok ? '<span class="bad">還沒確認</span>' : ''}</span>` : ''}</small></th>${cols.slice(1).map(([k]) => `<td class="${k}">${cell[k](p)}</td>`).join('')}</tr>`).join('')}</tbody>
    <tfoot><tr><th scope="row">合計</th>${full ? '<td class="days"></td><td></td>' : ''}<td><b>${money(sum(m))}</b></td>${done ? '<td class="ok"></td>' : ''}</tr></tfoot></table></div>`;
}

/** 月曆看哪天，下面的清單看是誰、為什麼 */
function offHtml(m) {
  const [y, mo] = m.ym.split('.').map(Number), first = new Date(y, mo - 1, 1).getDay(), last = new Date(y, mo, 0).getDate(), now = new Date();
  const at = d => m.offs.filter(o => o.day === `${mo}/${d}`), today = d => now.getFullYear() === y && now.getMonth() === mo - 1 && now.getDate() === d;
  return `<div class="cal" aria-hidden="true">${[...'日一二三四五六'].map(w => `<span class="w">${w}</span>`).join('')}${Array.from({ length: first }, () => '<span></span>').join('')}${Array.from({ length: last }, (_, i) => {
    const o = at(i + 1), shut = o.some(x => x.kind === '店休');
    return `<span class="d ${shut ? 'shut' : o.length ? 'has' : ''} ${today(i + 1) ? 'now' : ''}"><i>${i + 1}</i>${o.length ? `<b>${shut ? '店休' : o.length > 1 ? o.length + ' 人' : esc(o[0].name)}</b>` : ''}</span>`;
  }).join('')}</div>${m.offs.length ? `<ul class="off-l">${m.offs.map(o => `<li><time>${esc(o.day)}（${esc(o.week)}）</time><b>${esc(o.name)}</b><span>${esc(o.kind)}${o.why ? `，${esc(o.why)}` : ''}</span></li>`).join('')}</ul>` : empty('這個月沒有人請假。')}`;
}

export default { id: 'punch', name: '打卡', icon: 'clock', load, view, count: d => todos(d).length };
