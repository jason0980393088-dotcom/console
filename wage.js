// 薪資：打卡和請假算出來的，這裡不能直接改金額。看大家確認了沒、幫忙按確認
import { esc, money, icon, link, face, region, stepper, mon, monYear, ymOf, ymAdd, small, empty } from './ui.js';
import * as K from './clock.js';
import { list } from './times.js';

const total = ym => K.month(ym).pay.people.reduce((t, x) => t + (x.pay || 0), 0);
export const wageMonth = st => { const l = list(), prev = ymAdd(ymOf(new Date()), -1); return l.includes(st?.month) ? st.month : l.includes(prev) && !K.locked(prev) ? prev : l.at(-1); };
const can = ym => K.month(ym).pay.approved && !K.locked(ym) && ym === ymAdd(ymOf(new Date()), -1);
/** 走到哪一步：算好、老闆看過、大家確認、匯款 */
function steps(ym) {
  const m = K.month(ym), left = m.pay.people.filter(x => x.state !== '確認').length, over = ym < ymOf(new Date()), at = m.settled ? 4 : m.pay.approved ? 2 : over ? 1 : 0;
  return `<ol class="steps">${[['算好', over ? '月底算好了' : '月底才會算完'], ['老闆確認', at > 1 ? '確認過了' : '5 號中午沒按就算確認'], ['大家確認', m.settled ? '都確認了' : at === 2 ? `還差 ${left} 個人` : '7 號中午沒按就算確認'], ['匯款', m.settled ? '結清了' : '大家確認完就傳清單']].map(([t, s], i) => `<li class="${i < at ? 'done' : i === at ? 'on' : ''}"><i>${i < at ? icon('check') : ''}</i><b>${t}</b><small>${s}</small></li>`).join('')}</ol>`;
}
const act = (ym, x) => {
  if (!can(ym)) return x.state === '確認' || K.locked(ym) ? `<span class="good">${icon('check')}確認了</span>` : '<span class="soft">還沒到確認</span>';
  if (x.state === '確認') return `<span class="good">${icon('check')}確認了</span>`;
  if (x.state === '改好了') return '<span class="soft">等老闆再看一次</span>';
  return link({ ask: x.state === '要修改' ? 'payDone' : 'payOne', id: `${ym}|${x.id}`, label: x.state === '要修改' ? '改好了' : '還沒確認', key: `y${x.id}` }, 'chip hot');
};
const cash = x => x.pay === null ? '還沒算出來' : money(x.pay);
export function table(ym, short) {
  const m = K.month(ym), all = [...m.pay.people].sort((a, b) => (a.state === '確認') - (b.state === '確認'));
  if (!all.length) return empty('這個月還沒有薪資。');
  const info = x => x.rest === '' ? `${money(x.base)} 一小時` : `底薪 ${money(x.base)}`;
  if (small()) return `<ul class="lines">${all.map(x => { const p = K.person(x.id); return `<li><div class="ln">${face(p.name)}<span class="l-t"><b>${esc(p.name)} ${cash(x)}</b><small>${x.days} 天，${info(x)}${x.adjust ? `，月休${x.adjust > 0 ? '加' : '扣'} ${money(Math.abs(x.adjust))}` : ''}</small></span>${act(ym, x)}</div></li>`; }).join('')}<li class="ln sum"><b>合計</b><span class="l-n">${money(total(ym))}</span></li></ul>`;
  return `<table class="t wages"><thead><tr><th scope="col">姓名</th><th scope="col">上班</th><th scope="col">工時</th>${short ? '' : '<th scope="col">月休</th>'}<th scope="col" class="n">底薪、時薪</th><th scope="col" class="n">月休加減</th><th scope="col" class="n">薪資</th><th scope="col">確認</th></tr></thead><tbody>${all.map(x => { const p = K.person(x.id); return `<tr><th scope="row"><span class="col-h">${face(p.name)}<span>${esc(p.name)}${x.note ? `<small class="${/沒有下班|沒打下班/.test(x.note) ? 'bad' : ''}">${esc(x.note)}</small>` : ''}</span></span></th><td>${x.days} 天</td><td>${x.min ? K.span(x.min) : ''}</td>${short ? '' : `<td>${x.rest === '' ? '' : `${x.used}／${x.rest}`}</td>`}<td class="n">${money(x.base)}</td><td class="n ${x.adjust < 0 ? 'bad' : x.adjust > 0 ? 'good' : ''}">${x.adjust ? `${x.adjust > 0 ? '+' : ''}${money(x.adjust)}` : ''}</td><td class="n"><b>${cash(x)}</b></td><td class="act">${act(ym, x)}</td></tr>`; }).join('')}<tr class="sum"><th scope="row">合計</th><td></td><td></td>${short ? '' : '<td></td>'}<td></td><td></td><td class="n">${money(total(ym))}</td><td></td></tr></tbody></table>`;
}
function view(d, st) {
  const ym = wageMonth(st);
  return { title: `${monYear(ym)}薪資`, tool: stepper(list(), ym), acts: link({ go: 'pl', set: { month: ym }, label: '去記帳看這個月', icon: 'book' }, 'btn soft'),
    body: `<div class="sheet">${region({ cls: 'w12', ic: 'wallet', key: 'wage-step', title: '走到哪一步', body: steps(ym) })}${region({ cls: 'w12', ic: 'people', key: 'wage-full', title: `${K.month(ym).pay.people.length} 個人`, right: `<b>${money(total(ym))}</b>`, body: table(ym) })}</div><p class="note under">金額是打卡和請假算出來的。要改金額，就去改那天的打卡、請假，或那個人的薪水。</p>` };
}
const at = id => { const [ym, pid] = id.split('|'); return { ym, pid, p: K.person(pid), x: K.month(ym).pay.people.find(y => y.id === pid) }; };
const forms = {
  payOne(id) {
    const { ym, pid, p, x } = at(id);
    return { title: `${esc(p.name)}的 ${mon(ym)} 月薪資`, body: `<p class="big-pay">${cash(x)}</p><p class="note mid">上班 ${x.days} 天${x.min ? `，${K.long(x.min)}` : ''}${x.adjust ? `，月休${x.adjust > 0 ? '加' : '扣'} ${money(Math.abs(x.adjust))}` : ''}</p>${(x.more || []).map(t => `<p class="note">${esc(t)}</p>`).join('')}<div class="choose">${[['確認', 'check', '幫他確認', '他說沒問題，你幫他按'], ['要修改', 'pen', '他說要改', '先記下來，改好再送給老闆']].map(([v, ic, t, s], i) => `<button type="button" class="big-act ${i ? '' : 'hot'}" value="act" data-act="${v}"><span class="ic">${icon(ic)}</span><b>${t}</b><small>${s}</small></button>`).join('')}</div><p class="note">幫他確認會傳 LINE 給你和老闆。</p>`, act: v => K.payStep(ym, pid, v, '他說要修改') };
  },
  payDone(id) { const { ym, pid, p, x } = at(id); return { title: '改好了嗎？', ok: '改好了，傳給老闆', mini: true, body: `<p class="ask-what">${esc(p.name)} ${mon(ym)} 月<br><b>${cash(x)}</b></p>${x.want ? `<p class="note want">他說：${esc(x.want)}</p>` : ''}<p class="note">先把打卡、請假改對，再按這個。老闆會收到 LINE 重新看一次。</p>`, save() { K.payStep(ym, pid, '改好了'); return null; } }; },
};
export default { id: 'wage', name: '薪資', icon: 'wallet', src: 'punch', on: () => !!K.C, view, forms };
