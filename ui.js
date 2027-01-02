// 每一頁共用的小工具、圖示和版型
export const DEMO = new URLSearchParams(location.search).has('demo') || jz('cfg')?.url === 'demo';
/** 記帳 App 存在這台裝置的東西（同一個網站才讀得到） */
export function jz(k) { try { return JSON.parse(localStorage.getItem('jz.' + k)); } catch { return null; } }

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
/** 圖上用的短數字：51.2 萬 */
export const wan = n => Math.abs(n) < 10000 ? money(n) : `${n < 0 ? '-' : ''}${(Math.abs(n) / 10000).toFixed(1).replace(/\.0$/, '')} 萬`;
export const pad = n => String(n).padStart(2, '0');
export const ymOf = (d, back = 0) => { const x = new Date(d.getFullYear(), d.getMonth() - back, 1); return `${x.getFullYear()}.${pad(x.getMonth() + 1)}`; };
export const ymAdd = (ym, n) => { const [y, m] = ym.split('.').map(Number); return ymOf(new Date(y, m - 1 + n, 1)); };
export const mon = ym => Number(ym.slice(5));
export const monYear = ym => `${ym.slice(0, 4) === String(new Date().getFullYear()) ? '' : ym.slice(0, 4) + ' 年 '}${mon(ym)} 月`;
export const week = d => '日一二三四五六'[d.getDay()];
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** 2026-12-29 → 12/29；不是今年的就連年份一起寫 */
export const dayOf = t => { const [y, m, d] = String(t).split('-').map(Number); return d ? `${y === new Date().getFullYear() ? '' : y + '/'}${m}/${d}` : ''; };
/** 打進來的金額 → 數字。全形、逗號、錢字號都可以；不是數字就回 null */
export function amt(text) {
  const t = String(text ?? '').normalize('NFKC').replace(/[$,\s元]/g, '').replace(/^[−–—ー]/, '-');
  return /^-?\d+(\.\d{1,2})?$/.test(t) ? Number(t) : null;
}

// ───────── 圖示：同一套圓頭線條，24 格 ─────────
const ICONS = {
  home: 'M4 10.8L12 4l8 6.800V19a1.500 1.500 0 0 1-1.500 1.500H15V15a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5.500H5.500A1.500 1.500 0 0 1 4 19z',
  paint: 'M12 3.500s6 6.300 6 10.500a6 6 0 0 1-12 0c0-4.200 6-10.500 6-10.500zM9.500 14.500a2.600 2.600 0 0 0 2.500 2.500',
  book: 'M12 6.500C10.500 5 8 4.500 4 4.500v13.500c4 0 6.500.5 8 2 1.500-1.500 4-2 8-2V4.500c-4 0-6.500.5-8 2zM12 6.500V20',
  receipt: 'M6 3.500h12V21l-3-2-3 2-3-2-3 2zM9.500 8.500h5M9.500 12.500h5',
  store: 'M4.500 11v8A1.500 1.500 0 0 0 6 20.500h12a1.500 1.500 0 0 0 1.500-1.500v-8M3 9.500L5 4h14l2 5.500a3 3 0 0 1-6 .2 3 3 0 0 1-6 0 3 3 0 0 1-6-.2zM10 20.500V16h4v4.500',
  chart: 'M4 20h16M7 20v-7M12 20V5M17 20v-10',
  wallet: 'M4 7.500A2.500 2.500 0 0 1 6.500 5H17v3M4 7.500V18a2 2 0 0 0 2 2h12.500a1.500 1.500 0 0 0 1.500-1.500v-9A1.500 1.500 0 0 0 18.500 8H4.500M16 14v.01',
  repeat: 'M4 11a8 8 0 0 1 14-4.500L20 8.500M20 4v4.500h-4.500M20 13a8 8 0 0 1-14 4.500L4 15.500M4 20v-4.500h4.500',
  clock: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 8v4.300l3 1.800',
  gear: 'M4 7.500h8M17 7.500h3M4 16.500h3M12 16.500h8M14.500 5a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM9.500 14a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
  camera: 'M5 8h2.500L9 5.500h6L16.500 8H19a2 2 0 0 1 2 2v7.500a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2zM12 10.300a3.300 3.300 0 1 0 0 6.600 3.300 3.300 0 0 0 0-6.600z',
  pen: 'M4 20l1-4.200L15.800 5a2.100 2.100 0 0 1 3 0l.2.2a2.100 2.100 0 0 1 0 3L8.200 19zM14 7l3 3',
  plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12.500l4.500 4.500L19 7.500', next: 'M9.500 6l6 6-6 6', prev: 'M14.500 6l-6 6 6 6',
  trash: 'M5 7h14M10 7V4.500h4V7M7 7l.8 12a1.500 1.500 0 0 0 1.500 1.500h5.400a1.500 1.500 0 0 0 1.500-1.500L17 7M10.500 11v5M13.500 11v5',
  search: 'M11 4.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM16 16l4 4',
  lock: 'M7 11h10a1.500 1.500 0 0 1 1.500 1.500v6A1.500 1.500 0 0 1 17 20H7a1.500 1.500 0 0 1-1.500-1.500v-6A1.500 1.500 0 0 1 7 11zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  photo: 'M5.500 4.500h13a1.500 1.500 0 0 1 1.500 1.500v12a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 18V6a1.500 1.500 0 0 1 1.500-1.500zM4 16l4.500-4.500 4 4 2.500-2.500 5 5M15.500 8.500v.01',
  link: 'M14 4.500h5.500V10M19.500 4.500L11 13M18 14v4.500a1 1 0 0 1-1 1H5.500a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1H10',
  zoom: 'M14 4.5h5.5V10M10 19.5H4.5V14M19.5 4.5L13.5 10.5M4.5 19.5L10.5 13.5', grid: 'M5.5 4.5h4v4h-4zM14.5 4.5h4v4h-4zM5.5 14.5h4v4h-4zM14.5 14.5h4v4h-4z', more: 'M5.500 12v.01M12 12v.01M18.500 12v.01', alert: 'M12 8v5M12 16.500v.01M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17z',
  upload: 'M12 15.500V4.500M7.500 9L12 4.500 16.500 9M4.500 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3',
  brush: 'M12 3.500a8.500 8.500 0 0 0 0 17c1.500 0 2-1 1.700-2.200-.4-1.600.6-2.800 2.300-2.800h1.500a3 3 0 0 0 3-3c0-5-3.800-9-8.500-9zM7.500 12v.01M9.500 8v.01M14.500 7.500v.01',
  // 分類
  fish: 'M6.500 12c2.300-3.700 5.600-5.500 8.800-5.500 3 0 5.200 2.300 6.200 5.500-1 3.200-3.200 5.500-6.200 5.500-3.200 0-6.500-1.800-8.800-5.500zM6.500 12C5.300 10 4 8.800 2.500 8.300c.8 2.400.8 5 0 7.400C4 15.200 5.300 14 6.500 12zM16.800 10.800v.01',
  leaf: 'M5 19.500C4 11 9.500 4.500 20 4.500c0 10-5 15.500-12 15.500a5 5 0 0 1-3-.500zM5 19.500c2-4.500 5-7.500 9-9.500',
  beer: 'M6 9h10v10a1.500 1.500 0 0 1-1.500 1.500h-7A1.500 1.500 0 0 1 6 19zM16 11.500h2a1.500 1.500 0 0 1 1.500 1.500v3a1.500 1.500 0 0 1-1.500 1.500h-2M6 9a2.800 2.800 0 0 1 1.500-5 3.600 3.600 0 0 1 6.300.4A2.500 2.500 0 0 1 16 9M9.500 12.500v4.500M12.500 12.500v4.500',
  bowl: 'M3.500 11.500h17a8.500 8.500 0 0 1-5.500 7.900v1.100H9v-1.100a8.500 8.500 0 0 1-5.500-7.900zM9 8.500c-.6-1.500 1-2.500.4-4M14 8.500c-.6-1.500 1-2.500.4-4',
  bolt: 'M13 3L5.500 13.500H11l-1 7.500 7.500-10.500H12z', key: 'M8 11.500a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM11 12.700L19.500 4.200M16 7.700l2.500 2.500M13.500 10.200l1.500 1.500',
  spark: 'M11 4l1.800 5.200L18 11l-5.200 1.800L11 18l-1.800-5.200L4 11l5.200-1.800zM18.500 15.500v5M16 18h5', horn: 'M4.500 10.500v3a1 1 0 0 0 1 1H8l8 4V5.500l-8 4H5.500a1 1 0 0 0-1 1zM19 9.700a4 4 0 0 1 0 4.600M8 14.500l1 5h2.500l-.900-4',
  card: 'M4.500 5.500h15A1.500 1.500 0 0 1 21 7v10a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 17V7a1.500 1.500 0 0 1 1.500-1.500zM3 10h18M6.500 15h3.500',
  wrench: 'M14.600 6.400a4.300 4.300 0 0 1 5.300-1.200l-2.900 2.900 1.400 1.400 2.900-2.900a4.300 4.300 0 0 1-6 5.300l-7.400 7.400a2 2 0 0 1-2.900-2.900l7.400-7.400c-.1-.9.500-1.900 2.200-2.600z',
  people: 'M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.800 19.500c.2-3.200 2.700-5 6.200-5s6 1.800 6.200 5M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.800c2 .7 3.200 2.300 3.300 4.700',
  shield: 'M12 3.500l7.500 2.700v5.300c0 4.300-3 7.500-7.500 9-4.500-1.500-7.500-4.700-7.500-9V6.200zM8.800 12l2.300 2.300 4.200-4.600',
  leave: 'M5.500 5.500h13A1.500 1.500 0 0 1 20 7v11.500a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 18.500V7a1.500 1.500 0 0 1 1.500-1.500zM4 10h16M8.500 3.500v4M15.500 3.500v4M9.500 15h5',
  heart: 'M12 20C7 16.500 3.500 13.300 3.500 9.300A4.300 4.300 0 0 1 12 7.500a4.300 4.300 0 0 1 8.500 1.800c0 4-3.500 7.200-8.500 10.700zM6.500 12H10l1.500-2.500 2 4.500 1.200-2h2.800', wind: 'M3.500 9h11a2.750 2.750 0 1 0-2.700-3.500M3.500 13h15a2.750 2.750 0 1 1-2.700 3.500M3.500 17h7',
  coin: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 7v10M14.700 9.300c-.5-.8-1.500-1.200-2.700-1.200-1.500 0-2.700.7-2.700 1.900 0 2.700 5.500 1.300 5.500 4 0 1.200-1.200 1.900-2.800 1.900-1.300 0-2.400-.5-2.900-1.400', tag: 'M3.500 12V5A1.500 1.500 0 0 1 5 3.500h7l8.500 8.500-8 8zM8 8v.01',
};
export const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name] || ICONS.tag}"/></svg>`;

// 分類認名字給圖示和顏色，換了配色也不變。前面 7 種的顏色在色盲模擬下兩兩分得開，長條照這個順序排
const LOOK = [[/海鮮|魚|水產/, 'fish'], [/肉|菜|乾貨|蔬/, 'leaf'], [/酒|飲/, 'beer'], [/食材/, 'bowl'], [/水電|瓦斯|網路|電/, 'bolt'], [/修繕|設備/, 'wrench'], [/清潔|耗材/, 'spark'], [/行銷|廣告/, 'horn'], [/手續費|平台/, 'card'], [/租金/, 'key'], [/薪資/, 'people'], [/勞健保|保險/, 'shield'], [/收入/, 'coin']];
export const lookOf = name => { const i = LOOK.findIndex(([re]) => re.test(name || '')); return i < 0 ? { i: 'tag', n: 0 } : { i: LOOK[i][1], n: i + 1 }; };
export const tile = (name, cls = '') => { const k = lookOf(name); return `<span class="tile k${k.n} ${cls}">${icon(k.i)}</span>`; };

// ───────── 按鈕、連結 ─────────
// 按了會怎樣：{ go, set } 換到控制台的哪一頁（set 是先幫忙選好的）、{ at } 打開記帳 App 的哪一頁、{ href } 開新頁、{ ask, id, set } 打開旁邊那一塊
export function link(l, cls = 'lnk', html = (l.icon ? icon(l.icon) : '') + `<span>${esc(l.label)}</span>`) {
  if (l.href) return `<a class="${cls}" href="${esc(l.href)}" target="_blank" rel="noopener">${html}<span class="vh">（開新頁）</span></a>`;
  const [k, v] = l.at ? ['open', l.at] : l.go ? ['go', l.go] : ['ask', l.ask];
  return `<button type="button" class="${cls}" data-${k}="${esc(v)}"${l.id ? ` data-id="${esc(l.id)}"` : ''}${l.set ? ` data-set="${esc(JSON.stringify(l.set))}"` : ''}${l.key ? ` data-key="${esc(l.key)}"` : ''}${l.say ? ` aria-label="${esc(l.say)}"` : ''}>${html}</button>`;
}
export const opts = (list, now) => list.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${v === now ? 'selected' : ''}>${esc(t)}</option>`; }).join('');
/** 大表裡的一區。key 是捲動位置用的名字；go 是「放大」要去的那一頁 */
export const region = ({ cls = '', key, ic, title, right = '', body, foot = '' }) => `<section class="rg ${cls}" aria-label="${esc(title)}"><header>${ic ? icon(ic) : ''}<h2>${esc(title)}</h2><div class="rg-r">${right}</div></header><div class="rg-b" data-scroll="${key || title}">${body}</div>${foot}</section>`;
export const zoom = (go, name) => link({ go, label: '', say: `放大看${name}` }, 'round', icon('zoom'));
export const empty = (text, act = '') => `<div class="empty"><p>${esc(text)}</p>${act}</div>`;
export const skeleton = () => '<div class="sheet" aria-hidden="true"><div class="sk"></div><div class="sk"></div><div class="sk"></div></div>';
/** 可以直接改的格子。sheet 是哪一頁的（那一頁的 cell() 決定怎麼存） */
export const cell = (sheet, id, f, html, say, cls = '', tag = 'td') => `<${tag} class="c ${cls}"><button class="cell" data-cell="${esc(id)}" data-in="${sheet}" data-f="${f}" data-key="${esc(id)}-${f}" aria-label="${esc(say)}，按了可以改">${html}</button></${tag}>`;
/** 按了會排序的欄位標題 */
export const sortHead = (sheet, [k, t], [by, dir] = []) => `<th scope="col" class="${k}" ${by === k ? `aria-sort="${dir > 0 ? 'ascending' : 'descending'}"` : ''}><button data-sort="${k}" data-in="${sheet}" data-key="s${sheet}${k}">${t}<i aria-hidden="true"></i></button></th>`;
export const tag = name => `<span class="tag k${lookOf(name).n}">${icon(lookOf(name).i)}${esc(name)}</span>`;
/** 上一個月、下一個月。整個控制台一起換 */
export function stepper(list, ym, all) {
  const l = [...list].sort(), i = l.indexOf(ym), b = (to, move, ic, say) => `<button class="round" ${to ? `data-month="${to}"` : 'disabled'} data-move="${move}" data-key="${move}" aria-label="${say}">${icon(ic)}</button>`;
  return `<div class="step">${b(l[i - 1], 'prev', 'prev', '上一個月')}${b(l[i + 1], 'next', 'next', '下一個月')}${all ? `<button class="chip" data-month="${ym === 'all' ? l.at(-1) : 'all'}" data-move="pick" data-key="all" aria-pressed="${ym === 'all'}">全部月份</button>` : ''}</div>`;
}
/** 人名的圓圈 */
export const face = (name, cls = '') => `<span class="face f${[...name].reduce((t, c) => t + c.charCodeAt(0), 0) % 6} ${cls}" aria-hidden="true">${esc([...name].at(-1))}</span>`;
export const small = () => matchMedia('(max-width: 640px)').matches;
/** 整個控制台的顏色。第一個是一打開的樣子 */
export const THEMES = [['gold', '香檳金', '#0B0A09'], ['silver', '銀灰', '#0A0B0D'], ['pine', '墨綠', '#07100D'], ['white', '白', '#F4F6F9'], ['stone', '黑金', '#F5F4F1']];
export const swatches = () => `<div class="swatches" role="group" aria-label="換顏色">${THEMES.map(([id, name]) => `<button type="button" class="sw ${id}" data-theme-to="${id}" data-key="th${id}" aria-pressed="${document.documentElement.dataset.theme === id}"><i></i><span>${name}</span></button>`).join('')}</div>`;
/** 記一筆：先問要拍照還是自己打。手機在下面那排，所以上面不放 */
export const addBtn = `<button class="btn add" data-ask="add">${icon('plus')}記一筆</button>`;
