// 請假：月曆點哪天就登記哪天，名字點了可以刪。登記和刪除，打卡的後台會傳 LINE
import { esc, icon, link, face, region, stepper, monYear, mon, empty } from './ui.js';
import * as K from './clock.js';
import { list, shutBadge, acts, whoPick, dayLine } from './times.js';

const PIC = { 事假: 'leave', 病假: 'heart', 喪假: 'leaf', 其他: 'more', 店休: 'store', 颱風假: 'wind' };
const LINE = '存了會傳 LINE 給你和老闆。半夜的話，早上 7 點才傳。';
export const offTag = o => `<span class="tag">${icon(PIC[o.kind] || 'leave')}${esc(o.kind)}${o.kind === '病假' && o.paid ? '，不扣薪' : ''}</span>`;
const by = x => [x.o.why, x.who === '*' ? `${x.list.length} 個人` : '', x.o.by ? (x.o.by === x.name ? '自己請的' : `${x.o.by}登記的`) : ''].filter(Boolean).join('，');

/** 一個月一張，格子裡是誰請假 */
export function calendar(ym) {
  const m = K.month(ym), [y, mo] = ym.split('.').map(Number), first = new Date(y, mo - 1, 1).getDay(), n = new Date(y, mo, 0).getDate(), all = K.offList(ym), lock = m.settled;
  return `<div class="month">${[...'日一二三四五六'].map(w => `<span class="w">${w}</span>`).join('')}${'<span class="d out"></span>'.repeat(first)}${Array.from({ length: n }, (_, i) => {
    const d = `${ym.replace('.', '-')}-${String(i + 1).padStart(2, '0')}`, own = all.filter(x => x.date === d), shut = K.C.closed.includes(K.toDate(d).getDay()), fest = K.C.holidays.includes(d);
    return `<div class="d ${shut ? 'shut' : ''} ${d === K.C.today ? 'now' : ''}">${lock ? '' : `<button class="d-add" data-ask="off" data-set="${esc(JSON.stringify({ from: d }))}" data-key="d${d}" aria-label="${K.mdw(d)} 登記請假"></button>`}<span class="d-n">${i + 1}${shut ? '<small>公休</small>' : fest ? '<small>國定</small>' : ''}</span>${own.map(x => `<button class="d-t ${x.o.paid ? 'paid' : ''}" data-ask="offOne" data-id="${esc(x.id)}" data-key="o${esc(x.id)}" aria-label="${esc(x.name)} ${esc(x.o.kind)}，按了打開"><b>${esc(x.name)}</b><span>${esc(x.o.kind)}</span></button>`).join('')}</div>`;
  }).join('')}${'<span class="d out"></span>'.repeat((7 - (first + n) % 7) % 7)}</div>`;
}
export const offLines = ym => { const l = K.offList(ym); return l.length ? `<ul class="lines">${l.map(x => `<li><button class="ln" data-ask="offOne" data-id="${esc(x.id)}" data-key="l${esc(x.id)}">${x.who === '*' ? `<span class="tile sm">${icon('store')}</span>` : face(x.name)}<span class="l-t"><b>${K.mdw(x.date)} ${esc(x.name)}</b><small>${esc([x.o.kind + (x.o.kind === '病假' && x.o.paid ? '不扣薪' : ''), by(x)].filter(Boolean).join('，'))}</small></span>${icon(K.locked(ym) ? 'lock' : 'next')}</button></li>`).join('')}</ul>` : empty('這個月還沒有人請假。'); };
/** 月薪的人這個月休了幾天，公休也算在裡面 */
const used = ym => { const l = K.month(ym).pay.people.filter(x => x.rest !== ''); return `<ul class="rests">${l.map(x => { const p = K.person(x.id), left = x.rest - x.used; return `<li>${face(p.name)}<b>${esc(p.name)}</b><span class="s-b"><i style="--w:${Math.min(1, x.used / (x.rest || 1)).toFixed(2)}"></i></span><span class="r-n ${left < 0 ? 'bad' : ''}">${x.used}／${x.rest} 天<small>${left > 0 ? `還有 ${left} 天` : left < 0 ? `多休 ${-left} 天` : '休滿了'}</small></span></li>`; }).join('')}</ul>`; };

function view(d, st) {
  const now = list().at(-1), ym = K.month(st.month) ? st.month : now, later = ym > now, all = K.offList(ym);
  return { title: `${monYear(ym)}的請假`, tool: stepper(K.allMonths().map(m => m.ym).sort(), ym) + shutBadge(ym), acts: acts(),
    body: `<div class="sheet"><div class="col w8">${region({ ic: 'leave', key: 'leave-cal', title: K.locked(ym) ? '請假月曆' : '點日期就能登記', body: calendar(ym) })}${later ? '' : region({ cls: 'fit', ic: 'repeat', key: 'leave-used', title: '月休用了幾天，公休也算', body: used(ym) })}</div>
      ${region({ cls: 'w4', ic: 'people', key: 'leave-list', title: `請假 ${all.length} 筆`, body: offLines(ym) })}</div>` };
}
const forms = {
  off(_, set = {}) {
    const people = K.crew(K.C.today, K.C.today).filter(p => p.status === '在職');
    return { title: '登記請假', ok: '登記，傳 LINE', body: `<fieldset class="f"><legend>誰</legend>${whoPick(people, set.who, true)}</fieldset>
        <fieldset class="f"><legend>哪一種</legend><div class="picks">${K.OFFS.map(k => `<label><input type="radio" name="kind" value="${k}"><span><span class="tile">${icon(PIC[k])}</span>${k}</span></label>`).join('')}</div></fieldset>
        <label class="tick" id="t-paid" hidden><input type="checkbox" name="paid"><span>不扣薪，也不算月休</span></label><label class="tick" id="t-keep" hidden><input type="checkbox" name="keep"><span>下個月不用少休<small>沒勾的話，月薪的人下個月少休一天</small></span></label>
        <div class="f" id="t-why" hidden><label for="f-why">原因</label><input id="f-why" name="why" autocomplete="off" maxlength="40"></div>
        <div class="f"><label for="f-from">從哪一天</label>${dayLine('from', set.from || K.C.today, true)}</div><div class="f"><label for="f-to">到哪一天</label><input id="f-to" name="to" type="date" value="${set.from || K.C.today}"></div><p class="note">${LINE}</p>`,
      input(e, f) {
        const k = f.namedItem('kind').value, show = (id, on) => { document.getElementById(id).hidden = !on; };
        show('t-paid', k === '病假'); show('t-keep', k === '店休'); show('t-why', k === '其他');
        if (e.target.name === 'kind' && ['店休', '颱風假'].includes(k) && !f.namedItem('who').value) f.namedItem('who').value = '*';
        if (e.target.name === 'from' && f.namedItem('to').value !== e.target.value && (f.namedItem('to').value < e.target.value || !this.long)) f.namedItem('to').value = e.target.value;
        if (e.target.name === 'to') this.long = true;
      },
      save(f) { const v = k => f.namedItem(k).value; return K.addOff({ who: v('who'), kind: v('kind'), from: v('from'), to: v('to'), why: v('kind') === '其他' ? v('why').trim() : '', paid: v('kind') === '病假' && f.namedItem('paid').checked, keep: f.namedItem('keep').checked }); } };
  },
  offOne(id) {
    const x = K.findOff(id); if (!x) return { title: '找不到了', body: '<p class="note">這筆可能剛被刪掉。</p>' };
    const lock = K.locked(K.ymIn(x.date));
    return { title: `${esc(x.name)} ${K.mdw(x.date)}`, body: `<div class="one-off">${offTag(x.o)}<p>${esc(by(x))}</p></div>${lock ? `<p class="lock">${icon('lock')}${K.LOCK}</p>` : `${x.o.kind === '病假' ? `<button type="button" class="btn soft wide" value="act" data-act="paid">${x.o.paid ? '改回一般病假，算月休' : '改成不扣薪，不算月休'}</button>` : ''}`}`,
      act: () => K.setPaid(x.o, !x.o.paid), drop: lock ? null : { label: '刪掉這個假', ask: 'dropOff', id } };
  },
  dropOff(id) { const x = K.findOff(id); return { title: '要刪掉這個假嗎？', ok: '刪掉，傳 LINE', danger: true, back: { ask: 'offOne', id }, body: `<p class="ask-what">${esc(x.name)} ${K.mdw(x.date)} ${esc(x.o.kind)}</p><p class="note">${x.who === '*' ? `${x.list.length} 個人的一起刪掉。` : ''}會傳 LINE 給你和老闆。</p>`, save() { const bad = K.dropOff(x); return bad ? ['', bad] : null; } }; },
};
export default { id: 'leave', name: '請假', icon: 'leave', src: 'punch', on: () => !!K.C, view, forms };
