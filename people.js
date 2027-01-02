// 員工：點了就改。改薪水要選從哪個月開始，以前的月份照舊的算。手機、銀行帳號、密碼不放這裡
import { esc, money, icon, link, face, cell, region, opts, amt, small, empty, ymAdd, mon, ymOf } from './ui.js';
import * as K from './clock.js';
import { dayLine } from './times.js';

const COLS = [['role', '職位'], ['type', '怎麼算'], ['pay', '薪水'], ['rest', '月休'], ['start', '到職'], ['free', '打卡'], ['note', '備註']];
const unit = p => p.type === '時薪' ? '一小時' : '一個月', slash = s => s ? s.replace(/-/g, '/') : '';
const show = { role: p => esc(p.role), type: p => p.type, pay: p => `<b>${money(p.pay)}</b>`, rest: p => p.type === '月薪' ? `${p.rest} 天` : '', start: p => slash(p.start), free: p => p.free ? '免打卡' : '要打卡', note: p => esc(p.note) };
const bye = p => p.status === '離職' ? `做到 ${K.md(p.end)}` : p.end ? `做到 ${K.md(p.end)}，還沒到` : '';
export function table(short) {
  const all = K.C.people.filter(p => p.type !== '不適用').sort((a, b) => (a.status === '離職') - (b.status === '離職')), cols = short ? COLS.slice(0, 4) : COLS;
  if (small()) return `<ul class="lines">${all.map(p => `<li><button class="ln ${p.status === '離職' ? 'gone' : ''}" data-ask="person" data-id="${p.id}" data-key="${p.id}">${face(p.name)}<span class="l-t"><b>${esc(p.name)}</b><small>${esc([p.role, p.type, bye(p)].filter(Boolean).join('，'))}</small></span><span class="l-n">${money(p.pay)}</span>${icon('next')}</button></li>`).join('')}</ul>`;
  return `<table class="t folks"><thead><tr><th scope="col">姓名</th>${cols.map(([k, t]) => `<th scope="col" class="${k}">${t}</th>`).join('')}<th scope="col" class="tools"><span class="vh">打開</span></th></tr></thead><tbody>${all.map(p => `<tr class="${p.status === '離職' ? 'gone' : ''}"><th scope="row"><span class="col-h">${face(p.name)}<span>${esc(p.name)}${bye(p) ? `<small>${bye(p)}</small>` : ''}</span></span></th>${cols.map(([k, t]) => p.status === '離職' || k === 'rest' && p.type !== '月薪' ? `<td class="${k}">${show[k](p)}</td>` : cell('people', p.id, k, show[k](p), `${p.name}的${t}`, k)).join('')}<td class="tools"><button class="round" data-ask="person" data-id="${p.id}" aria-label="打開${esc(p.name)}，改全部">${icon('pen')}</button></td></tr>`).join('')}</tbody></table>`;
}
export const hire = link({ ask: 'hire', label: '加一個人', icon: 'plus' }, 'btn');
function view() {
  const on = K.C.people.filter(p => p.type !== '不適用' && p.status !== '離職');
  return { title: '員工', acts: hire, body: `<div class="sheet">${region({ cls: 'w12', ic: 'people', key: 'people-full', title: `在職 ${on.length} 個人`, body: table() })}</div><p class="note under">手機、銀行帳號、啟用碼這些私人資料不放在這裡，要看去打卡後台。</p>` };
}
function edit(id, f) {
  const p = K.person(id); if (!p) return null;
  const go = v => K.savePerson(id, v), num = v => { const n = amt(v); return n === null || n < 0 ? '只能打數字' : n === p[f] ? '' : { ask: 'raise', id: `${id}|${f}|${n}` }; };
  if (f === 'pay' || f === 'rest') return { type: 'num', value: String(p[f]), save: num };
  if (f === 'type') return { type: 'pick', value: p.type, options: ['月薪', '時薪'], save: v => ({ ask: 'person', id, set: { type: v } }) }; // 換月薪、時薪，金額也要一起改
  if (f === 'free') return { type: 'pick', value: p.free ? '免打卡' : '要打卡', options: ['要打卡', '免打卡'], save: v => go({ free: v === '免打卡' }) };
  if (f === 'role') return { type: 'combo', value: p.role, options: ['內場', '外場', '師傅', '店長'], save: v => go({ role: v.trim() }) };
  if (f === 'start') return { type: 'date', value: p.start, save: v => go({ start: v }) };
  return { type: 'text', value: p[f] || '', save: v => go({ [f]: v.trim() }) };
}
const NAME = { pay: '薪水', rest: '月休' }, say = (p, k, v) => k === 'rest' ? `${v} 天` : money(v);
const fromPick = () => { const now = ymOf(new Date()), v = ym => ym.replace('.', '-'); return `<select id="f-from" name="from">${opts([[v(now), `這個月（${mon(now)} 月）`], [v(ymAdd(now, 1)), `下個月（${mon(ymAdd(now, 1))} 月）`], [v(ymAdd(now, -1)), `上個月（${mon(ymAdd(now, -1))} 月）`], ['全部', '以前就打錯了，全部改掉']], v(now))}</select>`; };
const radio = (name, list, now) => `<div class="picks text">${list.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}" ${v === now ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
const input = (k, t, v, more = '') => `<div class="f"><label for="f-${k}">${t}</label><input id="f-${k}" name="${k}" autocomplete="off" value="${esc(v ?? '')}" ${more}></div>`;
const body = p => `<div class="half">${input('name', '名字', p.name)}${input('role', '職位', p.role, 'list="dl-role"')}</div><datalist id="dl-role"><option value="內場"><option value="外場"><option value="師傅"><option value="店長"></datalist>
  <fieldset class="f"><legend>怎麼算薪水</legend>${radio('type', [['月薪', '月薪'], ['時薪', '時薪']], p.type)}</fieldset><div class="half">${input('pay', '薪水', p.pay, 'inputmode="decimal"')}<div class="f" data-on="月薪"><label for="f-rest">一個月休幾天</label><input id="f-rest" name="rest" inputmode="numeric" autocomplete="off" value="${p.rest}"></div></div>
  <div data-on="月薪">${input('each', '多休或少休一天，差多少錢', p.each, 'inputmode="decimal"')}</div><fieldset class="f"><legend>要不要打卡</legend>${radio('free', [['', '要打卡'], ['1', '免打卡']], p.free ? '1' : '')}</fieldset>`;
const read = f => { const v = k => f.namedItem(k).value.trim(), m = v('type') === '月薪', n = k => !m || k === 'each' && !v(k) ? '' : amt(v(k)); return { name: v('name'), role: v('role'), type: v('type'), pay: amt(v('pay')), rest: n('rest'), each: n('each'), free: !!v('free') }; };
const turn = f => document.querySelectorAll('#dlg-form [data-on]').forEach(x => { x.hidden = x.dataset.on !== f.namedItem('type').value; });
const forms = {
  hire: () => ({ title: '加一個人', ok: '加進來', body: body({ name: '', role: '', type: '時薪', pay: '', rest: 8, each: '', free: false }) + `<div class="f"><label for="f-start">哪天開始上班</label>${dayLine('start', K.C.today, true)}</div><p class="note">加好之後，到打卡後台給他啟用碼，他的手機才能打卡。</p>`,
    open: turn, input: (e, f) => turn(f), save(f) { const n = read(f); return n.rest === null ? ['rest', '一個月休幾天，打數字'] : n.each === null ? ['each', '只能打數字'] : K.addPerson({ ...n, start: f.namedItem('start').value }); } }),
  person(id, set) {
    const p = K.person(id), gone = p.status === '離職', mine = f => { const n = read(f); return n.type === '時薪' ? { ...n, rest: p.rest, each: p.each } : n; }; let paid = false; // 時薪用不到月休，原本填的留著不動
    if (gone) return { title: esc(p.name), body: `<p class="ask-what">${bye(p)}</p><p class="note">已經離職了。要讓他回來上班，到打卡後台改。</p>` };
    return { title: esc(p.name), ok: '存起來', body: (set?.type ? `<p class="warn">${icon('alert')}改成${set.type}，薪水的數字也要一起改</p>` : '') + body({ ...p, ...set }) + `<div class="f raise" id="raise" hidden><label for="f-from">新的薪水從哪個月開始</label>${fromPick()}<label for="f-why">為什麼改</label><input id="f-why" name="why" autocomplete="off" placeholder="例如 加薪"></div>${input('note', '備註', p.note)}${p.end ? `<button type="button" class="btn soft wide" value="act" data-act="stay">取消離職（${bye(p)}）</button>` : ''}`,
      open: turn, input(e, f) { turn(f); const n = mine(f); paid = n.type === p.type && ['pay', 'rest', 'each'].some(k => n[k] !== p[k]); document.getElementById('raise').hidden = !paid; }, act: () => K.stay(id),
      save(f) { const n = { ...mine(f), note: f.namedItem('note').value.trim() }, why = f.namedItem('why').value.trim(); if (n.rest === null) return ['rest', '一個月休幾天，打數字']; if (n.each === null) return ['each', '只能打數字']; if (paid && !why) return ['why', '寫一下為什麼改']; const bad = K.savePerson(id, n, paid && { from: f.namedItem('from').value, why }); return bad ? ['pay', bad] : null; },
      drop: p.end ? null : { label: '登記離職', ask: 'quit', id } };
  },
  /** 格子裡直接改薪水、月休：補問從哪個月開始 */
  raise(id) {
    const [pid, k, v] = id.split('|'), p = K.person(pid), n = Number(v);
    return { title: `${esc(p.name)}的${NAME[k]}`, ok: '改成這樣', mini: true, body: `<p class="ask-what"><b>${say(p, k, p[k])}</b> 改成 <b>${say(p, k, n)}</b></p><div class="f"><label for="f-from">從哪個月開始</label>${fromPick()}</div>${input('why', '為什麼改', '', 'placeholder="例如 加薪"')}<p class="note">以前的月份照舊的算。</p>`,
      save(f) { const why = f.namedItem('why').value.trim(); if (!why) return ['why', '寫一下為什麼改']; const bad = K.savePerson(pid, { [k]: n }, { from: f.namedItem('from').value, why }); return bad ? ['why', bad] : null; } };
  },
  quit(id) {
    const p = K.person(id);
    return { title: `${esc(p.name)}要離職`, ok: '登記離職，傳 LINE', danger: true, back: { ask: 'person', id }, body: `<div class="f"><label for="f-last">最後上班是哪一天</label>${dayLine('last', K.C.today, true)}</div><fieldset class="f"><legend>原因（不寫也可以）</legend>${radio('why', [['自請離職', '自己要走'], ['資遣', '資遣'], ['其他', '其他']], '')}</fieldset>${input('more', '補充', '')}<p class="note">那天之後請的假會一起刪掉。會傳 LINE 給你和老闆。還沒到那天都可以取消。</p>`,
      save: f => K.quit(id, f.namedItem('last').value, f.namedItem('why').value, f.namedItem('more').value.trim()) };
  },
};
export default { id: 'people', name: '員工', icon: 'people', src: 'punch', on: () => !!K.C, view, forms, cell: edit };
