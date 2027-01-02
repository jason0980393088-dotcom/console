// 帳本：跟試算表要資料、把改過的東西存回去。
// 畫面先變，背後排隊一筆一筆存；存不進去就改回原本的樣子，並說明原因。存完再跟試算表對一次。
// 每一筆（op）：apply 先改畫面、back 改回來、body 送什麼（打卡的用 send 自己送、src 寫 punch）、done 存好以後、again 再試一次、undo 復原、landed 看試算表上是不是其實已經存到了
// 存的規則都在記帳的後端（記帳/apps-script/Code.gs），這裡送的格式跟記帳 App 一樣。
import { DEMO, jz, ymOf, pad, money, ymAdd } from './ui.js';

export const SALES = '營業收入', PAY = '薪資', INS = '勞健保（公司負擔）', EXTRA = '額外收入';
export const OPEN = '2026.10'; // 這個月以前是會計師的數字，鎖住不能改（使用者交代過好幾次）
export const LOCKED = '2026 年 9 月以前是會計師的數字，已經鎖住，不能改';
const NO_SLIP = '沒有單據'; // 自己打的、沒有照片的單，備註開頭寫這個，指紋 n- 開頭（記帳 App 靠這個認）

/** 現在的帳本。只有 use() 會換掉它 */
export let D = null;
export const use = d => { D = d; };
export const linked = () => DEMO || !!(jz('cfg')?.url && jz('cfg')?.token);

export async function sheet(body) {
  if (DEMO) return (await import('./demo.js')).answer(body);
  const c = jz('cfg');
  let j;
  try {
    const r = await fetch(c.url, { method: 'POST', body: JSON.stringify({ ...body, token: c.token }), signal: AbortSignal.timeout(90000) });
    if (!r.ok) throw new Error('試算表回應 ' + r.status);
    j = await r.json();
  } catch (e) {
    throw new Error(e.name === 'TimeoutError' ? '試算表太久沒回應' : e instanceof TypeError ? '連不到試算表，看一下網路' : e instanceof SyntaxError ? '試算表回的東西看不懂' : e.message);
  }
  if (!j.ok) throw new Error(/^找不到這張單/.test(j.error) ? '這張單剛在別的地方被改過，現在看到的是最新的' : j.error || '試算表回報錯誤');
  return j;
}

// ───────── 讀 ─────────
/** 試算表上的日期（2026/12/29、12/29）→ 2026-12-29 */
function isoOf(text, ym) {
  const n = String(text).match(/\d+/g) || [], [y, m, d] = n.length > 2 ? n : [ym.slice(0, 4), ...n];
  return m && d ? `${y}-${pad(m)}-${pad(d)}` : '';
}
const GROUPS = { 營業收入: '收入', '營業成本（食材進貨）': '食材', 重要比例: '' };
export async function load() {
  const [b, p, s] = await Promise.all([sheet({ action: 'books' }), sheet({ action: 'ping' }), sheet({ action: 'sync', since: 0 })]);
  const slips = [], months = b.months.map(m => {
    let g = ''; const items = [];
    for (const [head, n, v, hand] of m.pl) { // 只留項目，合計自己加，改了才會馬上跟著變
      if (head) { g = GROUPS[head] ?? '費用'; continue; }
      if (!g || /合計$|^毛利$|^營業利益$/.test(n)) continue;
      items.push({ g, n, v: v || 0, hand: hand ?? null });
    }
    for (const x of m.slips) slips.push({ id: `${m.month}|${x.row}`, ym: m.month, row: x.row, raw: x.date, date: isoOf(x.date, m.month), vendor: x.vendor, no: x.no || '', category: x.category, amount: x.amount, notes: x.notes || '', photo: x.photo || '', hash: x.hash || '' });
    return { ym: m.month, items, bills: Object.fromEntries((m.vendors || []).filter(v => v.statement != null).map(v => [v.name, v.statement])), regular: (m.vendors || []).map(v => v.name) };
  }).sort((a, c) => a.ym < c.ym ? -1 : 1);
  const left = s.items.map(x => x.item.status).filter(x => ['ready', 'error', 'confirmed'].includes(x));
  return { name: b.name || p.name || '', months, slips, cats: p.catGroups || (p.categories || []).map(name => ({ name, group: '費用' })), vendors: p.vendors || [], fixed: p.fixed || [], can: p.can || [],
    left: left.length, sure: left.every(x => x === 'confirmed') };
}

// ───────── 查 ─────────
export const nowYm = () => ymOf(new Date());
export const monthOf = date => date.slice(0, 7).replace('-', '.');
export const month = ym => D.months.find(m => m.ym === ym);
export const item = (ym, n) => month(ym)?.items.find(x => x.n === n);
export const fixedAt = (x, ym) => x.list.reduce((a, y) => y.from <= ym ? y.amount : a, 0);
export const income = s => s.category === EXTRA;
/** 花掉的合計。額外收入是別人付給店裡的，不算在裡面 */
export const spent = list => list.reduce((t, s) => income(s) ? t : t + s.amount, 0);
export const vendorCat = n => D.vendors.find(v => v.name === n)?.category || '';
/** 一個月的賺賠，算法跟試算表一樣 */
export function result(m) {
  const add = f => m.items.filter(f).reduce((t, x) => t + x.v, 0), get = n => m.items.find(x => x.n === n)?.v || 0;
  const sales = get(SALES), extra = get(EXTRA), food = add(x => x.g === '食材'), fee = add(x => x.g === '費用'), pay = get(PAY), ins = get(INS);
  return { ym: m.ym, sales, extra, food, fee, pay, ins, rest: fee - pay - ins, profit: sales + extra - food - fee, sure: sales > 0 && pay > 0 };
}
/** 過完的月份裡，還沒填的營收、薪資、勞健保（跟記帳 App 的 missingMonths 同一套） */
export function missing() {
  const out = [];
  for (const n of [SALES, PAY, INS]) for (let ym = OPEN; ym < nowYm(); ym = ymAdd(ym, 1)) if (!(item(ym, n)?.v > 0)) out.push({ n, ym });
  return out;
}

// ───────── 存 ─────────
let ops = [], running = false, tell = () => {};
export let seq = 0; // 改過幾次。讀資料的途中有人改，讀到的就是舊的，不能用
export const waiting = () => ops.length;
export const listen = f => { tell = f; };
export function run(op) { op.apply(); seq++; ops.push(op); tell('apply', op); pump(); }
async function pump() {
  if (running) return;
  running = true;
  while (ops.length) {
    const op = ops[0];
    try { const j = await (op.send ? op.send() : sheet(op.body())); op.done?.(j); ops.shift(); tell('saved', op); }
    catch (e) { // 同一筆後面排著的也一起退回來，倒著退才會回到原本的樣子
      const same = ops.filter(x => x === op || x.key === op.key);
      ops = ops.filter(x => !same.includes(x));
      same.reverse().forEach(x => x.back());
      tell('bad', op, e.message);
    }
    seq++;
  }
  running = false; tell('idle');
}

/** 某個月的某一項加減多少（單據改了，損益跟著變） */
function bump(ym, n, by) {
  let m = month(ym);
  if (!m) { // 新的月份：先照上個月的項目擺好，數字等試算表
    m = { ym, items: (D.months.at(-1)?.items || []).map(x => ({ ...x, v: D.fixed.find(f => f.name === x.n) ? fixedAt(D.fixed.find(f => f.name === x.n), ym) : 0 })), bills: {}, regular: [] };
    D.months.push(m); D.months.sort((a, c) => a.ym < c.ym ? -1 : 1);
  }
  let x = m.items.find(i => i.n === n);
  if (!x) m.items.push(x = { g: D.cats.find(c => c.name === n)?.group || '費用', n, v: 0, hand: 0 });
  x.v += by;
}
const slash = d => d.replace(/-/g, '/');
const oldOf = s => ({ month: s.ym, vendor: s.vendor, no: s.no, amount: s.amount, date: s.raw });
const newOf = s => ({ month: s.ym, date: slash(s.date), vendor: s.vendor, no: s.no, category: s.category, amount: s.amount, notes: s.notes });
const same = (a, b) => ['ym', 'date', 'vendor', 'no', 'amount'].every(k => a[k] === b[k]);
const meet = s => { const fresh = !D.vendors.some(v => v.name === s.vendor); if (fresh) D.vendors.push({ name: s.vendor, category: s.category, alias: '', fixed: false }); return fresh; };
const say = s => `${s.vendor} ${money(s.amount)}`;

/** 日期、月份、廠商、金額能不能存。可以就回空字串 */
export function check(s) {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(s.date)) return '日期不對';
  if (!s.vendor) return '廠商要填';
  if (!s.category) return '分類要選';
  if (s.amount === null || !Number.isFinite(s.amount) || !s.amount) return '金額不對';
  if (s.ym < OPEN) return LOCKED;
  if (s.ym > ymAdd(nowYm(), 1)) return `${s.ym} 還沒到，看一下日期的年份`;
  return '';
}
const feeNote = s => s.ym !== monthOf(s.date) ? `${Number(s.ym.slice(5))} 月的費用` : '';
/** 改一張單。月份本來跟著日期的，改日期就一起換 */
export function changeSlip(s, patch) {
  if (s.ym < OPEN) return LOCKED;
  const was = { ...s }, next = { ...s, ...patch };
  if (patch.date && !patch.ym && s.ym === monthOf(s.date)) next.ym = monthOf(next.date);
  if (next.ym !== was.ym || next.date !== was.date) next.notes = [feeNote(next), next.notes.replace(/^\d{1,2} 月的費用(；|$)/, '')].filter(Boolean).join('；');
  const bad = check(next);
  if (bad) return bad;
  if (['date', 'ym', 'vendor', 'no', 'category', 'amount', 'notes'].every(k => was[k] === next[k])) return '';
  const old = oldOf(was); let fresh;
  run({
    key: s, name: next.ym === was.ym ? say(next) : `${next.vendor}搬到 ${Number(next.ym.slice(5))} 月`, undo: () => { const t = D.slips.find(x => same(x, next)); return t ? changeSlip(t, was) : '找不到這張單，可能剛被改過'; },
    landed: () => D.slips.some(x => same(x, next) && x.category === next.category && x.notes === next.notes),
    again: () => { const t = D.slips.find(x => same(x, was)); return t ? changeSlip(t, patch) : '找不到這張單，可能剛被改過'; },
    apply() { bump(was.ym, was.category, -was.amount); Object.assign(s, next, { raw: slash(next.date) }); bump(s.ym, s.category, s.amount); fresh = meet(s); },
    back() { bump(next.ym, next.category, -next.amount); Object.assign(s, was); bump(s.ym, s.category, s.amount); if (fresh) D.vendors = D.vendors.filter(v => v.name !== next.vendor); },
    body: () => ({ action: 'update', old: { ...old, row: s.row }, slip: newOf(next) }),
    done(j) { if (j.row) s.row = j.row; note(old, next); },
  });
  return '';
}
/** 新增一筆（沒有照片的）。hash 固定，斷線再送也不會記兩次 */
export function addSlip(x, hash = 'n-' + crypto.randomUUID().slice(0, 13), again = false) {
  const s = { id: hash, row: 0, photo: '', hash, ...x };
  if (!again) s.notes = [NO_SLIP, feeNote(s), s.notes].filter(Boolean).join('；');
  s.raw = slash(s.date);
  const bad = check(s);
  if (bad) return bad;
  const first = { ...s }; let fresh;
  run({
    key: s, name: say(s), did: '記好了', not: '沒記到', landed: () => D.slips.some(x => x.hash === hash), again: () => addSlip(first, hash, true),
    apply() { D.slips.push(s); bump(s.ym, s.category, s.amount); fresh = meet(s); },
    back() { D.slips.splice(D.slips.indexOf(s), 1); bump(s.ym, s.category, -s.amount); if (fresh) D.vendors = D.vendors.filter(v => v.name !== s.vendor); },
    body: () => ({ action: 'write', slips: [{ ...newOf(first), id: hash, hash }] }),
    done(j) {
      const r = j.results[0];
      if (!r.ok) throw new Error(r.msg);
      if (r.skipped && !again) throw new Error('這張已經記過了，沒有再記一次');
      s.row = r.row || 0; note(null, s);
    },
  });
  return '';
}
export function dropSlip(s) {
  if (s.ym < OPEN) return LOCKED;
  const was = { ...s }, old = oldOf(s);
  run({
    key: s, name: say(s), did: '刪掉了', not: '沒刪到', landed: () => !D.slips.some(x => same(x, was)), again: () => { const t = D.slips.find(x => same(x, was)); return t ? dropSlip(t) : '這張已經不在了'; },
    apply() { D.slips.splice(D.slips.indexOf(s), 1); bump(s.ym, s.category, -s.amount); },
    back() { D.slips.push(s); bump(s.ym, s.category, s.amount); },
    body: () => ({ action: 'delete', old: { ...old, row: s.row } }),
    done() { note(old, null); },
  });
  return '';
}

/** 營收、薪資、勞健保：一個月一個數字。勞健保拍過單據的話，這裡只改手打的部分 */
const MONTHLY = {
  [SALES]: (month, amount) => ({ action: 'revenue', month, amount, note: '在控制台打的' }),
  [PAY]: (month, amount) => ({ action: 'salaryFile', month, amount, name: '控制台', people: [] }),
  [INS]: (month, amount) => ({ action: 'insurance', month, amount, parts: [] }),
};
export const isMonthly = n => n in MONTHLY;
export const handOf = (ym, n) => { const x = item(ym, n); return x ? x.hand ?? x.v : 0; };
export function setMonthly(ym, n, amount) {
  if (ym < OPEN) return LOCKED;
  if (amount === null || amount < 0) return '金額不對';
  const was = handOf(ym, n), by = amount - was;
  if (!by) return '';
  const add = k => { bump(ym, n, k); const x = item(ym, n); if (x.hand !== null) x.hand += k; };
  run({ key: n + ym, name: `${Number(ym.slice(5))} 月${n} ${money(amount)}`, undo: () => setMonthly(ym, n, was), landed: () => handOf(ym, n) === amount, again: () => setMonthly(ym, n, amount), apply: () => add(by), back: () => add(-by), body: () => isMonthly(n) ? MONTHLY[n](ym, amount) : { action: 'hand', month: ym, name: n, amount } });
  return '';
}
/** 打卡系統算好的薪資：先看（不寫），確定了再帶進來 */
export const askPay = ym => sheet({ action: 'salary', month: ym });
export function takePay(ym, total) {
  if (ym < OPEN) return LOCKED;
  const by = total - (item(ym, PAY)?.v || 0);
  run({ key: PAY + ym, name: `${Number(ym.slice(5))} 月薪資 ${money(total)}`, landed: () => item(ym, PAY)?.v === total, again: () => takePay(ym, total), apply: () => bump(ym, PAY, by), back: () => bump(ym, PAY, -by), body: () => ({ action: 'salary', month: ym, write: true }) });
  return '';
}

/** 每月固定費用。b：{from, amount} 改價（amount 0 是不用付了）、{add} 新增、{drop} 拿掉排好的調整、{remove} 從清單拿掉 */
export function setFixed(name, b) {
  const was = D.fixed, x = was.find(f => f.name === name), list = x?.list || [{ from: '0000.00', amount: 0 }];
  const next = b.drop ? list.filter(y => y.from !== b.drop) : b.remove ? list : [...list.filter(y => y.from < b.from), { from: b.from, amount: b.amount }];
  const move = k => D.months.forEach(m => { const by = fixedAt({ list: next }, m.ym) - fixedAt({ list }, m.ym); if (m.ym >= OPEN && by) bump(m.ym, name, by * k); });
  run({ key: 'fixed' + name, name: b.from ? `${name}從 ${Number(b.from.slice(5))} 月起 ${money(b.amount)}` : name, landed() { const y = D.fixed.find(f => f.name === name); return b.remove ? !y : !!y && !b.drop && fixedAt(y, b.from) === b.amount; }, again: () => setFixed(name, b), body: () => ({ action: 'fixed', name, ...b }),
    apply() { D.fixed = b.remove ? was.filter(f => f !== x) : x ? was.map(f => f === x ? { name, list: next } : f) : [...was, { name, list: next }]; move(1); },
    back() { D.fixed = was; move(-1); }, done(j) { if (j.fixed && ops.length < 2) D.fixed = j.fixed; } });
  return '';
}

/** 廠商寄來的對帳單金額 */
export function setBill(ym, vendor, amount) {
  if (ym < OPEN) return LOCKED;
  if (amount === null) return '金額不對';
  if (!month(ym)) return '這個月還沒有單據';
  const was = month(ym).bills[vendor];
  if (was === amount) return '';
  run({ key: 'bill' + ym + vendor, name: `${vendor}對帳單 ${money(amount)}`, landed: () => month(ym)?.bills[vendor] === amount, again: () => setBill(ym, vendor, amount), apply() { month(ym).bills[vendor] = amount; }, back() { month(ym).bills[vendor] = was; }, body: () => ({ action: 'statement', month: ym, vendor, category: vendorCat(vendor), amount, note: '在控制台打的' }) });
  return '';
}
/** 廠商的分類、單據上的名稱。後端要有 vendor 這個動作（ping 的 can 會說有沒有） */
export const canVendor = () => D.can.includes('vendor');
export function setVendor(name, b) {
  const was = D.vendors, x = was.find(v => v.name === name);
  run({ key: 'vendor' + name, name, did: b.remove ? '拿掉了' : '', landed() { const v = D.vendors.find(y => y.name === name); return b.remove ? !v : !!v && ['category', 'alias'].every(k => b[k] === undefined || v[k] === b[k]); }, again: () => setVendor(name, b), body: () => ({ action: 'vendor', name, ...b }),
    apply() { D.vendors = b.remove ? was.filter(v => v !== x) : x ? was.map(v => v === x ? { ...v, ...b } : v) : [...was, { name, category: b.category || '', alias: b.alias || '', fixed: false }]; }, back() { D.vendors = was; } });
  return '';
}

/** 記帳 App 在這台裝置記的紀錄也跟著改，它的總檢查才不會說「不一樣」 */
function note(old, s) {
  if (DEMO && jz('cfg')?.url !== 'demo') return;
  const h = jz('history'), key = v => String(v || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^0+/, '');
  if (!h) return;
  const it = s && { date: s.date, vendor: s.vendor, no: s.no, amount: s.amount, month: s.ym, category: s.category, notes: s.notes };
  if (!old) h.unshift({ ...it, hash: s.hash, at: Date.now() });
  else {
    const k = h.findIndex(x => x.month === old.month && x.vendor === old.vendor && (key(old.no) ? key(x.no) === key(old.no) : Math.abs((x.amount || 0) - old.amount) < 1));
    if (k < 0) return;
    if (s) Object.assign(h[k], it); else h.splice(k, 1);
  }
  try { localStorage.setItem('jz.history', JSON.stringify(h.slice(0, 1500))); } catch { /* 存不下就算了，試算表是對的 */ }
}
