// 設定：連線、顏色、打卡網址、常用網站、分類
import { esc, link, icon, tile, card, empty, skeleton } from './ui.js';
import { punchNow } from './punch.js';

const sites = () => { try { return JSON.parse(localStorage.getItem('hub.items')) || []; } catch { return []; } };
function view(d, st, busy) {
  if (!d) return { body: busy ? skeleton() : empty('還沒有資料。') };
  const row = (ic, t, sub, l) => `<li>${link({ ...l, label: '', say: t }, 'row', `<span class="tile">${icon(ic)}</span><span class="r-t"><b>${esc(t)}</b><small>${esc(sub)}</small></span><span class="r-g">${icon('next')}</span>`)}</li>`;
  const by = g => { const l = d.cats.filter(c => c.group === g); return l.length ? `<h3>${g}</h3><p class="tags">${l.map(c => `<span>${tile(c.name, 'sm')}${esc(c.name)}</span>`).join('')}</p>` : ''; };
  return { body: `<div class="bento">
    ${card('s6', '連線', `<ul class="list plain">${row('link', '記帳的試算表', `連上了：${d.name || '試算表'}`, { at: '#settings' })}${row('clock', '打卡網址', punchNow() ? '貼好了' : '還沒貼。貼了就能從這裡打開打卡', { ask: 'punch' })}</ul>`)}
    ${card('s6', '常用網站', `<ul class="list plain">${sites().map(x => row('link', x.name, x.href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), { ask: 'item', id: x.id })).join('')}${row('plus', '加一個', '像行銷後台、訂位系統，會放進選單', { ask: 'item' })}</ul>`)}
    ${card('s12 cat-all', '分類', `${by('食材')}${by('費用')}${by('收入')}<p class="note">分類是試算表決定的，這裡只列出來。</p>`)}</div>` };
}
export default { id: 'settings', name: '設定', icon: 'gear', src: 'books', view, last: true };
