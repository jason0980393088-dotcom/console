// 每個項目共用的小工具和版型
export const DEMO = new URLSearchParams(location.search).has('demo') || jz('cfg')?.url === 'demo';
/** 記帳 App 存在這台裝置的東西（同一個網站才讀得到），只讀不改 */
export function jz(k) { try { return JSON.parse(localStorage.getItem('jz.' + k)); } catch { return null; } }

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
/** 圖上用的短數字：51.2 萬 */
export const wan = n => Math.abs(n) < 10000 ? money(n) : `${n < 0 ? '-' : ''}${(Math.abs(n) / 10000).toFixed(1).replace(/\.0$/, '')} 萬`;
export const pad = n => String(n).padStart(2, '0');
export const ymOf = (d, back = 0) => { const x = new Date(d.getFullYear(), d.getMonth() - back, 1); return `${x.getFullYear()}.${pad(x.getMonth() + 1)}`; };
export const mon = ym => Number(ym.slice(5));
export const week = d => '日一二三四五六'[d.getDay()];

// 圖示：同一套線條，24 格、粗細 1.8
const ICONS = {
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9.5 8h5M9.5 12h5',
  clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM12 7.5V12l3 2',
  link: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  plus: 'M12 5v14M5 12h14',
  camera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 10a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 0 0 0-6.4z',
  upload: 'M12 15V4M7.5 8.5L12 4l4.5 4.5M4 15v5h16v-5',
  people: 'M9 11a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7zM2.5 20c0-3.5 2.8-5.5 6.5-5.5s6.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 6.2M18 15c2.2.7 3.5 2.3 3.5 5',
  shield: 'M12 3l8 3v5.5c0 4.7-3.2 8-8 9.5c-4.8-1.5-8-4.8-8-9.5V6zM8.5 12l2.5 2.5l4.5-5',
  alert: 'M12 4L2.5 20h19zM12 10v4.5M12 17.2v.1',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  edit: 'M4 20l1-4.5L16.5 4L20 7.5L8.5 19z',
  next: 'M9 5l7 7-7 7', prev: 'M15 5l-7 7 7 7',
};
export const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;

// 連結有四種：{ at } 在控制台裡打開記帳的哪一頁、{ slip } 打開某一張單、{ href } 開新頁、{ ask } 跳出對話框
export function link(l, cls = 'lnk', html = (l.icon ? icon(l.icon) : '') + esc(l.label)) {
  if (l.href) return `<a class="${cls}" href="${esc(l.href)}" target="_blank" rel="noopener">${html}${cls === 'todo' ? '' : icon('link')}<span class="vh">（開新頁）</span></a>`;
  const [k, v] = l.at ? ['open', l.at] : l.slip ? ['slip', l.slip] : ['ask', l.ask];
  return `<button class="${cls}" data-${k}="${esc(v)}"${l.id ? ` data-id="${esc(l.id)}"` : ''}>${html}</button>`;
}

export const panel = (span, title, body, right = '', cls = '') => `<section class="panel s${span} ${cls}"><header class="p-h"><h2>${title}</h2>${right}</header>${body}</section>`;

/** 沒有框、直接放在底色上的大字。aside 有東西時放在大字右邊 */
export const lead = ({ span = 7, cap, big, unit = '', sub = '', more = '', aside = '' }) => `<section class="lead s${span} ${aside ? 'split' : ''}"><div><p class="cap">${esc(cap)}</p>
  <p class="big" style="--n:${([...big].reduce((t, c) => t + (/[\x00-\xff]/.test(c) ? .6 : 1), 0) + unit.length * .42).toFixed(2)}">${esc(big)}${unit ? `<small>${esc(unit)}</small>` : ''}</p>
  ${sub ? `<p class="sub">${esc(sub)}</p>` : ''}${more}</div>${aside}</section>`;

/** 深藍那格：要處理的事 */
export const todoPanel = (title, list, done, span = 5) => `<section class="panel dark s${span}"><header class="p-h"><h2>${esc(title)}</h2>${list.length ? `<b class="count">${list.length}</b>` : ''}</header>
  ${list.length ? `<ul class="todos">${list.map(t => `<li>${link(t, 'todo', `<span class="t-i">${icon(t.icon)}</span><span class="t-t"><b>${esc(t.text)}</b><small>${esc(t.sub)}</small></span><span class="t-go">${esc(t.go)}${icon(t.href ? 'link' : 'next')}</span>`)}</li>`).join('')}</ul>` : `<p class="done">${icon('check')}${esc(done)}</p>`}</section>`;

export const empty = text => `<p class="empty">${esc(text)}</p>`;
/** 第一次讀資料時先把位置留好，不會跳來跳去 */
export const skeleton = () => `<div class="grid" aria-hidden="true"><div class="lead s7"><p class="cap sk"></p><p class="big sk"></p></div><div class="panel dark s5 sk-p"></div><div class="panel s7 sk-p tall"></div><div class="panel s5 sk-p tall"></div></div><p class="vh" role="status">讀取中</p>`;

/** 換月份：list 由舊到新，now 是現在看的那個 */
export function stepper(list, now) {
  const i = list.indexOf(now), b = (to, dir, t) => `<button class="icon-btn" data-key="${dir}" data-month="${esc(to ?? '')}" data-move="${dir}" ${to ? '' : 'disabled'} aria-label="${t}">${icon(dir)}</button>`;
  return `<div class="step">${b(list[i - 1], 'prev', '上個月')}<span aria-live="polite">${mon(now)} 月</span>${b(list[i + 1], 'next', '下個月')}</div>`;
}
