// 示範用的假資料：網址加 ?demo，或記帳用示範模式時才會用到。人名、廠商、數字都是編的
import { jz, ymOf, pad, week } from './ui.js';

const now = new Date(), ym = n => ymOf(now, n), day = n => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
const FOOD = ['海鮮', '肉菜乾貨', '酒水飲料', '其他食材'], INS = '勞健保（公司負擔）';

// ───────── 記帳：跟記帳 App 的示範模式用同一份（jz.mockSheet），在那邊改了，回來這裡也會變 ─────────
const OLD = [['2026-10-03', '範例海產行', '海鮮', 18600], ['2026-10-05', '範例商號', '肉菜乾貨', 12350], ['2026-10-12', '範例酒商', '酒水飲料', 12400], ['2026-10-18', '範例海產行', '海鮮', 21300], ['2026-10-20', '範例自來水', '水電瓦斯網路', 1462], ['2026-10-22', '範例電力', '水電瓦斯網路', 38200],
  ['2026-11-02', '範例海產行', '海鮮', 19800], ['2026-11-06', '範例商號', '肉菜乾貨', 10900], ['2026-11-14', '範例酒商', '酒水飲料', 15800], ['2026-11-21', '範例海產行', '海鮮', 24100]];
const NEW = [[27, '範例海產行', '海鮮', 18600], [24, '範例商號', '肉菜乾貨', 9240], [20, '範例酒商', '酒水飲料', 12400], [15, '範例海產行', '海鮮', 21300], [11, '範例肉品', '肉菜乾貨', 14850], [8, '範例自來水', '水電瓦斯網路', 1462], [5, '範例商號', '肉菜乾貨', 7650], [2, '範例海產行', '海鮮', 16900], [1, '範例瓦斯行', '水電瓦斯網路', 3200]];
function db() {
  const mine = jz('cfg')?.url === 'demo', old = mine && jz('mockSheet');
  if (old?.hub === 2) return old;
  const list = [...OLD, ...NEW.map(([back, ...x]) => [day(back), ...x]).filter(([d]) => ymOf(d) === ym(0)).map(([d, ...x]) => [`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, ...x])];
  const m = { hub: 2, seeded: 1, vendors: [], cats: [], stmts: {}, recorded: list.map(([d, vendor, category, amount], i) => ({ month: d.slice(0, 7).replace('-', '.'), date: d.replace(/-/g, '/'), vendor, no: 'D' + (1000 + i), category, amount: String(amount), notes: '', photo: '' })),
    rev: { '2026.07': 421000, '2026.08': 455000 }, sal: { '2026.07': 175000, '2026.08': 171000 }, ins: { '2026.07': 28400, '2026.08': 28400, '2026.09': 28400 } };
  if (mine) localStorage.setItem('jz.mockSheet', JSON.stringify(m));
  return m;
}
// 下面這些數字跟記帳 App 示範模式寫的一樣
const FIXED = { 租金: 44000, 行銷廣告: 12000, 清潔耗材: 5000 };
const BASE = {
  '2026.09': { 營業收入: 498000, 薪資: 172000, 水電瓦斯網路: 39200, 平台與刷卡手續費: 9200, 行銷廣告: 21000, 清潔耗材: 2600 },
  '2026.10': { 營業收入: 512000, 薪資: 176000, 平台與刷卡手續費: 9800, 行銷廣告: 20000, 清潔耗材: 3100, 設備修繕: 1800, 其他食材: 98000 },
  '2026.11': {},
};
function books() {
  const m = db(), pos = {}, months = [...new Set([...Object.keys(BASE), ...Object.keys(m.rev), ...m.recorded.map(r => r.month), ym(0)])].sort();
  const slips = m.recorded.map(r => ({ ...r, row: 99 + (pos[r.month] = (pos[r.month] || 0) + 1), amount: Number(r.amount) || 0 }));
  return { ok: true, months: months.map(k => {
    const v = { ...FIXED, ...BASE[k] }, own = slips.filter(s => s.month === k), old = k <= '2026.09';
    for (const [src, name] of [[m.rev, '營業收入'], [m.sal, '薪資'], [m.ins || {}, INS]]) if (src[k] !== undefined) v[name] = src[k];
    if (old) v.其他食材 = 171000;
    own.forEach(s => { v[s.category] = (v[s.category] || 0) + s.amount; });
    const add = f => Object.entries(v).filter(([n]) => n !== '營業收入' && f(n)).reduce((t, [, x]) => t + x, 0), food = add(n => FOOD.includes(n)), fee = add(n => !FOOD.includes(n));
    return { month: k, slips: own, pl: Object.entries({ 營業收入: 0, ...v, 營業成本合計: food, 營業費用合計: fee, 營業利益: (v.營業收入 || 0) - food - fee }).map(([n, x]) => ['', n, x, null]) };
  }) };
}

export async function answer({ action }) {
  await new Promise(r => setTimeout(r, 400));
  if (action === 'books') return books();
  if (action === 'sync') return { ok: true, items: [] };
  throw new Error('示範沒有這個動作：' + action);
}

// ───────── 打卡 ─────────
const md = d => `${d.getMonth() + 1}/${d.getDate()}`;
const off = (d, name, kind, why = '') => ({ day: md(d), week: week(d), name, kind, why });
const at = (back, d) => new Date(now.getFullYear(), now.getMonth() - back, d);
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
        offs: [off(at(1, 25), '小雯', '病假', '感冒'), off(at(1, 18), '小玉', '休假'), off(at(1, 11), '全店', '店休', '颱風'), off(at(1, 5), '阿明', '休假')] },
      { ym: ym(0), running: true, approved: false, people: [
        { name: '阿明', type: '月薪', days: 21, hours: '177 小時 10 分', pay: 42000 }, { name: '小玉', type: '月薪', days: 20, hours: '165 小時 30 分', pay: 38000 },
        { name: '小雯', type: '月薪', days: 18, hours: '149 小時', pay: 33600 }, { name: '阿德', type: '時薪', days: 13, hours: '71 小時 20 分', pay: 14267 },
        { name: '阿豪', type: '時薪', days: 12, hours: '63 小時', pay: 12600 }, { name: '陳師傅', type: '月薪', days: null, hours: '', pay: 55000 }],
        offs: [off(day(1), '小玉', '休假'), off(day(4), '全店', '店休', '設備保養'), off(day(8), '阿明', '休假'), off(day(12), '小雯', '病假', '看醫生')].filter(o => o.day.startsWith(`${now.getMonth() + 1}/`)) },
    ],
  };
}
