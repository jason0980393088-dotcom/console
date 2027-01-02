// 打卡紀錄：一天一列、一個人一欄，點時間就改。沒打到的直接點「補下班」打上去
import { esc, icon, link, face, cell, region, stepper, monYear, small, empty } from './ui.js';
import * as K from './clock.js';

const WHY = ['忘記按', '按錯時間', '手機有問題'];
const touch = matchMedia('(pointer: coarse)').matches; // 手機、平板：格子太小不好打，點了滑出來改
const cut = r => `${r.at.slice(11)}${r.at.slice(0, 10) > r.date ? '<sup>隔天</sup>' : ''}`;
/** 某人某天的格子 */
function box(p, date, full) {
  const x = K.day(p, date), id = `${p.id}|${date}`, lock = K.locked(K.ymIn(date)), who = `${p.name} ${K.md(date)}`, hrs = full && x.min ? `<small>${K.span(x.min)}</small>` : '';
  const open = (html, cls, say) => lock ? `<span class="${cls}">${html}</span>` : `<button class="${cls}" data-ask="punchDay" data-id="${id}" data-key="${id}" aria-label="${esc(say)}，按了打開">${html}</button>`;
  if (!x.state) return '<td class="pt"></td>';
  if (x.recs.length > 2) return `<td class="pt">${open(`${cut(x.first)}<i>–</i>${x.last ? cut(x.last) : ''}<sup>${Math.ceil(x.recs.length / 2)}段</sup>`, 'pt-b', `${who} 分 ${Math.ceil(x.recs.length / 2)} 段`)}${hrs}</td>`;
  if (x.recs.length) {
    const last = x.last && (!x.open || x.last.at > x.open.at) ? x.last : null, none = x.state === '在班' ? '在班' : '補下班';
    if (touch && !lock) return `<td class="pt">${open(`${x.first ? cut(x.first) : '<b class="miss">補上班</b>'}<i>–</i>${last ? cut(last) : `<b class="${none === '在班' ? 'now' : 'miss'}">${none}</b>`}`, 'pt-b', `${who} ${x.first?.at.slice(11) || '沒打上班'} 到 ${last?.at.slice(11) || none}`)}${hrs}</td>`;
    const one = (f, r, miss, word) => lock ? `<span class="c">${r ? cut(r) : miss}</span>` : cell('times', id, f, r ? cut(r) : `<b class="${x.state === '在班' ? 'now' : 'miss'}">${miss}</b>`, `${who} ${word} ${r ? r.at.slice(11) : '沒有打'}`, '', 'div');
    return `<td class="pt two ${x.state === '在班' ? 'live' : ''}"><div class="pair2">${one('in', x.first, '補上班', '上班')}<i>–</i>${one('out', last, none, '下班')}</div>${hrs}</td>`;
  }
  if (x.off) return `<td class="pt"><button class="pt-b off ${x.off.paid ? 'paid' : ''}" data-ask="offOne" data-id="${esc(x.off.key)}" data-key="${id}" aria-label="${esc(who)} ${esc(x.off.kind)}，按了打開">${esc(x.off.kind)}</button></td>`;
  if (x.state === '沒打卡' || x.state === '還沒到') return `<td class="pt">${open(x.state, 'pt-b miss', `${who} ${x.state}`)}</td>`;
  return `<td class="pt">${open(x.state, 'pt-b faint', `${who} ${x.state}`)}</td>`;
}
/** dates 從新到舊。full 是放大的那一頁，多了工時和合計 */
export function grid(dates, full, only) {
  const people = K.crew(dates.at(-1), dates[0]).filter(p => !only || p.id === only), sum = full && K.month(K.ymIn(dates[0]))?.pay.people;
  return `<div class="wide-x"><table class="t punches ${full ? 'full' : ''}" style="--n:${people.length}"><thead><tr><th scope="col"><span class="vh">日期</span></th>${people.map(p => `<th scope="col"><span class="col-h">${face(p.name)}${esc(p.name)}</span></th>`).join('')}</tr></thead><tbody>${sum ? `<tr class="sum"><th scope="row">合計</th>${people.map(p => { const w = sum.find(y => y.id === p.id); return `<td class="pt">${w ? `${w.days} 天${w.min ? `<small>${K.span(w.min)}</small>` : ''}` : ''}</td>`; }).join('')}</tr>` : ''}${dates.map(d => {
    const list = people.map(p => K.day(p, d)), shut = list.every(x => !x.recs.length && (!x.state || x.state === '公休')), fest = K.C.holidays.includes(d), whole = !only && list.filter(x => x.off?.kind === '店休').length > 1 && list.every(x => !x.recs.length);
    return `<tr class="${d === K.C.today ? 'today' : ''} ${shut ? 'shut' : ''}"><th scope="row">${K.md(d)}<small>${d === K.C.today ? '今天' : `週${'日一二三四五六'[K.toDate(d).getDay()]}`}${fest ? '，國定' : ''}</small></th>${shut ? `<td class="pt rest" colspan="${people.length}">公休</td>` : whole ? `<td class="pt rest" colspan="${people.length}">${K.locked(K.ymIn(d)) ? '全店店休' : `<button class="pt-b off paid" data-ask="offOne" data-id="*${d}店休" data-key="w${d}" aria-label="${K.md(d)} 全店店休，按了打開">全店店休</button>`}</td>` : people.map(p => box(p, d, full)).join('')}</tr>`;
  }).join('')}</tbody></table></div>`;
}
export const list = () => K.C.months.map(m => m.ym).sort();
/** 月初還沒什麼打卡，先看上個月 */
export const theMonth = st => { const l = list(); return l.includes(st.month) ? st.month : Number(K.C.today.slice(8)) < 4 ? l.at(-2) || l.at(-1) : l.at(-1); };
export const shutBadge = ym => K.locked(ym) ? `<span class="badge shut" title="${K.LOCK}">${icon('lock')}薪資結清了，不能改</span>` : '';
export const acts = (set = {}) => link({ ask: 'off', set, label: '登記請假', icon: 'leave' }, 'btn soft') + link({ ask: 'punchNew', set, label: '補打卡', icon: 'plus' }, 'btn add');

function view(d, st) {
  const ym = theMonth(st), from = ym.replace('.', '-') + '-01', out = [];
  for (let x = from; K.ymIn(x) === ym && x <= K.C.today; x = K.addDay(x, 1)) out.unshift(x);
  const people = out.length ? K.crew(out.at(-1), out[0]) : [], only = people.some(p => p.id === st.cat) ? st.cat : '';
  const chip = (id, name) => `<button class="chip" data-cat="${id}" data-key="c${id}" aria-pressed="${only === id}">${id ? face(name, 'xs') : ''}${esc(name)}</button>`;
  return { title: `${monYear(ym)}的打卡`, tool: stepper(list(), ym) + shutBadge(ym), acts: acts(), bar: `<div class="chips">${chip('', '全部的人')}${people.map(p => chip(p.id, p.name)).join('')}</div>`,
    body: `<div class="sheet">${region({ cls: 'w12', ic: 'clock', key: 'times-full', title: '點時間就能改', right: small() ? '' : '<span class="note">清成空白就是刪掉那一筆</span>', body: out.length ? grid(out, true, only) : empty('這個月還沒開始。') })}</div>` };
}

function edit(id, f) {
  const [who, date] = id.split('|'), p = K.person(who), x = p && K.day(p, date); if (!x) return null;
  const r = f === 'in' ? x.first : x.open && (!x.last || x.last.at < x.open.at) ? null : x.last; let sure = '';
  return { type: 'time', value: r ? r.at.slice(11) : '', save(v) {
    const t = v.trim() ? K.hm(v) : '';
    if (v.trim() && !t) return '時間打成 2210 或 22:10 都可以';
    if (!r) { if (!t) return ''; const bad = K.addPunch(who, date, { [f]: t }, sure === t); if (bad?.again) { sure = t; return bad.again; } return bad; }
    const bad = t ? K.checkPunch(r, t) : '';
    return bad || { ask: 'punchWhy', id: `${r.id}|${t}` };
  } };
}
const rec = id => K.C.months.flatMap(m => m.punches).find(r => r.id === id);
const whys = `<div class="picks text">${WHY.map(w => `<label><input type="radio" name="why" value="${w}"><span>${w}</span></label>`).join('')}<label><input type="radio" name="why" value="其他"><span>其他</span></label></div><input class="more-why" name="more" autocomplete="off" placeholder="打原因" hidden>`;
const readWhy = f => { const w = f.namedItem('why').value; return w === '其他' ? f.namedItem('more').value.trim() : w; };
const noWhy = f => f.namedItem('why').value ? ['more', '原因打一下'] : ['why', '選一個原因'];
const showMore = (e, f) => { if (e.target.name === 'why') { const m = f.namedItem('more'); m.hidden = e.target.value !== '其他'; if (!m.hidden) m.focus(); } };

const forms = {
  /** 改、刪一筆打卡：後台規定要留原因 */
  punchWhy(id) {
    const [rid, t] = id.split('|'), r = rec(rid), p = K.person(r.who);
    return { title: t ? '為什麼要改？' : '要刪掉這一筆嗎？', ok: t ? '改成這樣' : '刪掉', danger: !t, mini: true,
      body: `<p class="ask-what">${esc(p.name)} ${K.mdw(r.date)} ${r.kind}<br><b>${r.at.slice(11)}</b>${t ? ` 改成 <b>${t}</b>` : ''}</p><fieldset class="f"><legend>原因</legend>${whys}</fieldset>`, input: showMore,
      save(f) { const w = readWhy(f); if (!w) return noWhy(f); const bad = t ? K.changePunch(r, t, w) : K.dropPunch(r, w); return bad ? ['why', bad] : null; } };
  },
  /** 先選誰、哪一天，再補 */
  punchNew(_, set = {}) {
    const people = K.crew(K.C.today, K.C.today).filter(p => p.status === '在職' && !p.free);
    return { title: '補打卡', ok: '下一步', body: `<fieldset class="f"><legend>誰</legend>${whoPick(people, set.who)}</fieldset><div class="f"><label for="f-d">哪一天</label>${dayLine('date', set.from || K.C.today)}</div>`,
      save(f) { const who = f.namedItem('who').value, d = f.namedItem('date').value; if (!who) return ['who', '還沒選是誰']; if (!d) return ['date', '還沒選日期']; if (d > K.C.today) return ['date', '還沒到那一天']; if (!K.month(K.ymIn(d))) return ['date', '只能補最近三個月']; if (K.locked(K.ymIn(d))) return ['date', K.LOCK]; return { ask: 'punchDay', id: `${who}|${d}` }; } };
  },
  punchDay(id) {
    const [who, date] = id.split('|'), p = K.person(who), x = K.day(p, date), many = x.recs.length > 2; let sure = false;
    const last = x.open && (!x.last || x.last.at < x.open.at) ? null : x.last, slots = many ? x.recs.map((r, i) => ['r' + i, r.kind, r]) : [['in', '上班', x.first], ['out', '下班', last]];
    const mates = K.crew(date, date).filter(q => q.id !== who && !q.free).map(q => [q, K.day(q, date)]).filter(([, y]) => y.recs.length), val = (f, k) => K.hm(f.namedItem(k).value);
    const chg = f => slots.filter(([k, , r]) => r && val(f, k) !== r.at.slice(11));
    const calc = f => { const t = slots.map(([k]) => val(f, k)); let n = 0; for (let i = 0; i + 1 < t.length; i += 2) if (t[i] && t[i + 1]) n += (Number(t[i + 1].slice(0, 2)) * 60 + Number(t[i + 1].slice(3)) - Number(t[i].slice(0, 2)) * 60 - Number(t[i].slice(3)) + 1440) % 1440; return n; };
    return { title: `${esc(p.name)} ${K.mdw(date)}`, ok: '存起來',
      body: `${['缺下班', '缺上班', '沒打卡'].includes(x.state) ? `<p class="warn">${icon('alert')}${{ 缺下班: '忘記打下班', 缺上班: '忘記打上班', 沒打卡: '沒打卡也沒請假' }[x.state]}</p>` : ''}
        <div class="half">${slots.map(([k, t, r]) => `<div class="f"><label for="f-${k}">${t}</label><input id="f-${k}" name="${k}" type="time" value="${r ? r.at.slice(11) : ''}"></div>`).join('')}</div><p class="hours" id="hours"></p>
        <fieldset class="f" id="why" hidden><legend>為什麼要改</legend>${whys}</fieldset>
        ${mates.length ? `<div class="f"><p class="lab">那天別人幾點，按了就填進去</p><ul class="mates">${mates.map(([q, y]) => `<li>${face(q.name)}<b>${esc(q.name)}</b>${many ? `<span>${y.first ? y.first.at.slice(11) : ''} 到 ${y.last ? y.last.at.slice(11) : ''}</span>` : [['in', y.first], ['out', y.last]].map(([k, r]) => r ? `<button type="button" class="chip" data-fill="${k}" data-v="${r.at.slice(11)}" aria-label="${k === 'in' ? '上班' : '下班'}填 ${r.at.slice(11)}">${r.at.slice(11)}</button>` : '').join('')}</li>`).join('')}</ul></div>` : ''}
        ${x.recs.length ? '' : link({ ask: 'off', set: { who, from: date }, label: '這天是請假', icon: 'leave' }, 'btn soft wide')}`,
      open(f) { this.input({ target: {} }, f); },
      input(e, f) { const n = calc(f); document.getElementById('hours').textContent = n ? `這天 ${K.long(K.paidMin(p, date, n))}` : ''; document.getElementById('why').hidden = !chg(f).length; showMore(e, f); },
      save(f) {
        const old = chg(f), w = old.length ? readWhy(f) : '', add = many ? {} : Object.fromEntries(slots.filter(([k, , r]) => !r && val(f, k)).map(([k]) => [k, val(f, k)]));
        if (!old.length && !Object.keys(add).length) return ['in', '沒有改到東西'];
        if (old.length && !w) return noWhy(f);
        for (const [k, , r] of old) { const t = val(f, k), bad = t ? K.checkPunch(r, t) : ''; if (bad) return [k, bad]; }
        if (Object.keys(add).length) { const bad = K.addPunch(who, date, add, sure); if (bad?.again) { sure = true; return ['out', bad.again.replace('再按一次', '再按一次存起來')]; } if (bad) return [add.in ? 'in' : 'out', bad]; }
        for (const [k, , r] of old) { const t = val(f, k); if (t) K.changePunch(r, t, w); else K.dropPunch(r, w); }
        return null;
      } };
  },
};
/** 選人：一個一個圓圈。all 是最前面多一個「全店」 */
export const whoPick = (people, now, all) => `<div class="picks">${all ? `<label><input type="radio" name="who" value="*" ${now === '*' ? 'checked' : ''}><span><span class="tile">${icon('store')}</span>全店</span></label>` : ''}${people.map(p => `<label><input type="radio" name="who" value="${p.id}" ${now === p.id ? 'checked' : ''}><span>${face(p.name, 'lg')}${esc(p.name)}</span></label>`).join('')}</div>`;
export const dayLine = (name, v, ahead) => { const t = K.C.today, o = K.addDay(t, ahead ? 1 : -1); return `<div class="line"><input id="f-${name === 'date' ? 'd' : name}" name="${name}" type="date" value="${v || ''}"><button type="button" class="chip" data-fill="${name}" data-v="${t}">今天</button><button type="button" class="chip" data-fill="${name}" data-v="${o}">${ahead ? '明天' : '昨天'}</button></div>`; };
export default { id: 'times', name: '打卡紀錄', icon: 'clock', src: 'punch', on: () => !!K.C, view, forms, cell: edit };
