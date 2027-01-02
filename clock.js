// 打卡的資料：誰幾點上下班、請假、員工、薪資。改了先變畫面，背後排隊送給打卡的後台去存（跟記帳同一條隊伍，在 ledger.js）。
// 規則都在打卡的後台（ADM_ 開頭那些），這裡送的名字和格式跟它一樣，不另外發明。薪資一律由後台算，這裡不算。
import { DEMO, pad, mon, week } from './ui.js';
import { run } from './ledger.js';

/** 現在的資料。還沒接上打卡的後台就是 null */
export let C = null;
export const use = d => { C = d?.clock || null; };

// ───────── 連線 ─────────
// 打卡的網址和這台裝置的代碼存在這台裝置，不寫進程式（程式碼是公開的）。代碼要先用個人密碼登記過，後台才認
const KEY = 'hub.punch'; // { url, d, who }
export const door = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
export const keepDoor = p => localStorage.setItem(KEY, JSON.stringify(p));
export const paired = () => DEMO || !!(door()?.url && door()?.d);
export const newDevice = () => 'D' + Date.now().toString(36) + [...crypto.getRandomValues(new Uint8Array(14))].map(n => (n % 36).toString(36)).join('');
/** 貼上的打卡網址 → { url, d }。iPhone 專屬網址帶的裝置代碼（d）要留著，後台才認得人 */
export function readUrl(text) {
  let u;
  try { u = new URL(String(text).trim()); } catch { return null; }
  if (u.origin !== 'https://script.google.com' || !/^\/(a\/[^/]+\/)?macros\/(u\/\d+\/)?s\/[\w-]+\/exec$/.test(u.pathname)) return null;
  const d = u.searchParams.get('d') || '';
  return { url: u.origin + u.pathname, d: /^D[0-9a-z]{6,40}$/.test(d) ? d : '' };
}
/** 跟打卡的後台說話。gone：後台不認得這台裝置 */
export async function post({ url, d }, fn, p) {
  let j;
  try {
    const r = await fetch(url + '?hub=1', { method: 'POST', body: JSON.stringify({ d, fn, p }), signal: AbortSignal.timeout(90000) });
    if (!r.ok) throw new Error('打卡後台回應 ' + r.status);
    j = await r.json();
  } catch (e) {
    throw new Error(e.name === 'TimeoutError' ? '打卡後台太久沒回應' : e instanceof TypeError ? '連不到打卡後台，看一下網路' : e instanceof SyntaxError ? '打卡後台回的東西看不懂，網址可能貼錯了' : e.message);
  }
  if (!j.ok) throw Object.assign(new Error(j.訊息 || '打卡後台回報錯誤'), { gone: /^這台裝置沒有後台權限/.test(j.訊息) });
  return j;
}
export const call = async (fn, p) => {
  if (DEMO) return (await import('./demo-punch.js')).answer(fn, p);
  if (!paired()) throw new Error('還沒連上打卡');
  return post(door(), fn, p);
};

// ───────── 日期、時間 ─────────
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toDate = s => new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
export const addDay = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); };
export const ymIn = s => s.slice(0, 7).replace('-', '.');
export const md = s => `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}`;
export const mdw = s => `${md(s)}（${week(toDate(s))}）`;
/** 打進來的時間 → 22:10。2210、22:10、22.10、930 都可以，不對就回 '' */
export function hm(text) {
  const m = String(text ?? '').normalize('NFKC').trim().match(/^(\d{1,2})[:.：]?(\d{2})$/);
  return m && m[1] < 24 && m[2] < 60 ? `${pad(Number(m[1]))}:${m[2]}` : '';
}
const mins = at => toDate(at) / 6e4 + Number(at.slice(11, 13)) * 60 + Number(at.slice(14, 16));
export const span = n => `${Math.floor(n / 60)}:${pad(n % 60)}`;
export const long = n => `${Math.floor(n / 60)} 小時${n % 60 ? ` ${n % 60} 分` : ''}`;
export const nowAt = () => { const d = new Date(); return `${ymd(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

// ───────── 查 ─────────
export const person = id => C.people.find(p => p.id === id);
export const nameOf = id => person(id)?.name || '';
/** 最近三個月，加上之後三個月（只有先排好的假） */
export const allMonths = () => [...C.months, ...(C.later || [])];
export const month = ym => allMonths().find(m => m.ym === ym);
/** 要打卡、要算薪水的人（老闆不列）。離職的只在他還在的那段日子出現 */
export const crew = (from, to) => C.people.filter(p => p.type !== '不適用' && (p.status !== '離職' || (p.end && p.end >= from)) && (!p.start || p.start <= to));
export const hired = (p, date) => (!p.start || p.start <= date) && (!p.end || date <= p.end);
const ROUND = '2026-12-01'; // 這天起時薪的人每一段不滿 10 分鐘不算（跟後台一樣）
export const paidMin = (p, date, n) => p.type === '時薪' && date >= ROUND ? Math.floor(n / 10) * 10 : n;
/** 某個人某一天：打卡、工時、請假，還有「這天算什麼」 */
export function day(p, date) {
  const m = month(ymIn(date)), recs = (m?.punches || []).filter(r => r.who === p.id && r.date === date).sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0), off = (m?.offs || []).find(o => o.who === p.id && o.date === date);
  let open = null, min = 0, orphan = false;
  for (const r of recs) {
    if (r.kind === '上班') open = r;
    else if (open) { const n = Math.max(0, mins(r.at) - mins(open.at)); min += paidMin(p, date, n); open = null; }
    else orphan = true;
  }
  const first = recs.find(r => r.kind === '上班'), last = [...recs].reverse().find(r => r.kind === '下班'), still = open && mins(nowAt()) - mins(open.at) < 16 * 60;
  const shut = C.closed.includes(toDate(date).getDay()), today = date === C.today;
  const state = recs.length ? open ? still ? '在班' : '缺下班' : orphan ? '缺上班' : '正常' : !hired(p, date) ? '' : off ? off.kind : shut ? '公休' : date > C.today ? '' : p.free ? '免打卡' : p.type === '時薪' ? '休息' : today ? '還沒到' : '沒打卡';
  return { date, recs, off, open, min, first, last, state, shut, today };
}
export const locked = ym => !!month(ym)?.settled;
export const LOCK = '這個月的薪資已經結清，不能改';
/** 要處理的：忘記打下班、忘記打上班、最近兩週沒打卡也沒請假 */
export function gaps() {
  const out = [], near = addDay(C.today, -14);
  for (const m of C.months) {
    if (m.settled) continue;
    for (const p of crew(m.ym.replace('.', '-') + '-01', C.today)) {
      if (p.free) continue;
      for (let d = m.ym.replace('.', '-') + '-01'; ymIn(d) === m.ym && d < C.today; d = addDay(d, 1)) {
        const x = day(p, d);
        if (x.state === '缺下班' || x.state === '缺上班' || x.state === '沒打卡' && d >= near) out.push({ who: p.id, name: p.name, date: d, state: x.state, x });
      }
    }
  }
  return out.sort((a, b) => a.date < b.date ? 1 : -1);
}

// ───────── 改打卡 ─────────
let tmp = 0;
const wait = '剛存好，等一下再改';
const same = (r, who, date, kind, at) => r.who === who && r.date === date && r.kind === kind && r.at === at;
const look = (who, date, kind, at) => month(ymIn(date))?.punches.find(r => same(r, who, date, kind, at));
const lookOff = o => month(ymIn(o.date))?.offs.find(y => y.who === o.who && y.date === o.date && y.kind === o.kind);
/** 剛存好的那筆還不知道編號（後台存完不會說），送出去之前自己去查 */
const fresh = async (date, list, f) => { const t = (await call('讀', { 月: date.slice(0, 7) })).months.find(x => x.ym === ymIn(date))?.[list].find(f); if (!t) throw new Error('找不到這筆，可能剛被改過'); return t; };
const idOf = async (r, at) => r.tmp ? (await fresh(r.date, 'punches', k => same(k, r.who, r.date, r.kind, at))).id : r.id;
const keyOf = async o => o.tmp ? (await fresh(o.date, 'offs', y => y.who === o.who && y.date === o.date && y.kind === o.kind)).key : o.key;
/** 補打卡，上班下班可以一次填。who 是員工編號，times：{ in, out }，沒填的不補 */
export function addPunch(who, date, times, sure) {
  const p = person(who), m = month(ymIn(date)), x = day(p, date), add = [];
  if (!m) return '這個月還沒有資料';
  if (m.settled) return LOCK;
  if (date > C.today) return '還沒到那一天';
  if (times.in) {
    const at = `${date} ${times.in}`;
    if (x.first) return `那天已經有上班 ${x.first.at.slice(11)}`;
    if (x.last && at >= x.last.at) return `上班要早於下班 ${x.last.at.slice(11)}`;
    add.push({ kind: '上班', at });
  }
  if (times.out) {
    const start = times.in || x.open?.at.slice(11) || '';
    if (!start) return x.last ? `那天已經有下班 ${x.last.at.slice(11)}` : '先填上班時間';
    add.push({ kind: '下班', at: `${times.out <= start ? addDay(date, 1) : date} ${times.out}` });
  }
  if (!add.length) return '還沒填時間';
  if (add.some(a => a.at > nowAt())) return '時間還沒到，不能先填';
  const a = add.find(k => k.kind === '上班')?.at || x.open?.at, b = add.find(k => k.kind === '下班')?.at, n = a && b ? paidMin(p, date, mins(b) - mins(a)) : 0;
  if (n > 720 && !sure) return { again: `這樣是 ${long(n)}，時間對嗎？對的話再按一次` };
  const made = add.map(k => ({ id: 'tmp' + tmp++, tmp: true, who, date, ...k })), gone = times.in ? m.offs.filter(o => o.who === who && o.date === date) : [], say = add.map(k => `${k.kind} ${k.at.slice(11)}`).join('、');
  run({
    src: 'punch', key: who + date, name: `${p.name} ${md(date)} ${say}${n ? `，${long(n)}` : ''}${gone.length ? `，那天的${gone[0].kind}取消了` : ''}`, did: '補好了', not: '沒補到',
    landed: () => add.every(k => look(who, date, k.kind, k.at)), again: () => addPunch(who, date, times, true),
    undo: gone.length ? null : () => { const r = add.map(k => look(who, date, k.kind, k.at)); if (r.some(y => !y)) return '找不到這筆，可能剛被改過'; [...r].reverse().forEach(y => dropPunch(y, '剛補錯了')); return ''; },
    apply() { m.punches.push(...made); m.offs = m.offs.filter(o => !gone.includes(o)); }, back() { m.punches = m.punches.filter(r => !made.includes(r)); m.offs.push(...gone); },
    send: () => call('ADM_補登打卡', { 員工ID: who, 日期: date, 上班: times.in || '', 下班: times.out || '', 原因: '' }),
  });
  return '';
}
const at = (r, time) => { // 下班比上班早，就是隔天凌晨
  const before = r.kind === '下班' && month(ymIn(r.date)).punches.filter(k => k.who === r.who && k.date === r.date && k.kind === '上班' && k.at <= r.at).map(k => k.at).sort().at(-1);
  return `${before && time <= before.slice(11) ? addDay(r.date, 1) : r.date} ${time}`;
};
export function checkPunch(r, time) {
  if (locked(ymIn(r.date))) return LOCK;
  const next = at(r, time), others = month(ymIn(r.date)).punches.filter(k => k.who === r.who && k.date === r.date && k !== r);
  const end = r.kind === '上班' && others.filter(k => k.kind === '下班' && k.at >= r.at).map(k => k.at).sort()[0];
  if (end && next >= end) return `上班要早於下班 ${end.slice(11)}`;
  return next > nowAt() ? '時間還沒到，不能先填' : '';
}
/** 改一筆打卡的時間。後台規定要寫原因 */
export function changePunch(r, time, why) {
  const bad = checkPunch(r, time);
  if (bad) return bad;
  const was = r.at, next = at(r, time);
  if (was === next) return '';
  run({
    src: 'punch', key: r.who + r.date, name: `${nameOf(r.who)} ${md(r.date)} ${r.kind} ${was.slice(11)} 改成 ${time}`, did: '改好了', landed: () => !!look(r.who, r.date, r.kind, next),
    again: () => { const t = look(r.who, r.date, r.kind, was); return t ? changePunch(t, time, why) : '找不到這筆，可能剛被改過'; }, undo: () => { const t = look(r.who, r.date, r.kind, next); return t ? changePunch(t, was.slice(11), '改錯了，改回來') : '找不到這筆，可能剛被改過'; },
    apply() { r.at = next; }, back() { r.at = was; }, send: async () => call('ADM_修改打卡', { 紀錄ID: await idOf(r, was), 時間: time, 原因: why }),
  });
  return '';
}
export function dropPunch(r, why) {
  const m = month(ymIn(r.date)), was = r.at;
  if (m.settled) return LOCK;
  run({
    src: 'punch', key: r.who + r.date, name: `${nameOf(r.who)} ${md(r.date)} ${r.kind} ${r.at.slice(11)}`, did: '刪掉了', not: '沒刪到', landed: () => !look(r.who, r.date, r.kind, r.at), again: () => { const t = look(r.who, r.date, r.kind, r.at); return t ? dropPunch(t, why) : '這筆已經不在了'; },
    apply() { m.punches = m.punches.filter(k => k !== r); }, back() { m.punches.push(r); }, send: async () => call('ADM_刪除打卡', { 紀錄ID: await idOf(r, was), 原因: why }),
  });
  return '';
}

// ───────── 請假 ─────────
export const OFFS = ['事假', '病假', '喪假', '其他', '店休', '颱風假'];
const WHOLE = ['店休', '颱風假'];
/** 登記請假。who 是 '*' 就是全店。會跳過公休、那天已經請假的、店休那天有來上班的；店休會蓋掉原本的假 */
export function addOff({ who, kind, from, to, why = '', paid, keep }) {
  if (!who) return ['who', '還沒選是誰'];
  if (!kind) return ['kind', '還沒選哪一種'];
  if (!from) return ['from', '還沒選日期'];
  to = to || from;
  if (to < from) return ['to', '結束的日子比開始早'];
  if (addDay(from, 31) < to) return ['to', '一次最多 31 天'];
  if (kind === '其他' && !why) return ['why', '選「其他」要寫原因'];
  const people = who === '*' ? crew(from, to).filter(p => p.status === '在職') : [person(who)], fresh = [], gone = [], skip = [];
  for (let d = from; d <= to; d = addDay(d, 1)) {
    if (locked(ymIn(d))) return ['from', LOCK];
    for (const p of people) {
      if (!hired(p, d)) continue;
      const x = day(p, d);
      if (kind !== '店休' && x.shut) skip.push(`${md(d)} 公休`);
      else if (kind === '店休' ? x.recs.length : who === '*' && x.recs.length) skip.push(`${p.name}那天有上班`);
      else if (x.off && (kind !== '店休' || x.off.kind === '店休')) skip.push(`${p.name} ${md(d)} 已經有${x.off.kind}`);
      else { if (x.off) gone.push(x.off); fresh.push({ key: 'tmp' + tmp++, tmp: true, who: p.id, date: d, kind, why, paid: !!paid || kind === '店休' || kind === '颱風假' || kind === '喪假', keep: !!keep, by: '' }); }
    }
  }
  if (!fresh.length) return ['from', `沒有可以登記的：${[...new Set(skip)].slice(0, 3).join('、')}`];
  const put = (k, list) => list.forEach(o => { const m = month(ymIn(o.date)); if (!m) return; m.offs = k > 0 ? [...m.offs, o] : m.offs.filter(y => y !== o); });
  const range = from === to ? mdw(from) : `${md(from)} 到 ${md(to)}`;
  run({
    src: 'punch', key: 'off' + from, name: `${who === '*' ? '全店' : nameOf(who)} ${range} ${kind}`, did: '登記好了，LINE 會通知', not: '沒登記到', landed: () => fresh.every(o => month(ymIn(o.date))?.offs.some(y => y.who === o.who && y.date === o.date && y.kind === kind)), again: () => { const b = addOff({ who, kind, from, to, why, paid, keep }); return b ? b[1] : ''; },
    apply() { put(-1, gone); put(1, fresh); }, back() { put(-1, fresh); put(1, gone); },
    send: () => call('ADM_新增請假', { 員工ID: who, 起日: from, 迄日: to, 類型: WHOLE.includes(kind) ? kind : '請假', 假別: WHOLE.includes(kind) ? '' : kind, 不扣薪: kind === '病假' && !!paid, 不少休: kind === '店休' && !!keep, 原因: why }),
  });
  return null;
}
/** 同一天全店一起的店休、颱風假，當成一筆 */
export function offList(ym) {
  const list = month(ym)?.offs || [], out = [], seen = new Set();
  for (const o of [...list].sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0)) {
    const all = WHOLE.includes(o.kind) ? list.filter(y => y.date === o.date && y.kind === o.kind) : [];
    if (all.length < 2) { out.push({ id: o.key, date: o.date, who: o.who, name: nameOf(o.who), list: [o], o }); continue; }
    const k = o.date + o.kind; if (!seen.has(k)) { seen.add(k); out.push({ id: '*' + k, date: o.date, who: '*', name: '全店', list: all, o }); }
  }
  return out;
}
export const findOff = id => allMonths().flatMap(m => offList(m.ym)).find(x => x.id === id) || allMonths().flatMap(m => m.offs).filter(o => o.key === id).map(o => ({ id, date: o.date, who: o.who, name: nameOf(o.who), list: [o], o }))[0];
export function dropOff(x) {
  const m = month(ymIn(x.date));
  if (m.settled) return LOCK;
  run({
    src: 'punch', key: 'off' + x.date, name: `${x.name} ${mdw(x.date)} ${x.o.kind}`, did: '刪掉了，LINE 會通知', not: '沒刪到', landed: () => !x.list.some(lookOff), again: () => x.list.some(lookOff) ? dropOff({ ...x, list: x.list.map(lookOff).filter(Boolean) }) : '這筆已經不在了',
    apply() { m.offs = m.offs.filter(o => !x.list.includes(o)); }, back() { m.offs.push(...x.list); }, send: async () => x.who === '*' ? call('ADM_刪除整天店休', { 日期: x.date, 假: x.o.kind, 原因: '' }) : call('ADM_刪除請假', { 鍵: await keyOf(x.o), 原因: '' }),
  });
  return '';
}
/** 病假算不算月休：paid 是不扣薪、不算月休 */
export function setPaid(o, paid) {
  if (locked(ymIn(o.date))) return LOCK;
  run({ src: 'punch', key: 'off' + o.date, name: `${nameOf(o.who)} ${md(o.date)} 病假${paid ? '不扣薪' : '照一般算'}`, did: '改好了', landed: () => !!lookOff(o)?.paid === paid, undo: () => setPaid(lookOff(o) || o, !paid), again: () => setPaid(lookOff(o) || o, paid), apply() { o.paid = paid; }, back() { o.paid = !paid; }, send: async () => call('ADM_改不扣薪', { 鍵: await keyOf(o), 不扣: paid }) });
  return '';
}

// ───────── 員工 ─────────
/** 後台一次要收整個人的資料。手機、銀行帳號、密碼不經過這裡 */
const full = p => ({ 姓名: p.name, 職位: p.role, 管理權限: p.admin || '無', 薪制: p.type, 打卡方式: p.free ? '免打卡' : '需打卡', 薪資金額: p.pay ?? '', 應休天數: p.rest ?? '', 未休假日薪: p.each ?? '', 到職日: p.start || '', 離職日: p.end || '', 在職狀態: p.status, 預設班別: p.shift || '', 備註: p.note || '' });
export const isPay = patch => ['pay', 'rest', 'each'].some(k => k in patch);
export function savePerson(id, patch, raise) {
  const p = person(id), next = { ...p, ...patch };
  if (id.startsWith('tmp')) return wait;
  if (!next.name) return '名字要填';
  if (C.people.some(q => q.id !== id && q.name === next.name && q.status !== '離職')) return `已經有一個${next.name}了`;
  if (next.type === '時薪' && !(next.pay > 0 && next.pay < 1000)) return '時薪的金額不對';
  if (next.type === '月薪' && next.pay < 1000) return '月薪的金額不對';
  if (next.rest !== '' && next.rest > 31) return '月休不可能超過 31 天';
  const was = { ...p };
  if (Object.keys(patch).every(k => was[k] === patch[k])) return '';
  run({
    src: 'punch', key: 'p' + id, name: next.name + (raise && raise.from !== '全部' ? `，${mon(raise.from.replace('-', '.'))} 月開始算` : ''), did: '改好了', landed: () => { const q = person(id); return !!q && Object.keys(patch).every(k => q[k] === patch[k]); }, again: () => savePerson(id, patch, raise),
    undo: raise ? null : () => savePerson(id, Object.fromEntries(Object.keys(patch).map(k => [k, was[k]]))),
    apply() { Object.assign(p, patch); }, back() { Object.assign(p, was); }, send: () => call('ADM_儲存人員', { 員工ID: id, ...full(next), ...(raise ? { 調薪起: raise.from, 調薪原因: raise.why } : {}) }),
  });
  return '';
}
export function addPerson(x) {
  if (!x.name) return ['name', '名字要填'];
  if (C.people.some(q => q.name === x.name && q.status !== '離職')) return ['name', `已經有一個${x.name}了`];
  if (!(x.pay > 0) || x.type === '時薪' && x.pay >= 1000 || x.type === '月薪' && x.pay < 1000) return ['pay', `${x.type}的金額不對`];
  const p = { id: 'tmp' + tmp++, status: '在職', note: '', end: '', admin: '無', ...x };
  run({ src: 'punch', key: p.id, name: x.name, did: '加好了', not: '沒加到', landed: () => C.people.some(q => q.name === x.name && !q.id.startsWith('tmp')), again: () => { const b = addPerson(x); return b ? b[1] : ''; }, apply() { C.people.push(p); }, back() { C.people = C.people.filter(q => q !== p); }, send: () => call('ADM_儲存人員', full(p)) });
  return null;
}
export function quit(id, last, why, more) {
  const p = person(id), gone = allMonths().flatMap(m => m.offs.filter(o => o.who === id && o.date > last));
  if (id.startsWith('tmp')) return ['last', wait];
  if (!last) return ['last', '還沒選最後上班日'];
  if (p.start && last < p.start) return ['last', '比到職日還早'];
  const was = { end: p.end, status: p.status };
  run({ src: 'punch', key: 'p' + id, name: `${p.name}，做到 ${mdw(last)}`, did: '登記好了，LINE 會通知', not: '沒登記到', landed: () => person(id)?.end === last, again: () => { const b = quit(id, last, why, more); return b ? b[1] : ''; },
    apply() { p.end = last; if (last < C.today) p.status = '離職'; allMonths().forEach(m => { m.offs = m.offs.filter(o => !gone.includes(o)); }); }, back() { Object.assign(p, was); gone.forEach(o => month(ymIn(o.date)).offs.push(o)); }, send: () => call('ADM_登記離職', { 員工ID: id, 最後上班日: last, 原因: why, 補充: more }) });
  return null;
}
export function stay(id) {
  const p = person(id), was = p.end;
  run({ src: 'punch', key: 'p' + id, name: `${p.name}的離職`, did: '取消了，LINE 會通知', not: '沒取消到', landed: () => !person(id)?.end, again: () => stay(id), apply() { p.end = ''; }, back() { p.end = was; }, send: () => call('ADM_取消離職', { 員工ID: id }) });
  return '';
}

// ───────── 薪資確認 ─────────
const STEP = { 確認: ['ADM_幫同事確認薪資', '確認', '確認好了，LINE 會通知'], 要修改: ['ADM_幫同事登記要修改', '要修改', '記下來了'], 改好了: ['ADM_薪資改好了', '改好了', '送給老闆看了，LINE 會通知'] };
export function payStep(ym, id, step, text = '') {
  const x = month(ym).pay.people.find(p => p.id === id), was = x.state, [fn, state, did] = STEP[step];
  run({ src: 'punch', key: 'pay' + ym + id, name: `${nameOf(id)}的 ${mon(ym)} 月薪資`, did, landed: () => month(ym)?.pay.people.find(p => p.id === id)?.state === state, again: () => payStep(ym, id, step, text), apply() { x.state = state; }, back() { x.state = was; }, send: () => call(fn, { 年月: ym.replace('.', '-'), 員工ID: id, 內容: text }) });
  return '';
}
