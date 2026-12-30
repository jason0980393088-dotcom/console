// 示範用的假資料：網址加 ?demo，或記帳用示範模式時才會用到。人名、廠商、數字都是編的
// 回答的樣子跟記帳後端（Code.gs）一樣，改了會記在這台裝置，重新整理還在
import { jz, ymOf, pad, week } from './ui.js';

const now = new Date(), ym = n => ymOf(now, n), day = n => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
const FOOD = ['海鮮', '肉菜乾貨', '酒水飲料', '其他食材'], COST = ['薪資', '勞健保（公司負擔）', '租金', '水電瓦斯網路', '清潔耗材', '行銷廣告', '平台與刷卡手續費', '設備修繕'], INS = COST[1], EXTRA = '額外收入';

// ───────── 記帳：跟記帳 App 的示範模式用同一份（jz.mockSheet），在那邊改了，回來這裡也會變 ─────────
const SEED = { // 月份往前幾個月：[日, 廠商, 分類, 金額, 備註]
  2: [[3, '範例海產行', '海鮮', 18600], [5, '範例商號', '肉菜乾貨', 12350], [9, '範例肉品', '肉菜乾貨', 16200], [12, '範例酒商', '酒水飲料', 12400], [18, '範例海產行', '海鮮', 21300], [20, '範例自來水', '水電瓦斯網路', 1462], [22, '範例電力', '水電瓦斯網路', 38200], [26, '範例菜行', '肉菜乾貨', 8640]],
  1: [[2, '範例海產行', '海鮮', 19800], [6, '範例商號', '肉菜乾貨', 10900], [8, '範例菜行', '肉菜乾貨', 7980], [11, '範例餐具行', '清潔耗材', 2350], [14, '範例酒商', '酒水飲料', 15800], [17, '範例肉品', '肉菜乾貨', 15400], [21, '範例海產行', '海鮮', 24100], [21, '範例海產行', '海鮮', -640, '退貨'], [25, '範例冷凍', '設備修繕', 3200, '換門條'], [28, '賣廢油', EXTRA, 900]],
  0: [[2, '範例海產行', '海鮮', 18600], [4, '範例商號', '肉菜乾貨', 9240], [6, '範例菜行', '肉菜乾貨', 6720], [9, '範例酒商', '酒水飲料', 12400], [12, '範例肉品', '肉菜乾貨', 14850], [15, '範例海產行', '海鮮', 21300], [16, '範例海產行', '海鮮', -480, '退貨'], [19, '範例餐具行', '清潔耗材', 1890], [22, '範例自來水', '水電瓦斯網路', 1462], [24, '範例菜行', '肉菜乾貨', 7150], [25, '範例商號', '肉菜乾貨', 7650], [27, '賣廢油', EXTRA, 1100], [28, '範例海產行', '海鮮', 16900], [29, '範例瓦斯行', '水電瓦斯網路', 3200]],
};
const VENDORS = [['範例海產行', '海鮮', '範例水產有限公司'], ['範例商號', '肉菜乾貨', ''], ['範例肉品', '肉菜乾貨', '範例肉品股份有限公司'], ['範例菜行', '肉菜乾貨', ''], ['範例酒商', '酒水飲料', ''], ['範例餐具行', '清潔耗材', ''], ['範例自來水', '水電瓦斯網路', ''], ['範例電力', '水電瓦斯網路', ''], ['範例瓦斯行', '水電瓦斯網路', ''], ['範例冷凍', '設備修繕', ''], ['範例印刷', '行銷廣告', '']];
const KEY = () => jz('cfg')?.url === 'demo' ? 'jz.mockSheet' : 'hub.mock';
const keep = m => { localStorage.setItem(KEY(), JSON.stringify(m)); return m; };
function db() {
  let old = null; try { old = JSON.parse(localStorage.getItem(KEY())); } catch { /* 壞了就重來 */ }
  if (old?.hub === 4) return old;
  let no = 1000;
  const recorded = Object.entries(SEED).reverse().flatMap(([back, list]) => list.filter(([d]) => back !== '0' || d <= now.getDate()).map(([d, vendor, category, amount, notes = '']) => ({ month: ym(back), date: `${ym(back).replace('.', '/')}/${pad(d)}`, vendor, no: category === EXTRA ? '' : 'D' + no++, category, amount: String(amount), notes, photo: '', hash: category === EXTRA ? 'n-demo' + no++ : '' })));
  return keep({ hub: 4, seeded: 1, cats: [], salaryLink: 'demo', recorded, vendors: VENDORS.map(([name, category, alias]) => ({ name, category, alias, fixed: false })), stmts: { [`${ym(1)}|範例海產行`]: 43260, [`${ym(1)}|範例酒商`]: 16300 },
    rev: { '2026.07': 421000, '2026.08': 455000 }, sal: { '2026.07': 175000, '2026.08': 171000 }, ins: { '2026.07': 28400, '2026.08': 28400, '2026.09': 28400 } });
}
// 下面這些數字跟記帳 App 示範模式寫的一樣
const FIXED = { 租金: 44000, 行銷廣告: 12000, 清潔耗材: 5000 };
const BASE = {
  '2026.09': { 營業收入: 498000, 薪資: 172000, 水電瓦斯網路: 39200, 平台與刷卡手續費: 9200, 行銷廣告: 21000, 清潔耗材: 2600 },
  '2026.10': { 營業收入: 512000, 薪資: 176000, 平台與刷卡手續費: 9800, 設備修繕: 1800, 其他食材: 62000 },
};
const fixedOf = m => m.fixed ||= Object.entries(FIXED).map(([name, amount]) => ({ name, list: [{ from: '0000.00', amount }] }));
const at = (x, k) => x.list.reduce((a, y) => y.from <= k ? y.amount : a, 0);
const cats = m => [...FOOD.map(name => ({ name, group: '食材' })), ...COST.slice(2).map(name => ({ name, group: '費用' })), ...(m.cats || []), { name: EXTRA, group: '收入' }];
function rows(m) { const pos = {}; return m.recorded.map(r => ({ ...r, row: 99 + (pos[r.month] = (pos[r.month] || 0) + 1), amount: Number(r.amount) || 0 })); }
function books(m) {
  const months = [...new Set([...Object.keys(BASE), ...Object.keys(m.rev), ...m.recorded.map(r => r.month), ym(0)])].sort(), slips = rows(m);
  return { ok: true, name: '示範試算表', months: months.map(k => {
    const old = k <= '2026.09', own = slips.filter(s => s.month === k), hand = { ...Object.fromEntries(fixedOf(m).map(x => [x.name, at(x, k)])), ...BASE[k] };
    for (const [src, name] of [[m.rev, '營業收入'], [m.sal, '薪資'], [m.ins || {}, INS], ...Object.entries(m.hand?.[k] || {}).map(([n, v]) => [{ [k]: v }, n])]) if (src[k] !== undefined) hand[name] = src[k];
    if (old) hand.其他食材 = 171000;
    const v = { ...hand }; own.forEach(s => { v[s.category] = (v[s.category] || 0) + s.amount; });
    const line = n => ['', n, v[n] || 0, old || ['營業收入', '薪資'].includes(n) ? null : hand[n] || 0], extra = g => (m.cats || []).filter(c => c.group === g).map(c => c.name);
    const pl = [['營業收入', '', null, null], line('營業收入'), ...(old ? [] : [line(EXTRA)]), ['營業成本（食材進貨）', '', null, null], ...FOOD.concat(extra('食材')).map(line), ['', '營業成本合計', 0, null], ['', '毛利', 0, null],
      ['人事', '', null, null], line('薪資'), line(INS), ['', '人事合計', 0, null], ...COST.slice(2).concat(extra('費用')).flatMap(n => [[n, '', null, null], line(n), ['', n + '合計', 0, null]]), ['重要比例', '', null, null], ['', '食材成本率', 0, null]];
    const names = [...new Set(own.map(s => s.vendor))];
    return { month: k, slips: own, pl, vendors: names.map(name => ({ name, statement: m.stmts?.[k + '|' + name] ?? null })) };
  }) };
}
/** 跟後端的「找單據列」一樣：先看原本那一列，對不上再用內容找 */
function where(m, o) {
  const all = rows(m), ok = r => r.month === o.month && r.vendor === o.vendor && r.no === (o.no || '') && Math.abs(r.amount - o.amount) < .5;
  let i = all.findIndex(r => ok(r) && r.row === o.row && r.date === o.date);
  if (i < 0) i = all.findIndex(r => ok(r) && r.date === o.date);
  if (i < 0) throw new Error('找不到這張單（可能剛被改過），請按「重新整理」再試一次');
  return i;
}
const sort = m => m.recorded.sort((a, b) => a.month !== b.month ? (a.month < b.month ? -1 : 1) : a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const rowOf = (m, r) => rows(m)[m.recorded.indexOf(r)].row;
const meet = (m, s) => { if (!m.vendors.some(v => v.name === s.vendor)) m.vendors.push({ name: s.vendor, category: s.category, alias: '', fixed: false }); };
const lock = k => { if (k < '2026.10') throw new Error('2026 年 9 月以前已經鎖定，不能改（' + k + '）'); };
const PEOPLE = [['阿明', '月薪', 42000], ['小玉', '月薪', 38000], ['小雯', '月薪', 34800], ['阿德', '時薪', 15700], ['阿豪', '時薪', 11933], ['陳師傅', '月薪', 55000]].map(([name, type, amount]) => ({ name, type, amount }));

const DO = {
  books: m => books(m),
  ping: m => ({ ok: true, name: '示範試算表', vendors: m.vendors, catGroups: cats(m), categories: cats(m).map(c => c.name), recorded: [], fixed: fixedOf(m), can: ['vendor', 'hand'] }),
  sync: () => ({ ok: true, items: [] }),
  write: (m, b) => ({ ok: true, results: b.slips.map(s => {
    lock(s.month);
    if (m.recorded.some(r => (s.hash && r.hash === s.hash) || (s.no && r.vendor === s.vendor && r.no === s.no))) return { id: s.id, ok: true, skipped: true };
    const r = { ...s, amount: String(s.amount), photo: '' }; delete r.id; m.recorded.push(r); meet(m, s); sort(m);
    return { id: s.id, ok: true, row: rowOf(m, r) };
  }) }),
  update(m, b) { lock(b.old.month); lock(b.slip.month); const r = m.recorded[where(m, b.old)]; Object.assign(r, b.slip, { amount: String(b.slip.amount) }); meet(m, b.slip); sort(m); return { ok: true, month: r.month, row: rowOf(m, r) }; },
  delete(m, b) { lock(b.old.month); m.recorded.splice(where(m, b.old), 1); return { ok: true }; },
  revenue(m, b) { m.rev[b.month] = b.amount; return { ok: true }; },
  salaryFile(m, b) { m.sal[b.month] = b.amount; return { ok: true }; },
  insurance(m, b) { m.ins[b.month] = b.amount; return { ok: true }; },
  hand(m, b) { ((m.hand ||= {})[b.month] ||= {})[b.name] = b.amount; return { ok: true }; },
  salary(m, b) {
    const k = b.month || ym(1), people = k >= '2026.10' && k < ym(0) ? PEOPLE : [], total = people.reduce((t, p) => t + p.amount, 0);
    if (b.write) m.sal[k] = total;
    return { ok: true, connected: true, month: k, people, total, approved: people.length ? { by: '老闆', at: '' } : null };
  },
  statement(m, b) { m.stmts[b.month + '|' + b.vendor] = b.amount; return { ok: true }; },
  vendor(m, b) {
    const x = m.vendors.find(v => v.name === b.name);
    if (b.remove) m.vendors = m.vendors.filter(v => v !== x);
    else if (b.add) m.vendors.push({ name: b.name, category: b.category, alias: b.alias || '', fixed: false });
    else { if (b.category !== undefined) x.category = b.category; if (b.alias !== undefined) x.alias = b.alias; }
    return { ok: true };
  },
  fixed(m, b) {
    let L = fixedOf(m), x = L.find(y => y.name === b.name);
    if (b.remove) m.fixed = L.filter(y => y !== x);
    else {
      if (b.add) { if (!cats(m).some(c => c.name === b.name)) (m.cats ||= []).push({ name: b.name, group: '費用' }); L.push(x = { name: b.name, list: [{ from: '0000.00', amount: 0 }] }); }
      x.list = b.drop ? x.list.filter(y => y.from !== b.drop) : [...x.list.filter(y => y.from < b.from), { from: b.from, amount: b.amount }];
    }
    return { ok: true, fixed: fixedOf(m) };
  },
};
export async function answer(b, slow = 450) {
  await new Promise(r => setTimeout(r, slow));
  if (!DO[b.action]) throw new Error('示範沒有這個動作：' + b.action);
  const m = db(), j = structuredClone(DO[b.action](m, b)); keep(m);
  return j;
}

// ───────── 打卡 ─────────
const md = d => `${d.getMonth() + 1}/${d.getDate()}`;
const off = (d, name, kind, why = '') => ({ day: md(d), week: week(d), name, kind, why });
const on = (back, d) => new Date(now.getFullYear(), now.getMonth() - back, d);
export async function punch() {
  await new Promise(r => setTimeout(r, 400));
  const issue = (n, kind, name, text) => ({ day: md(day(n)), kind, name, text });
  return {
    today: { people: [
      { name: '阿明', role: '內場', state: '在班', in: '15:02', hours: '3 小時 30 分' },
      { name: '小玉', role: '外場', state: '在班', in: '16:28', hours: '2 小時 4 分' },
      { name: '阿德', role: '外場', state: '在班', in: '16:55', hours: '1 小時 30 分' },
      { name: '小雯', role: '內場', state: '未到' },
      { name: '阿豪', role: '外場', state: '已下班', in: '10:30', out: '15:10', hours: '4 小時 40 分' },
      { name: '陳師傅', role: '師傅', state: '免打卡' },
    ] },
    issues: [issue(1, '缺下班', '阿德', '17:01 上班之後沒有下班'), issue(3, '沒打卡', '小雯', '那天全店有營業')],
    months: [
      { ym: ym(1), approved: true, people: [
        { name: '阿明', type: '月薪', days: 22, hours: '186 小時 20 分', pay: 42000, ok: true }, { name: '小玉', type: '月薪', days: 21, hours: '174 小時 50 分', pay: 38000, ok: true },
        { name: '小雯', type: '月薪', days: 20, hours: '168 小時', pay: 34800, ok: false }, { name: '阿德', type: '時薪', days: 14, hours: '78 小時 30 分', pay: 15700, ok: true },
        { name: '阿豪', type: '時薪', days: 11, hours: '59 小時 40 分', pay: 11933, ok: true }, { name: '陳師傅', type: '月薪', days: null, hours: '', pay: 55000, ok: true }],
        offs: [off(on(1, 25), '小雯', '病假', '感冒'), off(on(1, 18), '小玉', '休假'), off(on(1, 11), '全店', '店休', '颱風'), off(on(1, 5), '阿明', '休假')] },
      { ym: ym(0), running: true, approved: false, people: [
        { name: '阿明', type: '月薪', days: 21, hours: '177 小時 10 分', pay: 42000 }, { name: '小玉', type: '月薪', days: 20, hours: '165 小時 30 分', pay: 38000 },
        { name: '小雯', type: '月薪', days: 18, hours: '149 小時', pay: 33600 }, { name: '阿德', type: '時薪', days: 13, hours: '71 小時 20 分', pay: 14267 },
        { name: '阿豪', type: '時薪', days: 12, hours: '63 小時', pay: 12600 }, { name: '陳師傅', type: '月薪', days: null, hours: '', pay: 55000 }],
        offs: [off(day(1), '小玉', '休假'), off(day(4), '全店', '店休', '設備保養'), off(day(8), '阿明', '休假'), off(day(12), '小雯', '病假', '看醫生')].filter(o => o.day.startsWith(`${now.getMonth() + 1}/`)) },
    ],
  };
}
