// 打卡：這裡只看，要改就開打卡後台（新頁）。
//
// 打卡後端要給的資料長這樣（feed），現在還沒有這個入口，所以真的資料只看得到薪資，示範才全部都有：
//   today:  { people: [{ name, role, state, in, out, hours }] }   state：在班 已下班 未到 請假 休息 公休 免打卡
//   issues: [{ kind, name, day, text }]                            kind：缺下班 缺上班 沒打卡
//   months: [{ ym, people: [{ name, type, days, hours, pay, ok }], approved, offs: [{ day, week, name, kind, why }] }]
import { DEMO, esc, money, mon, monYear, icon, link, face, region, empty, skeleton, stepper } from './ui.js';
import { sheet, linked } from './ledger.js';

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

export async function load() {
  if (DEMO) return (await import('./demo.js')).punch();
  if (!linked()) return { today: null, issues: null, months: [] };
  const s = await sheet({ action: 'salary' }); // 不帶 write：只看，不會寫進帳本
  return { today: null, issues: null, months: s.connected && s.people.length ? [{ ym: s.month, approved: !!s.approved, offs: null, people: s.people.map(p => ({ name: p.name, type: p.type, pay: p.amount })) }] : [] };
}

const DO = { 缺下班: ['忘記打下班', '去補下班'], 缺上班: ['忘記打上班', '去補上班'], 沒打卡: ['沒打卡也沒請假', '去登記'] };
export function todos(d) {
  const admin = page('admin'), go = admin ? { href: admin } : { ask: 'punch' }, out = [];
  for (const x of d.issues || []) { out.push({ icon: 'alert', text: x.name + (DO[x.kind]?.[0] || x.kind), sub: `${x.day}，${x.text}`, label: DO[x.kind]?.[1] || '去看', ...go }); }
  for (const m of d.months) {
    if (m.running) continue;
    const wait = m.people.filter(p => p.ok === false);
    if (!m.approved) out.push({ icon: 'people', text: `${mon(m.ym)} 月薪資等老闆確認`, sub: `${m.people.length} 個人，總共 ${money(sum(m))}`, label: '去看月結', ...go });
    else if (wait.length) out.push({ icon: 'people', text: `${mon(m.ym)} 月薪資還沒確認完`, sub: `還差${wait.map(p => p.name).join('、')}`, label: '去看月結', ...go });
  }
  return out;
}
const sum = m => m.people.reduce((t, p) => t + (p.pay || 0), 0);

const TONE = { 在班: 'on', 未到: 'late' };
export const onDuty = d => (d?.today?.people || []).filter(p => p.state === '在班');
export const theSum = (d, ym) => { const m = d?.months.find(x => x.ym === ym); return m ? sum(m) : 0; };
/** 一個人一列：現在在不在、這個月的工時和薪資 */
export function staff(d, ym) {
  const m = d.months.find(x => x.ym === ym), now = d.today?.people || [], names = [...new Set([...now.map(p => p.name), ...(m?.people || []).map(p => p.name)])], done = m && !m.running && m.people.some(p => p.ok !== undefined);
  if (!names.length) return empty('還沒有員工的資料。');
  return `<div class="wide-x"><table class="t staff"><thead><tr><th scope="col">姓名</th>${d.today ? '<th scope="col">現在</th>' : ''}${m?.offs ? '<th scope="col" class="hrs">工時</th>' : ''}<th scope="col" class="n">薪資</th></tr></thead><tbody>${names.map(n => {
    const p = now.find(x => x.name === n), w = m?.people.find(x => x.name === n);
    return `<tr class="${TONE[p?.state] || ''}"><th scope="row">${face(n)}<span>${esc(n)}<small>${esc(p?.role || w?.type || '')}</small></span></th>${d.today ? `<td class="when">${p ? `<b>${esc(p.state)}</b>${p.in ? `<small>${esc(p.in)}${p.out ? `～${esc(p.out)}` : ' 開始'}</small>` : ''}` : ''}</td>` : ''}${m?.offs ? `<td class="hrs">${w ? w.days == null ? '不用打卡' : `${w.days} 天<small>${esc(w.hours)}</small>` : ''}</td>` : ''}<td class="n">${w ? money(w.pay) : ''}${done && w ? w.ok ? '<small class="good">確認過了</small>' : '<small class="bad">還沒確認</small>' : ''}</td></tr>`;
  }).join('')}${m ? `<tr class="sum"><th scope="row">合計</th>${d.today ? '<td></td>' : ''}${m.offs ? '<td class="hrs"></td>' : ''}<td class="n">${money(sum(m))}</td></tr>` : ''}</tbody></table></div>`;
}
export const todoLines = list => `<ul class="lines">${list.map(t => `<li>${link({ ...t, icon: '', label: '', say: t.text }, 'ln', `<span class="tile sm k${t.k ?? 11}">${icon(t.icon)}</span><span class="l-t"><b>${esc(t.text)}</b><small>${esc(t.sub)}</small></span>${icon('next')}`)}</li>`).join('')}</ul>`;
export const doors = () => { const has = page(); return has ? link({ href: has, label: '打卡頁', icon: 'clock' }, 'btn soft') + link({ href: page('admin'), label: '打卡後台', icon: 'link' }, 'btn soft') : link({ ask: 'punch', label: '貼上打卡網址', icon: 'link' }, 'btn soft'); };

function view(d, st, busy) {
  if (!d) return { acts: doors(), body: busy ? skeleton() : empty('還沒有資料。') };
  const need = todos(d), list = d.months.map(m => m.ym).sort(), ym = list.includes(st.month) ? st.month : list.at(-1), m = d.months.find(x => x.ym === ym);
  return { acts: doors(), title: ym ? `${monYear(ym)}的員工` : '打卡', tool: list.length > 1 ? stepper(list, ym) : '', body: `<div class="sheet">
    ${region({ cls: need.length || m?.offs ? 'w8' : 'w12', ic: 'people', key: 'staff-full', title: d.today ? `現在 ${onDuty(d).length} 個人在班` : '工時和薪資', body: `${d.today ? '' : '<p class="note pad">今天誰在班還看不到，要先在打卡的程式加一小段。</p>'}${staff(d, ym)}` })}
    ${need.length || m?.offs ? `<div class="col w4">${need.length ? region({ ic: 'alert', title: `要處理的 ${need.length} 件`, body: todoLines(need) }) : ''}${m?.offs ? region({ ic: 'home', title: '請假和店休', body: offHtml(m) }) : ''}</div>` : ''}</div>` };
}

/** 月曆看哪天，下面的清單看是誰、為什麼 */
function offHtml(m) {
  const [y, mo] = m.ym.split('.').map(Number), first = new Date(y, mo - 1, 1).getDay(), last = new Date(y, mo, 0).getDate(), now = new Date();
  const at = d => m.offs.filter(o => o.day === `${mo}/${d}`), today = d => now.getFullYear() === y && now.getMonth() === mo - 1 && now.getDate() === d;
  return `<div class="cal" aria-hidden="true">${[...'日一二三四五六'].map(w => `<span class="w">${w}</span>`).join('')}${Array.from({ length: first }, () => '<span></span>').join('')}${Array.from({ length: last }, (_, i) => {
    const o = at(i + 1); return `<span class="d ${o.some(x => x.kind === '店休') ? 'shut' : o.length ? 'has' : ''} ${today(i + 1) ? 'now' : ''}">${i + 1}</span>`;
  }).join('')}</div>${m.offs.length ? `<ul class="who">${m.offs.map(o => `<li><span>${esc(o.day)}（${esc(o.week)}）</span><b>${esc(o.name)}</b><small>${esc(o.kind)}${o.why ? `，${esc(o.why)}` : ''}</small></li>`).join('')}</ul>` : '<p class="note pad">這個月沒有人請假。</p>'}`;
}

export default { id: 'punch', name: '打卡', icon: 'clock', src: 'punch', view, count: d => todos(d).length };
