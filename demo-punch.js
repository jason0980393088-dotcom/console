// 示範用的打卡：假的試算表，存在這台裝置。人名、時間、薪水都是編的。
// 收的名字和格式跟打卡後台（ADM_…）一樣，檢查也照它的規則，之後接真的才不用改畫面
import { ymOf, pad } from './ui.js';

const KEY = 'hub.mockPunch', now = new Date();
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, dt = s => new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
const plus = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); }, TODAY = iso(now), ymd = s => s.slice(0, 7).replace('-', '.');
const clock = () => { const d = new Date(); return `${iso(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const mins = at => dt(at) / 6e4 + Number(at.slice(11, 13)) * 60 + Number(at.slice(14, 16));
const last = ym => new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0).getDate();
/** 往回數第 n 個有開店的日子（週一公休） */
const back = n => { let d = TODAY; while (n > 0) { d = plus(d, -1); if (dt(d).getDay() !== 1) n--; } return d; };

const PEOPLE = [
  ['E01', '阿明', '內場', '月薪', 42000, 8, 1400, '2024-03-01'], ['E02', '小玉', '外場', '月薪', 38000, 8, 1260, '2025-01-06'], ['E03', '小雯', '內場', '月薪', 36000, 8, 1200, '2025-08-18'],
  ['E04', '阿德', '外場', '時薪', 210, '', '', '2026-02-10'], ['E05', '阿豪', '外場', '時薪', 200, '', '', '2026-06-02'], ['E06', '陳師傅', '師傅', '月薪', 55000, 6, 1800, '2023-09-01'],
  ['E07', '小潔', '外場', '時薪', 200, '', '', '2026-03-03'],
];
const START = { E01: [13, 50], E02: [13, 55], E03: [13, 52], E04: [17, 50], E05: [17, 45], E07: [17, 55] }, END = { E01: 22, E02: 22, E03: 21, E04: 21, E05: 21, E07: 21 };
function seed() {
  let n = 7; const rnd = k => { n = (n * 9301 + 49297) % 233280; return Math.floor(n / 233280 * k); };
  const people = PEOPLE.map(([id, name, role, type, pay, rest, each, start]) => ({ id, name, role, type, pay, rest, each, start, end: id === 'E07' ? plus(`${ymOf(now, 1).replace('.', '-')}-01`, -1) : '', status: id === 'E07' ? '離職' : '在職', free: id === 'E06', admin: '無', note: id === 'E03' ? '早上要接小孩' : '' }));
  const punches = [], offs = []; let no = 1;
  const punch = (who, date, kind, h, m) => punches.push({ id: 'P' + no++, who, date, kind, at: `${h > 23 ? plus(date, 1) : date} ${pad(h % 24)}:${pad(m)}` });
  const off = (who, date, kind, why = '', by = '') => offs.push({ key: 'K' + no++, who, date, kind, why, paid: ['店休', '颱風假', '喪假'].includes(kind), keep: false, by: by || people.find(p => p.id === who).name });
  const shop = back(5), miss = back(1), none = back(3), sick = back(9);
  for (const p of people) if (!p.end) off(p.id, shop, '店休', '', '老闆');
  off('E03', sick, '病假'); off('E01', back(7), '事假'); off('E02', back(2), '事假'); off('E06', back(6), '事假');
  for (const b of [2, 1]) { const ym = ymOf(now, b).replace('.', '-'); for (const [who, days] of [['E01', [4, 18]], ['E02', [8, 16]], ['E03', [5, 12]], ['E06', [13]]]) for (const k of days) { let d = `${ym}-${pad(k)}`; if (dt(d).getDay() === 1) d = plus(d, 1); if (!offs.some(o => o.who === who && o.date === d)) off(who, d, '事假'); } }
  for (let d = `${ymOf(now, 2).replace('.', '-')}-01`; d < TODAY; d = plus(d, 1)) {
    if (dt(d).getDay() === 1) continue;
    for (const p of people) {
      if (p.free || (p.end && d > p.end) || offs.some(o => o.who === p.id && o.date === d) || (p.id === 'E03' && d === none)) continue;
      if (p.type === '時薪' && ![[2, 4, 5, 6, 0], [3, 5, 6, 0], [2, 3, 6, 0]][p.id === 'E04' ? 0 : p.id === 'E05' ? 1 : 2].includes(dt(d).getDay())) { if (!(p.id === 'E04' && d === miss)) continue; }
      const [h, m] = START[p.id]; punch(p.id, d, '上班', h, Math.min(59, m + rnd(9)));
      if (p.id === 'E01' && d === back(4)) { punch(p.id, d, '下班', 16, 30); punch(p.id, d, '上班', 17, 32); }
      if (!(p.id === 'E04' && d === miss)) punch(p.id, d, '下班', END[p.id], 5 + rnd(50));
    }
  }
  const h = now.getHours(), t = (who, kind, ago) => { const x = new Date(now - ago * 6e4); if (iso(x) === TODAY) punches.push({ id: 'P' + no++, who, date: TODAY, kind, at: `${TODAY} ${pad(x.getHours())}:${pad(x.getMinutes())}` }); };
  if (h > 6) { t('E01', '上班', 212); t('E02', '上班', 124); t('E04', '上班', 91); t('E05', '上班', 355); t('E05', '下班', 65); }
  const L = ymOf(now, 1);
  return { v: 2, day: TODAY, no, people, punches, offs, raises: [], approved: { [ymOf(now, 2)]: 1, [L]: 1 }, settled: [ymOf(now, 2)], state: { [L]: { E01: '確認', E02: '確認', E04: '確認', E05: '確認', E06: '確認' } } };
}
const keep = m => { localStorage.setItem(KEY, JSON.stringify(m)); return m; };
function db() { let m = null; try { m = JSON.parse(localStorage.getItem(KEY)); } catch { /* 壞了就重來 */ } return m?.v === 2 && m.day === TODAY ? m : keep(seed()); }

/** 一個月的薪資。算法照月結的大原則，示範夠用就好，真的由後台算 */
function pay(m, ym) {
  const from = ym.replace('.', '-') + '-01', end = `${ym.replace('.', '-')}-${pad(last(ym))}`, done = ym < ymOf(now);
  return m.people.filter(p => p.type !== '不適用' && (!p.end || p.end >= from) && p.start <= end).map(p => {
    const raise = m.raises.find(r => r.id === p.id && r.from > ym.replace('.', '-')), base = raise?.pay ?? p.pay, rest = raise?.rest ?? p.rest, each = raise?.each ?? p.each;
    let days = 0, used = 0, min = 0, normal = 0, extra = 0, miss = 0, holiday = 0;
    for (let d = from; d <= end && d <= TODAY; d = plus(d, 1)) {
      const recs = m.punches.filter(r => r.who === p.id && r.date === d).sort((a, b) => a.at < b.at ? -1 : 1), o = m.offs.find(y => y.who === p.id && y.date === d); let open = '', t = 0;
      for (const r of recs) if (r.kind === '上班') open = r.at; else if (open) { const k = mins(r.at) - mins(open); t += p.type === '時薪' ? Math.floor(k / 10) * 10 : k; open = ''; }
      if (open && d < TODAY) miss++;
      min += t; normal += Math.min(t, 480); if (t > 480) extra += Math.min(t - 480, 120) / 60 * base * 4 / 3 + Math.max(0, t - 600) / 60 * base * 5 / 3;
      if (recs.length) days++; else if (o?.paid) holiday++; else if (o || dt(d).getDay() === 1) used++; else if (p.free) days++; else if (d < TODAY) used++;
    }
    const gap = p.type === '月薪' && rest !== '' ? rest - used : 0, adjust = p.type === '月薪' && done ? gap * (each || 0) : 0;
    return { id: p.id, days, min, rest: p.type === '月薪' ? rest : '', used: p.type === '月薪' ? used : '', base, adjust, pay: p.type === '月薪' ? base + adjust : Math.round(normal / 60 * base + extra), note: miss ? `有 ${miss} 天沒打下班，那天工時沒算進去` : !done ? '月底才算月休加減' : '', state: m.state[ym]?.[p.id] || '' };
  });
}
/** 記帳那邊「從打卡帶薪資」用的 */
export const payOf = ym => { const m = db(); return pay(m, ym).map(x => ({ name: m.people.find(p => p.id === x.id).name, type: m.people.find(p => p.id === x.id).type, amount: x.pay })); };

const who = (m, id) => { const p = m.people.find(x => x.id === id); if (!p) throw new Error('找不到這位員工'); return p; };
const rec = (m, id) => { const r = m.punches.find(x => x.id === id); if (!r) throw new Error('找不到這筆打卡紀錄（可能已被刪除，請重新整理）'); return r; };
const need = (v, text) => { if (!v) throw new Error(text); return v; };
const DO = {
  讀(m) {
    const list = [2, 1, 0].map(b => ymOf(now, b));
    return { today: TODAY, closed: [1], holidays: ['2027-01-01', '2026-12-25', '2026-10-10', '2026-11-28'], people: m.people, months: list.map(ym => ({ ym, punches: m.punches.filter(r => ymd(r.date) === ym), offs: m.offs.filter(o => ymd(o.date) === ym), settled: m.settled.includes(ym), pay: { approved: !!m.approved[ym], people: pay(m, ym) } })), later: [-1, -2, -3].map(b => ymOf(now, b)).map(ym => ({ ym, punches: [], offs: m.offs.filter(o => ymd(o.date) === ym), settled: false, pay: { approved: false, people: [] } })) };
  },
  ADM_補登打卡(m, b) {
    const p = who(m, b.員工ID), day = m.punches.filter(r => r.who === p.id && r.date === b.日期);
    if (b.上班 && day.some(r => r.kind === '上班')) throw new Error('已經有上班紀錄，要改時間請用「修改」。');
    const start = b.上班 || need(day.filter(r => r.kind === '上班').at(-1)?.at.slice(11), '還沒有上班紀錄，請先補登上班。');
    for (const [kind, t] of [['上班', b.上班], ['下班', b.下班]]) if (t) { const at = `${kind === '下班' && t <= start ? plus(b.日期, 1) : b.日期} ${t}`; if (at > clock()) throw new Error('補登的時間不能晚於現在。'); m.punches.push({ id: 'P' + m.no++, who: p.id, date: b.日期, kind, at }); }
    if (b.上班) m.offs = m.offs.filter(o => o.who !== p.id || o.date !== b.日期);
  },
  ADM_修改打卡(m, b) { need(b.原因, '請填寫修改原因'); const r = rec(m, b.紀錄ID), on = r.kind === '下班' && m.punches.filter(k => k.who === r.who && k.date === r.date && k.kind === '上班' && k.at <= r.at).map(k => k.at).sort().at(-1); r.at = `${on && b.時間 <= on.slice(11) ? plus(r.date, 1) : r.date} ${b.時間}`; },
  ADM_刪除打卡(m, b) { need(b.原因, '請填寫刪除原因'); const r = rec(m, b.紀錄ID); m.punches = m.punches.filter(x => x !== r); },
  ADM_新增請假(m, b) {
    const kind = b.類型 === '請假' ? b.假別 : b.類型, list = b.員工ID === '*' ? m.people.filter(p => p.status === '在職' && p.type !== '不適用') : [who(m, b.員工ID)]; let n = 0;
    for (let d = b.起日; d <= b.迄日; d = plus(d, 1)) for (const p of list) {
      const o = m.offs.find(x => x.who === p.id && x.date === d), came = m.punches.some(r => r.who === p.id && r.date === d);
      if (kind === '店休' ? came || o?.kind === '店休' : dt(d).getDay() === 1 || o || came && b.員工ID === '*') continue;
      if (o) m.offs = m.offs.filter(x => x !== o);
      m.offs.push({ key: 'K' + m.no++, who: p.id, date: d, kind, why: b.原因, paid: b.不扣薪 || ['店休', '颱風假', '喪假'].includes(kind), keep: b.不少休, by: '你' }); n++;
    }
    if (!n) throw new Error('沒有可登記的日期');
  },
  ADM_刪除請假(m, b) { const o = need(m.offs.find(x => x.key === b.鍵), '找不到這筆登記（可能已被刪除，請重新整理）'); m.offs = m.offs.filter(x => x !== o); },
  ADM_刪除整天店休(m, b) { m.offs = m.offs.filter(o => o.date !== b.日期 || o.kind !== b.假); },
  ADM_改不扣薪(m, b) { need(m.offs.find(x => x.key === b.鍵), '找不到這筆登記').paid = b.不扣; },
  ADM_儲存人員(m, b) {
    const next = { name: b.姓名, role: b.職位, admin: b.管理權限, type: b.薪制, free: b.打卡方式 === '免打卡', pay: Number(b.薪資金額), rest: b.應休天數 === '' ? '' : Number(b.應休天數), each: b.未休假日薪 === '' ? '' : Number(b.未休假日薪), start: b.到職日, end: b.離職日, status: b.在職狀態, note: b.備註 };
    if (!b.員工ID) { m.people.push({ id: 'E' + pad(m.people.length + 1), ...next }); return; }
    const p = who(m, b.員工ID);
    if (p.type === next.type && ['pay', 'rest', 'each'].some(k => p[k] !== next[k])) { need(b.調薪原因, '改了薪資，請寫調整原因'); if (b.調薪起 !== '全部') m.raises.push({ id: p.id, from: b.調薪起, pay: p.pay, rest: p.rest, each: p.each }); }
    Object.assign(p, next);
  },
  ADM_登記離職(m, b) { const p = who(m, b.員工ID); p.end = b.最後上班日; if (p.end < TODAY) p.status = '離職'; m.offs = m.offs.filter(o => o.who !== p.id || o.date <= p.end); },
  ADM_取消離職(m, b) { who(m, b.員工ID).end = ''; },
  ADM_幫同事確認薪資(m, b) { (m.state[ymd(b.年月 + '-')] ||= {})[b.員工ID] = '確認'; },
  ADM_幫同事登記要修改(m, b) { (m.state[ymd(b.年月 + '-')] ||= {})[b.員工ID] = '要修改'; },
  ADM_薪資改好了(m, b) { (m.state[ymd(b.年月 + '-')] ||= {})[b.員工ID] = '改好了'; },
};
export async function answer(fn, p, slow = 420) {
  await new Promise(r => setTimeout(r, slow));
  if (!DO[fn]) throw new Error('示範沒有這個動作：' + fn);
  const m = db(), j = structuredClone(DO[fn](m, p || {}) || {}); keep(m);
  return j;
}
