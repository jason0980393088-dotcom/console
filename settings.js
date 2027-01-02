// 設定：連線、打卡網址、顏色、常用網站、分類。從右上角的小齒輪進來
import { esc, link, icon, tag, region, swatches, empty, skeleton } from './ui.js';
import { paired, door } from './clock.js';

const sites = () => { try { return JSON.parse(localStorage.getItem('hub.items')) || []; } catch { return []; } };
function view(d, st, busy) {
  if (!d) return { body: busy ? skeleton() : empty('還沒有資料。') };
  const row = (ic, t, sub, l) => `<li>${link({ ...l, label: '', say: t }, 'ln', `<span class="tile sm">${icon(ic)}</span><span class="l-t"><b>${esc(t)}</b><small>${esc(sub)}</small></span>${icon('next')}`)}</li>`;
  const by = g => { const l = d.cats.filter(c => c.group === g); return l.length ? `<h3>${g}</h3><p class="tags">${l.map(c => tag(c.name)).join('')}</p>` : ''; };
  return { body: `<div class="sheet">
    ${region({ cls: 'w4', ic: 'link', title: '連線', body: `<ul class="lines">${row('receipt', '記帳的試算表', `連上了：${d.name || '試算表'}`, { at: '#settings' })}${row('clock', '打卡的試算表', paired() ? `連上了${door()?.who ? `：${door().who}` : ''}` : '還沒連。連了就能在這裡改打卡、請假', { ask: 'punch' })}</ul>` })}
    ${region({ cls: 'w4', ic: 'paint', title: '顏色', body: swatches() })}
    ${region({ cls: 'w4', ic: 'grid', title: '常用網站', body: `<ul class="lines">${sites().map(x => `<li class="pair"><a class="ln" href="${esc(x.href)}" target="_blank" rel="noopener"><span class="tile sm">${icon('link')}</span><span class="l-t"><b>${esc(x.name)}</b><small>${esc(x.href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</small></span><span class="vh">（開新頁）</span></a>${link({ ask: 'item', id: x.id, label: '', say: `改${x.name}` }, 'round', icon('pen'))}</li>`).join('')}${row('plus', '加一個', '像行銷後台、訂位系統，之後從這裡打開', { ask: 'item' })}</ul>` })}
    ${region({ cls: 'w12', ic: 'tag', title: '分類', body: `<div class="cat-all">${by('食材')}${by('費用')}${by('收入')}<p class="note">分類是試算表決定的，這裡只列出來。</p></div>` })}</div>` };
}
export default { id: 'settings', name: '設定', icon: 'gear', src: 'books', view };
